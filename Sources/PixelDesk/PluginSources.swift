import AppKit
import Darwin
import EventKit
import Foundation

// Each source has a fixed operation. Plugin data cannot choose an executable,
// AppleScript, HTTP origin, local file, or permission scope.
enum SourcePolicy {
  static func feed(_ port: String) throws -> URL {
    guard let number = Int(port), (1024...65535).contains(number), String(number) == port,
      let url = URL(string: "http://127.0.0.1:\(number)/pixel-desk/v1")
    else { throw Failure("Use a port from 1024 to 65535.") }
    return url
  }
  static func github(_ repository: String, _ branch: String, _ workflow: String) throws -> String {
    guard
      repository.wholeMatch(of: try Regex(#"[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}"#))
        != nil,
      !repository.contains(".."), !repository.hasSuffix("/."),
      branch.wholeMatch(of: try Regex(#"[A-Za-z0-9_.\/-]{0,120}"#)) != nil, !branch.contains(".."),
      try workflow.isEmpty
        || (workflow.wholeMatch(of: try Regex(#"[A-Za-z0-9_.-]{1,96}\.ya?ml"#)) != nil
          && !workflow.contains(".."))
    else { throw Failure("Check the owner/repository, branch and workflow file name.") }
    return "/repos/" + repository + "/actions/"
      + (workflow.isEmpty ? "" : "workflows/" + workflow + "/") + "runs?per_page=1"
      + (branch.isEmpty ? "" : "&branch=" + branch)
  }
  static func interval(_ descriptor: String) -> Int {
    guard let d = try? JSONSerialization.jsonObject(with: Data(descriptor.utf8)) as? [String: Any],
      d["kind"] as? String == "plugin"
    else { return 60 }
    switch d["plugin"] as? String {
    case "system", "music", "feed": return 10
    case "focus": return 15
    case "actions": return 120
    // The renderer shares a 15-minute cache per repository with the preview.
    // Recheck it each minute so a wall-clock boundary cannot skip a full interval.
    case "stats": return 60
    default: return 60
    }
  }
}

private final class ReadOnlyHTTP: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
  func urlSession(
    _ session: URLSession, task: URLSessionTask,
    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
    completionHandler: @escaping @Sendable (URLRequest?) -> Void
  ) { completionHandler(nil) }
  func get(_ url: URL, local: Bool) async throws -> Data {
    let settings = URLSessionConfiguration.ephemeral
    settings.httpShouldSetCookies = false
    settings.urlCredentialStorage = nil
    settings.urlCache = nil
    settings.timeoutIntervalForRequest = local ? 3 : 8
    settings.timeoutIntervalForResource = local ? 5 : 12
    if local { settings.connectionProxyDictionary = [:] }
    let session = URLSession(configuration: settings, delegate: self, delegateQueue: nil)
    defer { session.invalidateAndCancel() }
    var request = URLRequest(url: url)
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    request.setValue("PixelDeskMac", forHTTPHeaderField: "User-Agent")
    let (stream, response) = try await session.bytes(for: request)
    if local, (response as? HTTPURLResponse)?.statusCode == 404, url.path == "/pixel-desk/v1" {
      let legacy = url.deletingLastPathComponent().deletingLastPathComponent()
        .appendingPathComponent("pixel-agents/v1")
      return try await get(legacy, local: true)
    }
    guard let http = response as? HTTPURLResponse, http.statusCode == 200 else {
      throw Failure(
        local
          ? "Local feed unavailable. Check the port and server."
          : "GitHub request failed. Check the repository, access and API limits.")
    }
    let limit = local ? 65536 : 262144
    guard response.expectedContentLength <= limit, response.mimeType?.contains("json") == true
    else { throw Failure("Expected a small JSON response.") }
    var bytes = Data()
    for try await b in stream {
      guard bytes.count < limit else { throw Failure("Feed exceeds size limit.") }
      bytes.append(b)
    }
    return bytes
  }
}

struct MachineSample {
  static func ticks() -> [UInt32]? {
    var info = host_cpu_load_info()
    var count = mach_msg_type_number_t(
      MemoryLayout<host_cpu_load_info>.size / MemoryLayout<integer_t>.size)
    let status = withUnsafeMutablePointer(to: &info) { p in
      p.withMemoryRebound(to: integer_t.self, capacity: Int(count)) {
        host_statistics(mach_host_self(), HOST_CPU_LOAD_INFO, $0, &count)
      }
    }
    guard status == KERN_SUCCESS else { return nil }
    return [info.cpu_ticks.0, info.cpu_ticks.1, info.cpu_ticks.2, info.cpu_ticks.3]
  }
  static func cpu(_ a: [UInt32], _ b: [UInt32]) -> Int? {
    guard a.count == 4, b.count == 4 else { return nil }
    let delta = zip(a, b).map { Double($1 &- $0) }
    let total = delta.reduce(0, +)
    guard total > 0 else { return nil }
    return Int((100 * (1 - delta[2] / total)).rounded())
  }
  static func read() async throws -> [String: Int] {
    guard let start = ticks() else { throw Failure("CPU sample unavailable.") }
    try await Task.sleep(nanoseconds: 320_000_000)
    guard let end = ticks(), let load = cpu(start, end) else {
      throw Failure("CPU sample unavailable.")
    }
    var vm = vm_statistics64()
    var count = mach_msg_type_number_t(
      MemoryLayout<vm_statistics64>.size / MemoryLayout<integer_t>.size)
    let result = withUnsafeMutablePointer(to: &vm) { p in
      p.withMemoryRebound(to: integer_t.self, capacity: Int(count)) {
        host_statistics64(mach_host_self(), HOST_VM_INFO64, $0, &count)
      }
    }
    guard result == KERN_SUCCESS else { throw Failure("Memory sample unavailable.") }
    let pages = UInt64(vm.active_count) + UInt64(vm.wire_count) + UInt64(vm.compressor_page_count)
    let ram = min(
      100,
      Int(
        100 * pages * UInt64(vm_kernel_page_size) / max(1, ProcessInfo.processInfo.physicalMemory)))
    let disk = try FileManager.default.attributesOfFileSystem(forPath: NSHomeDirectory())
    guard let total = disk[.systemSize] as? NSNumber, let free = disk[.systemFreeSize] as? NSNumber,
      total.doubleValue > 0
    else { throw Failure("Disk sample unavailable.") }
    return [
      "cpu": load, "ram": ram,
      "disk": max(0, min(100, Int((100 * (1 - free.doubleValue / total.doubleValue)).rounded()))),
    ]
  }
}

@MainActor final class PluginSources {
  private lazy var calendar = EKEventStore()
  private let networking = ReadOnlyHTTP()
  private func calendarSample(ask: Bool, titles: Bool) async throws -> [String: Any] {
    if EKEventStore.authorizationStatus(for: .event) != .fullAccess && ask {
      _ = try await calendar.requestFullAccessToEvents()
    }
    guard EKEventStore.authorizationStatus(for: .event) == .fullAccess else {
      throw Failure("Allow calendar access to preview events.")
    }
    let now = Date()
    let until = now.addingTimeInterval(86400)
    let predicate = calendar.predicateForEvents(withStart: now, end: until, calendars: nil)
    let events = calendar.events(matching: predicate).filter {
      !$0.isAllDay && $0.status != .canceled && $0.endDate > now && $0.startDate < until
    }.sorted { $0.startDate < $1.startDate }
    guard let event = events.first else { return ["empty": true] }
    return [
      "start": event.startDate.timeIntervalSince1970 * 1000,
      "end": event.endDate.timeIntervalSince1970 * 1000,
      "title": titles ? String((event.title ?? "Event").prefix(72)) : "",
    ]
  }

  // Capture just the fixed command's output. Never forward stderr or arbitrary arguments.
  private static func fixedProcess(_ executable: String, _ args: [String]) async throws -> Data {
    let process = Process()
    let pipe = Pipe()
    process.executableURL = URL(fileURLWithPath: executable)
    process.arguments = args
    process.standardInput = FileHandle.nullDevice
    process.standardOutput = pipe
    process.standardError = FileHandle.nullDevice
    process.environment = [
      "HOME": NSHomeDirectory(), "GH_PROMPT_DISABLED": "1",
      "PATH": "/usr/bin:/bin:/opt/homebrew/bin:/usr/local/bin", "GH_PAGER": "cat",
    ]
    return try await withCheckedThrowingContinuation { continuation in
      process.terminationHandler = { task in
        let data = pipe.fileHandleForReading.readDataToEndOfFile()
        if task.terminationStatus == 0 && data.count < 8192 {
          continuation.resume(returning: data)
        } else {
          continuation.resume(
            throwing: Failure("Source unavailable. Check its permissions and sign-in."))
        }
      }
      do {
        try process.run()
        DispatchQueue.global().asyncAfter(deadline: .now() + 20) {
          if process.isRunning { process.terminate() }
        }
      } catch { continuation.resume(throwing: Failure("Required app or CLI unavailable.")) }
    }
  }
  private func music(_ player: String, ask: Bool, titles: Bool) async throws -> [String: Any] {
    let spotify = player == "spotify"
    let id = spotify ? "com.spotify.client" : "com.apple.Music"
    guard !NSRunningApplication.runningApplications(withBundleIdentifier: id).isEmpty else {
      throw Failure(spotify ? "Open Spotify on this Mac first." : "Open Music on this Mac first.")
    }
    let key = "connect." + id
    guard ask || UserDefaults.standard.bool(forKey: key) else {
      throw Failure("Choose Connect to read the player.")
    }
    let script = """
      tell application id "\(id)"
        set playState to player state as string
        if playState is "stopped" then return "stopped"
        set playPosition to player position
        set totalDuration to duration of current track
        set trackLabel to ""
        set artistLabel to ""
        \(titles ? "set trackLabel to name of current track\nset artistLabel to artist of current track" : "")
        return playState & linefeed & (playPosition as string) & linefeed & (totalDuration as string) & linefeed & trackLabel & linefeed & artistLabel
      end tell
      """
    let data = try await Self.fixedProcess("/usr/bin/osascript", ["-e", script])
    let lines = String(decoding: data, as: UTF8.self).components(separatedBy: "\n")
    guard let state = lines.first, ["playing", "paused", "stopped"].contains(state) else {
      throw Failure("Playback state unavailable.")
    }
    if ask { UserDefaults.standard.set(true, forKey: key) }
    guard lines.count >= 5 else { return ["state": state] }
    let duration =
      (Double(lines[2].replacingOccurrences(of: ",", with: ".")) ?? 0) / (spotify ? 1000 : 1)
    let position = Double(lines[1].replacingOccurrences(of: ",", with: ".")) ?? 0
    return [
      "state": state, "progress": min(1, max(0, position / max(duration, 1))),
      "title": titles ? String(lines[3].prefix(72)) : "",
      "artist": titles ? String(lines[4].prefix(72)) : "",
    ]
  }

  private static func githubCLI() throws -> String {
    guard let path = ["/opt/homebrew/bin/gh", "/usr/local/bin/gh"].first(where: {
      FileManager.default.isExecutableFile(atPath: $0)
    }) else { throw Failure("GitHub CLI is not installed.") }
    return path
  }

  static func signedInStats(_ input: String) async throws -> GitHubStats {
    let parts = try GitHubStats.repository(input).split(separator: "/")
    let result = try await fixedProcess(githubCLI(), [
      "api", "graphql", "--hostname", "github.com",
      "-f", "query=" + GitHubStats.query, "-f", "owner=" + parts[0], "-f", "name=" + parts[1]
    ])
    return try GitHubStats.decodeCLI(result)
  }

  private func stats(_ d: [String: String], ask: Bool) async throws -> GitHubStats {
    let repo = try GitHubStats.repository(d["repo"] ?? "")
    if d["cli"] == "yes" {
      let key = "connect.stats." + repo.lowercased()
      guard ask || UserDefaults.standard.bool(forKey: key) else {
        throw Failure("Choose Connect to use the GitHub CLI for this repository.")
      }
      let result = try await Self.signedInStats(repo)
      if ask { UserDefaults.standard.set(true, forKey: key) }
      return result
    }
    let project = try await networking.get(GitHubStats.endpoint(repo), local: false)
    async let pulls = networking.get(GitHubStats.endpoint(repo, search: .pr), local: false)
    async let issues = networking.get(GitHubStats.endpoint(repo, search: .issue), local: false)
    return try await GitHubStats.decode(project: project, pulls: pulls, issues: issues)
  }

  func sample(_ d: [String: String]) async throws -> String {
    var payload: [String: Any]
    let ask = d["ask"] == "yes"
    let titles = d["titles"] == "yes"
    switch d["source"] {
    case "calendar": payload = try await calendarSample(ask: ask, titles: titles)
    case "music": payload = try await music(d["player"] ?? "", ask: ask, titles: titles)
    case "system": payload = try await MachineSample.read()
    case "stats":
      let counts = try await stats(d, ask: ask)
      return String(decoding: try JSONEncoder().encode(counts), as: UTF8.self)
    case "feed":
      let data = try await networking.get(SourcePolicy.feed(d["port"] ?? ""), local: true)
      guard let body = String(data: data, encoding: .utf8) else {
        throw Failure("Feed must contain UTF-8 JSON.")
      }
      return body
    case "actions":
      let route = try SourcePolicy.github(d["repo"] ?? "", d["branch"] ?? "", d["workflow"] ?? "")
      let result: Data
      if d["cli"] == "yes" {
        let key = "connect.githubCLI"
        guard ask || UserDefaults.standard.bool(forKey: key) else {
          throw Failure("Choose Connect to use your signed-in GitHub CLI.")
        }
        let path = try Self.githubCLI()
        result = try await Self.fixedProcess(
          path,
          [
            "api", "--hostname", "github.com", "--method", "GET", route, "--jq",
            "{workflow_runs: [.workflow_runs[] | {status,conclusion,run_number}]}",
          ])
        if ask { UserDefaults.standard.set(true, forKey: key) }
      } else {
        guard let url = URL(string: "https://api.github.com" + route) else {
          throw Failure("Invalid repository.")
        }
        result = try await networking.get(url, local: false)
      }
      guard let json = try JSONSerialization.jsonObject(with: result) as? [String: Any],
        let runs = json["workflow_runs"] as? [[String: Any]]
      else { throw Failure("Invalid workflow response.") }
      if let run = runs.first {
        payload = [
          "state": run["conclusion"] as? String ?? run["status"] as? String ?? "unknown",
          "number": run["run_number"] as? Int ?? 0,
        ]
      } else {
        payload = ["empty": true]
      }
    default: throw Failure("Unknown data source.")
    }
    return String(decoding: try JSONSerialization.data(withJSONObject: payload), as: UTF8.self)
  }
}
