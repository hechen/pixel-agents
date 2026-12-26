import CoreServices
import CryptoKit
import Foundation
import JavaScriptCore

@MainActor
final class Activity {
  private(set) var origins: [String: SessionOrigin] = [:]
  private var observer: SessionObserver?
  private var generation = UUID()

  func stop() {
    generation = UUID()
    observer?.stop()
    observer = nil
    origins.removeAll()
  }

  func start(onChange: @escaping (String) -> Void) throws {
    stop()
    let run = generation
    guard let file = Bundle.main.url(forResource: "Activity", withExtension: "js") else {
      throw Failure("Missing session tracker. Reinstall Pixel Desk.")
    }
    let defaults = UserDefaults.standard
    let salt = defaults.string(forKey: "officeSalt") ?? UUID().uuidString
    defaults.set(salt, forKey: "officeSalt")
    let watcher = try SessionObserver(home: FileManager.default.homeDirectoryForCurrentUser,
                                      salt: salt, source: String(contentsOf: file, encoding: .utf8)) { [weak self] value, origins in
      Task { @MainActor in
        guard self?.generation == run else { return }
        self?.origins = origins
        onChange(value)
      }
    }
    try watcher.start()
    observer = watcher
  }
}

// The stream, file cursors and JS context are confined to one serial queue.
// No filesystem or network functions are exposed to the bundled classifier.
final class SessionObserver: @unchecked Sendable {
  private struct Cursor {
    let inode: ino_t
    let position: Int64
    let size: Int64
  }

  private let queue = DispatchQueue(label: "PixelDesk.SessionObserver", qos: .utility)
  private let roots: [String: String]
  private let salt: String
  private let started = Date()
  private var origins: [String: SessionOrigin] = [:]
  private let report: (String, [String: SessionOrigin]) -> Void
  private var stream: FSEventStreamRef?
  private var timer: DispatchSourceTimer?
  private var cursors = [String: Cursor]()
  private var pending = Set<String>()
  private var tracker: JSValue?
  private var lastOrigins: [String: SessionOrigin] = [:]
  private var previous = ""

  // FSEvents reports physical paths, including /private/var for /var.
  private static func physical(_ path: String) -> String? {
    guard let resolved = realpath(path, nil) else { return nil }
    defer { free(resolved) }
    return String(cString: resolved)
  }

  init(home: URL, salt: String, source: String, report: @escaping (String, [String: SessionOrigin]) -> Void) throws {
    roots = ["codex": ".codex/sessions", "claude": ".claude/projects"].mapValues {
      let path = (Self.physical(home.path) ?? home.path) + "/" + $0
      return (Self.physical(path) ?? path) + "/"
    }
    self.report = report
    self.salt = salt
    try queue.sync {
      guard let context = JSContext() else { throw Failure("Session tracker unavailable.") }
      context.evaluateScript(source)
      tracker = context.objectForKeyedSubscript("SessionEvents")?.invokeMethod(
        "makeTracker", withArguments: [started.timeIntervalSince1970 * 1000])
      guard tracker?.isObject == true, context.exception == nil else {
        throw Failure("Unable to initialize the session tracker.")
      }
    }
  }

  func start() throws {
    try queue.sync {
      let paths = roots.values.filter { FileManager.default.fileExists(atPath: $0) }
      guard !paths.isEmpty else {
        throw Failure("Start a local Codex or Claude Code session first, then enable Automatic status.")
      }
      var context = FSEventStreamContext(version: 0, info: Unmanaged.passUnretained(self).toOpaque(),
                                         retain: nil, release: nil, copyDescription: nil)
      guard let source = FSEventStreamCreate(nil, { _, info, count, paths, _, _ in
        guard let info else { return }
        let watcher = Unmanaged<SessionObserver>.fromOpaque(info).takeUnretainedValue()
        let names = paths.assumingMemoryBound(to: UnsafePointer<CChar>.self)
        for i in 0..<count {
          let path = String(cString: names[i])
          if path.hasSuffix(".jsonl") { watcher.pending.insert(path) }
        }
      }, &context, Array(paths) as CFArray, FSEventStreamEventId(kFSEventStreamEventIdSinceNow),
          0.25, FSEventStreamCreateFlags(kFSEventStreamCreateFlagFileEvents)) else {
        throw Failure("Unable to observe local sessions.")
      }
      stream = source
      FSEventStreamSetDispatchQueue(source, queue)
      guard FSEventStreamStart(source) else {
        FSEventStreamInvalidate(source)
        FSEventStreamRelease(source)
        stream = nil
        throw Failure("Unable to start local updates.")
      }
      let watchingClaude = paths.contains(roots["claude"] ?? "")
      let timer = DispatchSource.makeTimerSource(queue: queue)
      self.timer = timer
      timer.schedule(deadline: .now(), repeating: 1, leeway: .milliseconds(100))
      var tick = 0
      timer.setEventHandler { [weak self] in
        self?.poll(reconcile: tick % 5 == 0, scanClaude: tick % (watchingClaude ? 30 : 5) == 0)
        tick += 1
      }
      timer.resume()
      report("ready", [:])
    }
  }

  func stop() {
    queue.sync {
      timer?.cancel()
      timer = nil
      if let source = stream {
        FSEventStreamStop(source)
        FSEventStreamInvalidate(source)
        FSEventStreamRelease(source)
        stream = nil
      }
      tracker = nil
    }
  }

  // A notification may be coalesced, or Claude Code may first run after
  // monitoring starts. Only consider top-level logs in real project folders.
  private func discoverClaude() {
    guard let root = roots["claude"] else { return }
    let fm = FileManager.default
    for project in (try? fm.contentsOfDirectory(atPath: root)) ?? [] {
      let dir = root + project
      var info = stat()
      guard lstat(dir, &info) == 0, (info.st_mode & S_IFMT) == S_IFDIR,
            Self.physical(dir) == dir else { continue }
      for name in (try? fm.contentsOfDirectory(atPath: dir)) ?? [] where name.hasSuffix(".jsonl") {
        pending.insert(dir + "/" + name)
      }
    }
  }

  private func poll(reconcile: Bool, scanClaude: Bool) {
    if scanClaude { discoverClaude() }
    if reconcile {
      pending.formUnion(cursors.keys)
      // Coalesced filesystem notifications can miss a new Codex log.
      if let root = roots["codex"] {
        let cal = Calendar.current
        for delta in [0, -1] {
          guard let date = cal.date(byAdding: .day, value: delta, to: Date()) else { continue }
          let dir = root + String(format: "%04d/%02d/%02d/", cal.component(.year, from: date),
                                  cal.component(.month, from: date), cal.component(.day, from: date))
          for name in (try? FileManager.default.contentsOfDirectory(atPath: dir)) ?? [] where name.hasSuffix(".jsonl") {
            pending.insert(dir + name)
          }
        }
      }
    }
    for path in pending { tail(path) }
    pending.removeAll()
    guard let line = tracker?.invokeMethod("snapshot", withArguments: [Date().timeIntervalSince1970 * 1000])?.toString(),
          let snapshot = AgentSnapshot(line) else { return }
    let ids = Set(snapshot.sessions.map(\.id))
    origins = origins.filter { ids.contains($0.key) }
    guard line != previous || origins != lastOrigins else { return }
    lastOrigins = origins
    previous = line
    report(line, origins)
  }

  private func tail(_ path: String) {
    guard let agent = roots.first(where: { path.hasPrefix($0.value) })?.key,
          !path.contains("/subagents/"), !(path as NSString).lastPathComponent.hasPrefix("agent-") else { return }
    var info = stat()
    guard lstat(path, &info) == 0, (info.st_mode & S_IFMT) == S_IFREG else {
      cursors.removeValue(forKey: path)
      return
    }
    let old = cursors[path]
    if old?.size == info.st_size && old?.inode == info.st_ino { return }
    guard Double(info.st_mtimespec.tv_sec + 1) >= started.timeIntervalSince1970,
          Self.physical(path) == path else { return }
    let fd = open(path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC)
    guard fd >= 0 else { return }
    let handle = FileHandle(fileDescriptor: fd, closeOnDealloc: true)
    defer { try? handle.close() }
    guard fstat(fd, &info) == 0, (info.st_mode & S_IFMT) == S_IFREG else { return }
    let pos = old?.position ?? 0
    let base = old?.inode == info.st_ino && pos <= info.st_size ? pos : 0
    let offset = max(base, info.st_size - 2 * 1024 * 1024)
    do {
      try handle.seek(toOffset: UInt64(offset))
      let bytes = try handle.read(upToCount: Int(info.st_size - offset)) ?? Data()
      let end = bytes.lastIndex(of: 10).map { $0 + 1 } ?? 0
      let start = offset > base ? (bytes.firstIndex(of: 10).map { $0 + 1 } ?? end) : 0
      if start < end {
        let id = SHA256.hash(data: Data((salt + path).utf8)).prefix(12).map { String(format: "%02x", $0) }.joined()
        // A resumed session's metadata can be far outside the 2 MiB activity tail.
        if origins[id] == nil || base == 0 {
          try handle.seek(toOffset: 0)
          let head = try handle.read(upToCount: 256 * 1024) ?? Data()
          origins[id] = SessionOrigin.read(head, provider: agent, filename: (path as NSString).lastPathComponent)
        }
        let text = String(decoding: bytes[start..<end], as: UTF8.self)
        tracker?.invokeMethod("ingest", withArguments: [id, agent, text, Date().timeIntervalSince1970 * 1000])
      }
      if cursors.count >= 2048, old == nil, let first = cursors.keys.first { cursors.removeValue(forKey: first) }
      cursors[path] = Cursor(inode: info.st_ino, position: offset + Int64(end), size: info.st_size)
    } catch { return }
  }
}
