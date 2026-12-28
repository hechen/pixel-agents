import AppKit
import SwiftUI
import Network
import UniformTypeIdentifiers
import WebKit

struct Failure: LocalizedError {
  let errorDescription: String?
  init(_ reason: String) { errorDescription = reason }
}

// Use one pinned LAN device. Never follow HTTP redirects or return network details to web content.
final class Device: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
  struct Config: Codable, Equatable, Sendable { let ip, mac: String }
  struct Info: Decodable { let mac, appVer, mcuVer: String }
  struct ResultCode: Decodable { let code: Int? }

  func urlSession(
    _ session: URLSession, task: URLSessionTask,
    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
    completionHandler: @escaping @Sendable (URLRequest?) -> Void
  ) {
    completionHandler(nil)
  }
  static var configURL: URL {
    FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("PixelDesk/clock.json")
  }
  static func saved(at url: URL = configURL) -> Config? {
    guard let bytes = try? Data(contentsOf: url) else { return nil }
    return try? JSONDecoder().decode(Config.self, from: bytes)
  }
  static func save(_ config: Config, at url: URL = configURL) throws {
    try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    try JSONEncoder().encode(config).write(to: url, options: .atomic)
    try FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: url.path)
  }

  func reconnect() async throws -> String {
    try await ClockDiscovery.reconnect { config in
      try await self.perform("check", data: "", candidate: config, timeout: 2)
    }
  }

  func perform(_ action: String, data: String, candidate: Config? = nil,
               timeout: TimeInterval = 10) async throws -> String {
    guard let config = candidate ?? Self.saved(),
      Config.isLocal(config.ip), [4, 12].contains(config.mac.count)
    else { throw Failure("Choose Connect a clock to find your TC002 on Wi-Fi.") }
    let settings = URLSessionConfiguration.ephemeral
    settings.timeoutIntervalForRequest = timeout
    if action == "check" { settings.timeoutIntervalForResource = timeout }
    settings.requestCachePolicy = .reloadIgnoringLocalCacheData
    let session = URLSession(configuration: settings, delegate: self, delegateQueue: nil)
    defer { session.finishTasksAndInvalidate() }
    func call(_ route: String, _ json: [String: Any]? = nil) async throws -> Data {
      var request = URLRequest(url: URL(string: "http://" + config.ip + route)!)
      if let json {
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: json)
      }
      let (bytes, response) = try await session.data(for: request)
      guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
        throw Failure("The clock declined the request.")
      }
      if json != nil, !bytes.isEmpty,
        let code = try JSONDecoder().decode(ResultCode.self, from: bytes).code, code != 200
      {
        throw Failure("Clock error \(code)")
      }
      return bytes
    }
    let info = try JSONDecoder().decode(Info.self, from: try await call("/getBase"))
    let mac = info.mac.lowercased().filter({ $0.isHexDigit })
    guard !info.appVer.isEmpty, !info.mcuVer.isEmpty, mac.count == 12,
      mac == config.mac || (action == "connect" && config.mac.count == 4 && mac.hasSuffix(config.mac))
    else { throw Failure("Different device detected. Nothing was sent.") }
    switch action {
    case "check": break
    case "connect":
      try Self.save(Config(ip: config.ip, mac: mac))
    case "retireNight":
      // The NAS checks this reserved slot before falling back to the clock face.
      // Never remove an unrelated slot or modify a different paired clock.
      guard UserDefaults.standard.string(forKey: "nightBackupClock") == mac else { break }
      let name = "PDNight" + mac.suffix(4)
      let list = try await call("/api/customList")
      if let body = try JSONSerialization.jsonObject(with: list) as? [String: Any],
        let apps = body["apps"] as? [Any],
        apps.contains(where: { ($0 as? String ?? (($0 as? [String: Any])?["appName"] as? String)) == name }) {
        _ = try await call("/api/custom?name=" + name, [:])
      }
    case "home": _ = try await call("/switchApp", ["type": "tools", "index": 1])
    case "show":
      guard data.count < 59970, let bytes = Data(base64Encoded: data),
        bytes.starts(with: Array("GIF89a".utf8) + [52, 0, 16, 0])
      else { throw Failure("Invalid 52 × 16 GIF.") }
      _ = try await call(
        "/api/custom?name=PixelAgents",
        ["image": [["data": "data:image/gif;base64," + data, "position": [0, 0]]]])
      _ = try await call("/api/switchDiyApp?name=PixelAgents", [:])
    default: throw Failure("Unknown action.")
    }
    return "TC002 · " + config.mac.suffix(4).uppercased() + " · v" + info.appVer
  }
}

@MainActor
final class Studio: NSObject, NSApplicationDelegate, WKScriptMessageHandlerWithReply,
  WKNavigationDelegate
{
  private let window = NSWindow(
    contentRect: NSRect(x: 0, y: 0, width: 810, height: 790),
    styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
  private var status: NSStatusItem!
  private var settingsWindow: NSWindow?
  private var updates: AppUpdates?
  private let sources = PluginSources()
  private let device = Device()
  private let activity = Activity()
  private var automatic = false
  private var office = false
  private var snapshot = AgentSnapshot.resting
  private var officeRevision = 0
  private var followsSessions = false
  private var pager = SessionPager()
  private var focused: OfficeSession?
  private var sessionRevision = 0
  private var playback = Playback()
  private var nightSchedule = (UserDefaults.standard.data(forKey: "nightSchedule")
    .flatMap { try? NightSchedule.decode($0) }) ?? NightSchedule()
  private var connected = false
  private var manual: (gif: String, title: String, key: String)?
  // Only remember that the clock needs waking. Never persist the user's pixels.
  private var needsWake = UserDefaults.standard.bool(forKey: "nightOnClock") {
    didSet { UserDefaults.standard.set(needsWake, forKey: "nightOnClock") }
  }
  private var ticker: Timer?
  private var last: Playback.Target?
  private var lastPeriod = -1
  private var timerRevision = 0
  private var lastGIF: String?
  private var standalone = false
  private var requestClock = false
  private var sending = false
  private var busy = false
  private var nextAttempt: TimeInterval = 0
  private var retryDelay: TimeInterval = 2
  // Keep the last acknowledged output independent of the selection and pending requests.
  private var output = ""
  private var outputKey = ""
  private var lastSummary = ""
  private let statusTitle = NSMenuItem(title: "Pixel Desk", action: nil, keyEquivalent: "")
  private let skip = NSMenuItem(
    title: "Next Scene", action: #selector(nextScene), keyEquivalent: "")
  private let returnToClock = NSMenuItem(
    title: "Stop Automation and Show Time", action: #selector(resetDisplay), keyEquivalent: "")
  func applicationWillTerminate(_ notification: Notification) {
    activity.stop()
    ticker?.invalidate()
  }
  private func report(_ message: String) {
    let running = playback.rotation != nil
    skip.isEnabled = running && !busy
    returnToClock.isEnabled = !busy && playback.night == nil
    let summary = "\(outputKey)|\(output)|\(sessionRevision)|\(focused?.id ?? "")|\(pager.pin ?? "")|\(snapshot.codex)|\(snapshot.claude)|\(message)|\(running)|\(playback.index)|\(automatic)|\(playback.quiet)"
    guard summary != lastSummary else { return }
    lastSummary = summary
    statusTitle.title = message
    status.button?.toolTip = message
    let symbol =
      playback.quiet
      ? "moon" : playback.agent != nil ? "cpu" : running ? "play.rectangle" : "square.grid.3x3.fill"
    status.button?.image = NSImage(systemSymbolName: symbol, accessibilityDescription: message)
    web.callAsyncJavaScript(
      "window.receivePlayback(details)",
      arguments: [
        "details": [
          "active": running, "standalone": standalone, "index": playback.index,
          "sessions": snapshot.sessions.map { activity.origins[$0.id]?.row($0) ?? $0.fields }, "focus": focused?.id ?? "",
          "pin": pager.pin ?? "", "automatic": automatic, "codex": snapshot.codex.rawValue, "claude": snapshot.claude.rawValue,
          "quiet": playback.quiet, "night": playback.night != nil, "message": message, "output": output, "outputKey": outputKey,
        ] as [String: Any]
      ], in: nil, in: .page, completionHandler: nil)
  }

  private func updateTimer() {
    let scheduled = connected && (nightSchedule.enabled || nightSchedule.until.map { $0 > Date() } == true || needsWake || playback.night != nil)
    if scheduled || playback.rotation != nil || requestClock || (automatic && playback.agent != nil) {
      if ticker == nil {
        ticker = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
          Task { @MainActor in self?.refresh() }
        }
        ticker?.tolerance = 0.2
      }
    } else {
      ticker?.invalidate()
      ticker = nil
    }
  }
  private func refresh() {
    if automatic {
      let selected = pager.select(office && followsSessions ? snapshot.sessions : [],
                                  at: ProcessInfo.processInfo.systemUptime)
      if selected?.id != focused?.id {
        officeRevision &+= 1
        if case .agent = last { last = nil }
      }
      focused = selected
      playback.agent = selected?.label ?? snapshot.label(office: office, hasPlaylist: playback.rotation != nil)
    }
    let night = connected ? nightSchedule.active(at: Date()) : nil
    if playback.night != night {
      playback.night = night
      nextAttempt = 0
      retryDelay = 2
      report(night == nil ? "Resuming display…" : "Starting Do Not Disturb…")
    }
    updateTimer()
    guard !sending, !busy, playback.rotation != nil || playback.agent != nil || requestClock
      || night != nil || (connected && needsWake) else {
      return
    }
    let now = ProcessInfo.processInfo.systemUptime
    let dc = Calendar.current.dateComponents([.hour, .minute], from: Date())
    let target = playback.target(at: now, minute: (dc.hour ?? 0) * 60 + (dc.minute ?? 0))
    let restore = needsWake && !automatic && playback.rotation == nil ? manual : nil
    let title: String
    switch target {
    case .rest(let screen): title = "Do Not Disturb · " + (screen == .drift ? "Moving pixel" : "Black screen")
    case .agent(let label):
      title = followsSessions && snapshot.live.isEmpty
        ? "Pixel Office · Standby" : "Auto · " + label.capitalized
    case .item(let index, let item):
      title = standalone ? "Live · " + item.name : "Playlist · \(index+1) · " + item.name
    case .clock: title = restore?.title ?? (playback.quiet ? "Quiet hours · Clock face" : "Clock face")
    }
    let cadence: Int
    if case .item(_, let item) = target, let descriptor = item.live {
      cadence = SourcePolicy.interval(descriptor)
    } else {
      cadence = 60
    }
    let currentPeriod = Int(Date().timeIntervalSince1970) / cadence
    let liveDue: Bool
    if case .item(_, let entry) = target, entry.live != nil {
      liveDue = currentPeriod != lastPeriod
    } else {
      liveDue = false
    }
    if target == last && !liveDue {
      if target == .clock {
        requestClock = false
        if manual != nil && !automatic && playback.rotation == nil { return }
      }
      report(title)
      return
    }
    guard now >= nextAttempt else { return }
    let rendering = officeRevision
    let session = focused
    let sessionCount = snapshot.live.count
    let position = snapshot.live.firstIndex { $0.id == session?.id } ?? 0
    let revision = timerRevision
    sending = true
    Task {
      defer {
        sending = false
        updateTimer()
      }
      do {
        switch target {
        case .rest(let screen):
          guard let file = Bundle.main.url(forResource: "night-" + screen.rawValue, withExtension: "gif")
          else { throw Failure("Missing screensaver. Reinstall Pixel Desk.") }
          let gif = try Data(contentsOf: file).base64EncodedString()
          _ = try await device.perform("show", data: gif)
        case .clock:
          if let restore {
            _ = try await device.perform("show", data: restore.gif)
          } else {
            _ = try await device.perform("home", data: "")
          }
          requestClock = false
        case .item(_, let item):
          var data = item.gif
          if let descriptor = item.live {
            data = try await withCheckedThrowingContinuation {
              (continuation: CheckedContinuation<String, Error>) in
              web.callAsyncJavaScript(
                "return await window.renderLive(config)", arguments: ["config": descriptor],
                in: nil, in: .page
              ) { result in
                switch result {
                case .success(let value):
                  if let text = value as? String {
                    continuation.resume(returning: text)
                  } else {
                    continuation.resume(throwing: Rotation.Invalid.payload)
                  }
                case .failure(let error): continuation.resume(throwing: error)
                }
              }
            }
            let dc = Calendar.current.dateComponents([.hour, .minute], from: Date())
            guard
              playback.target(
                at: ProcessInfo.processInfo.systemUptime,
                minute: (dc.hour ?? 0) * 60 + (dc.minute ?? 0)) == target
            else { return }
          }
          guard let gif = data else { throw Rotation.Invalid.payload }
          if last != target || gif != lastGIF {
            _ = try await device.perform("show", data: gif)
          }
          lastPeriod = revision == timerRevision ? currentPeriod : -1
          lastGIF = gif
        case .agent(let label):
          if office {
            let gif = try await web.callAsyncJavaScript(
              "return window.renderOffice(left,right,session,position,count)",
              arguments: ["left": snapshot.codex.rawValue, "right": snapshot.claude.rawValue,
                          "session": session?.fields ?? [:], "position": position, "count": sessionCount],
              in: nil, contentWorld: .page)
            guard rendering == officeRevision, automatic, playback.agent == label,
              !playback.quiet else { return }
            guard let gif = gif as? String else { throw Rotation.Invalid.payload }
            _ = try await device.perform("show", data: gif)
          } else {
            let name = label.replacingOccurrences(of: " ", with: "-")
            guard let file = Bundle.main.url(forResource: name, withExtension: "gif") else {
              throw Rotation.Invalid.payload
            }
            _ = try await device.perform("show", data: Data(contentsOf: file).base64EncodedString())
          }
          if rendering != officeRevision { last = nil; return }
        }
        output = title
        if case .rest = target { needsWake = true }
        else if needsWake {
          if let paired = UserDefaults.standard.string(forKey: "nightBackupClock"),
            paired == Device.saved()?.mac {
            _ = try await device.perform("retireNight", data: "")
          }
          needsWake = false
        }
        switch target {
        case .rest: outputKey = ""
        case .agent: outputKey = "agents"
        case .clock: outputKey = restore?.key ?? ""
        case .item(_, let item):
          outputKey = "playlist"
          if standalone, let live = item.live,
            let config = try? JSONSerialization.jsonObject(with: Data(live.utf8)) as? [String: Any] {
            switch config["kind"] as? String {
            case "plugin": outputKey = config["plugin"] as? String ?? ""
            case "day": outputKey = "feed"
            case "weather": outputKey = "weather"
            default: outputKey = "world"
            }
          }
        }
        last = target
        retryDelay = 2
        nextAttempt = ProcessInfo.processInfo.systemUptime + 0.7
        report(title)
      } catch {
        last = nil
        output = ""
        outputKey = ""
        nextAttempt = ProcessInfo.processInfo.systemUptime + retryDelay
        report("Retry in \(Int(retryDelay))s · " + error.localizedDescription)
        retryDelay = min(60, retryDelay * 2)
        if playback.rotation == nil && playback.agent == nil && !automatic { requestClock = false }
      }
    }
  }
  private func change(_ line: String) {
    guard automatic else { return }
    if line == "ready" {
      if playback.rotation == nil { report("Watching for new activity") }
      return
    }
    if line == "stopped" {
      activity.stop()
      clearSessions()
      automatic = false
      UserDefaults.standard.set(false, forKey: "auto")
      report("Auto stopped")
    } else if let next = AgentSnapshot(line) {
      if office && followsSessions && next.live.map(\.id) != snapshot.live.map(\.id) {
        officeRevision &+= 1
        if case .agent = last { last = nil }
      }
      snapshot = next
      sessionRevision &+= 1
      if office { report(statusTitle.title) }
    } else {
      return
    }
    playback.agent = automatic ? snapshot.label(office: office, hasPlaylist: playback.rotation != nil) : nil
    if playback.agent == nil && playback.rotation != nil { report("Resuming playback") }
    requestClock = playback.agent == nil && playback.rotation == nil
    refresh()
  }
  private func clearSessions() {
    focused = nil
    pager = SessionPager()
    snapshot = .resting
    sessionRevision &+= 1
  }
  private func stopAuto() {
    automatic = false
    UserDefaults.standard.set(false, forKey: "auto")
    activity.stop()
    clearSessions()
    playback.agent = nil
  }
  @objc private func nextScene() {
    guard !busy, playback.rotation != nil else { return }
    playback.advance()
    refresh()
  }
  @objc private func resetDisplay() {
    guard !busy else { return }
    manual = nil
    stopAuto()
    standalone = false
    playback.set(nil)
    requestClock = true
    nextAttempt = 0
    report("Returning to clock…")
    refresh()
  }
  @objc private func menuClick() {
    guard
      NSApp.currentEvent?.type == .rightMouseUp
        || NSApp.currentEvent?.modifierFlags.contains(.control) == true
    else {
      reveal()
      return
    }
    let menu = NSMenu()
    menu.autoenablesItems = false
    statusTitle.isEnabled = false
    menu.addItem(statusTitle)
    menu.addItem(.separator())
    menu.addItem(withTitle: "Open Pixel Desk", action: #selector(reveal), keyEquivalent: "")
      .target = self
    menu.addItem(withTitle: "Settings…", action: #selector(openSettings), keyEquivalent: ",").target = self
    menu.addItem(.separator())
    skip.isEnabled = !busy && playback.rotation != nil
    returnToClock.isEnabled = !busy && playback.night == nil
    for item in [skip, returnToClock] {
      item.target = self
      menu.addItem(item)
    }
    if let updates { updates.addItems(to: menu) } else { menu.addItem(.separator()) }
    menu.addItem(
      withTitle: "Quit Pixel Desk", action: #selector(NSApplication.terminate(_:)),
      keyEquivalent: "q"
    ).target = NSApp
    if let button = status.button {
      menu.popUp(positioning: nil, at: NSPoint(x: 0, y: button.bounds.height + 4), in: button)
    }
    menu.removeAllItems()
  }

  // A link can only select a reviewed catalog entry. Installation stays user initiated.
  private var pendingListing: String?
  private var studioReady = false
  func application(_ application: NSApplication, open urls: [URL]) {
    guard urls.count == 1, let id = MarketplaceLink.pluginID(urls[0]) else { return }
    pendingListing = id
    presentListing()
  }
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    studioReady = true
    presentListing()
  }
  private func presentListing() {
    guard studioReady, let id = pendingListing else { return }
    pendingListing = nil
    reveal()
    web.callAsyncJavaScript("window.reviewPlugin(id)", arguments: ["id": id], in: nil, in: .page) {
      [weak self] result in
      if case .failure = result { self?.report("Open Marketplace and search for " + id) }
    }
  }
  private var web: WKWebView!
  func applicationDidFinishLaunching(_ notification: Notification) {
    let config = WKWebViewConfiguration()
    if let data = try? JSONEncoder().encode(nightSchedule) {
      config.userContentController.addUserScript(WKUserScript(
        source: "window.nightSchedule = " + String(decoding: data, as: UTF8.self),
        injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    if UserDefaults.standard.bool(forKey: "auto") || CommandLine.arguments.contains("--resume-auto")
    {
      config.userContentController.addUserScript(
        WKUserScript(
          source: "window.resumeAutomatic = true", injectionTime: .atDocumentStart,
          forMainFrameOnly: true))
    }
    for preset in ["desk", "weather", "restore", "playlist"]
    where CommandLine.arguments.contains("--start-" + preset) {
      config.userContentController.addUserScript(
        WKUserScript(
          source: "window.startPreset='\(preset)'", injectionTime: .atDocumentStart,
          forMainFrameOnly: true))
    }
    config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "pixel")
    web = WKWebView(frame: window.contentView!.bounds, configuration: config)
    web.navigationDelegate = self
    web.allowsLinkPreview = false
    window.contentView = web
    window.title = "Pixel Desk"
    window.minSize = NSSize(width: 460, height: 540)
    window.isReleasedWhenClosed = false
    if let r = NSScreen.main?.visibleFrame {
      window.setContentSize(NSSize(width: min(810, r.width), height: min(880, r.height - 45)))
    }
    window.center()
    window.setFrameAutosaveName("PixelDeskStudio")
    let page = Bundle.main.url(forResource: "Studio", withExtension: "html")!
    web.loadFileURL(page, allowingReadAccessTo: page)
    let bar = NSMenu()
    let app = NSMenu()
    app.addItem(withTitle: "Show Pixel Desk", action: #selector(reveal), keyEquivalent: "0")
      .target = self
    app.addItem(withTitle: "Quick Switcher…", action: #selector(quickSwitch), keyEquivalent: "k")
      .target = self
    app.addItem(withTitle: "Settings…", action: #selector(openSettings), keyEquivalent: ",").target = self
    updates = AppUpdates()
    updates?.addItems(to: app)
    app.addItem(
      withTitle: "Quit Pixel Desk", action: #selector(NSApplication.terminate(_:)),
      keyEquivalent: "q")
    bar.addItem(withTitle: "", action: nil, keyEquivalent: "").submenu = app
    let fileMenu = NSMenu(title: "File")
    fileMenu.addItem(withTitle: "Open Pack…", action: #selector(openPack), keyEquivalent: "o").target = self
    fileMenu.addItem(withTitle: "Close Window", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
    bar.addItem(withTitle: "", action: nil, keyEquivalent: "").submenu = fileMenu
    let edit = NSMenu(title: "Edit")
    for (name, key) in [
      ("Undo", "z"), ("Cut", "x"), ("Copy", "c"), ("Paste", "v"), ("Select All", "a"),
    ] {
      edit.addItem(
        withTitle: name,
        action: Selector(
          name.prefix(1).lowercased() + name.dropFirst().replacingOccurrences(of: " ", with: "")
            + ":"), keyEquivalent: key)
    }
    bar.addItem(withTitle: "", action: nil, keyEquivalent: "").submenu = edit
    NSApp.mainMenu = bar
    status = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    status.button?.image = NSImage(
      systemSymbolName: "square.grid.3x3.fill", accessibilityDescription: "Pixel Desk")
    status.button?.target = self
    status.button?.sendAction(on: [.leftMouseUp, .rightMouseUp])
    status.button?.action = #selector(menuClick)
    // AppKit can return false when asked to apply the current policy again.
    if !UserDefaults.standard.bool(forKey: "menuBarOnly") || !status.isVisible || status.button == nil
      || (NSApp.activationPolicy() != .accessory && !NSApp.setActivationPolicy(.accessory)) {
      NSApp.setActivationPolicy(.regular)
      reveal()
    }
  }

  @objc private func openSettings() {
    if settingsWindow == nil {
      let view = DeskSettings { [weak self] enabled in
        guard let self else { return false }
        let visible = window.isVisible
        guard !enabled || (status.isVisible && status.button != nil),
          NSApp.setActivationPolicy(enabled ? .accessory : .regular) else { return false }
        UserDefaults.standard.set(enabled, forKey: "menuBarOnly")
        // Changing activation policy can order out our windows.
        DispatchQueue.main.async { [weak self] in
          if visible { self?.window.orderFront(nil) }
          self?.settingsWindow?.makeKeyAndOrderFront(nil)
          NSApp.activate(ignoringOtherApps: true)
        }
        return true
      }
      let panel = NSWindow(contentViewController: NSHostingController(rootView: view))
      panel.title = "Pixel Desk Settings"
      panel.styleMask = [.titled, .closable]
      panel.isReleasedWhenClosed = false
      panel.center()
      settingsWindow = panel
    }
    settingsWindow?.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)
  }
  @objc private func openPack() {
    guard window.attachedSheet == nil else { return }
    reveal()
    web.evaluateJavaScript("window.openPack?.()")
  }
  @objc private func quickSwitch() {
    guard window.attachedSheet == nil else { return }
    reveal()
    web.evaluateJavaScript("window.openSwitcher?.()")
  }
  @objc func reveal() {
    window.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)
  }
  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool
  {
    reveal()
    return true
  }
  func webView(
    _ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    decisionHandler(
      navigationAction.request.url == Bundle.main.url(forResource: "Studio", withExtension: "html")
        ? .allow : .cancel)
  }
  func userContentController(
    _ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
    replyHandler: @escaping (Any?, String?) -> Void
  ) {
    guard message.frameInfo.isMainFrame, let body = message.body as? [String: String],
      let action = body["action"]
    else {
      replyHandler(nil, "Please try again.")
      return
    }
    if action == "settings" {
      openSettings()
      replyHandler("", nil)
      return
    }
    if action == "openThread" {
      guard automatic, let id = body["id"],
        snapshot.sessions.contains(where: { $0.id == id && $0.agent == .codex }),
        let url = activity.origins[id]?.url
      else { replyHandler(nil, "This Codex session is no longer available."); return }
      guard let app = NSWorkspace.shared.urlForApplication(withBundleIdentifier: "com.openai.codex")
      else { replyHandler(nil, "Install the Codex desktop app to open this chat."); return }
      NSWorkspace.shared.open([url], withApplicationAt: app, configuration: .init()) { _, error in
        replyHandler(error == nil ? "" : nil, error == nil ? nil : "Could not open this chat in Codex.")
      }
      return
    }
    if action == "shareStage" {
      guard let code = body["code"], let url = MarketplaceLink.stageDraft(code),
            NSWorkspace.shared.open(url) else {
        replyHandler(nil, "Could not open the stage draft.")
        return
      }
      replyHandler("", nil)
      return
    }
    if action == "contribute" {
      let guide = URL(string: "https://github.com/hechen/pixel-desk/blob/main/CONTRIBUTING.md")!
      NSWorkspace.shared.open(guide)
      replyHandler("", nil)
      return
    }
    if action == "source" {
      Task {
        do { replyHandler(try await sources.sample(body), nil) } catch {
          replyHandler(nil, error.localizedDescription)
        }
      }
      return
    }
    if action == "style" {
      followsSessions = body["name"] == "sessions"
      office = followsSessions || body["name"] == "office"
      pager.pin = snapshot.sessions.first(where: { $0.id == body["pin"] })?.id
      sessionRevision &+= 1
      officeRevision &+= 1
      if automatic {
        let hadAgent = playback.agent != nil
        if hadAgent { last = nil }
        playback.agent = snapshot.label(office: office, hasPlaylist: playback.rotation != nil)
        requestClock = hadAgent && playback.agent == nil && playback.rotation == nil
        refresh()
      }
      replyHandler("", nil)
      return
    }
    if action == "timerChanged" {
      timerRevision &+= 1
      lastPeriod = -1
      refresh()
      replyHandler("", nil)
      return
    }
    guard !busy else {
      replyHandler(nil, "Please try again.")
      return
    }
    let base64 = body["data"] ?? ""
    busy = true
    Task {
      defer {
        busy = false
        refresh()
      }
      do {
        if action == "check" {
          let connection = try await device.reconnect()
          connected = true
          replyHandler(connection, nil)
        } else if action == "night" {
          var next = try NightSchedule.decode(Data(base64.utf8))
          next.until = nil
          if body["now"] == "yes" { next.startNow(at: Date()) }
          let data = try JSONEncoder().encode(next)
          if body["synology"] == "yes" {
            guard let clock = Device.saved(),
              let template = Bundle.main.url(forResource: "synology", withExtension: "py"),
              let gif = Bundle.main.url(forResource: "night-" + next.screen.rawValue, withExtension: "gif")
            else { throw Failure("Connect a clock before exporting the NAS task.") }
            let script = try next.synologyScript(clock: clock, gif: Data(contentsOf: gif),
                                                 template: String(contentsOf: template, encoding: .utf8))
            let panel = NSSavePanel()
            panel.message = "Keep this script private. It includes your clock’s local address and device ID. Copy it to your Synology NAS and follow the instructions inside."
            panel.nameFieldStringValue = "pixel-night.py"
            guard await panel.beginSheetModal(for: window) == .OK, let url = panel.url else {
              replyHandler("", nil)
              return
            }
            try script.write(to: url, options: .atomic)
            UserDefaults.standard.set(clock.mac, forKey: "nightBackupClock")
          }
          UserDefaults.standard.set(data, forKey: "nightSchedule")
          nightSchedule = next
          replyHandler(String(decoding: data, as: UTF8.self), nil)
        } else if action == "load" {
          let panel = NSOpenPanel()
          panel.message = "Choose a Pixel Desk animation pack or effect (.json)."
          panel.allowedContentTypes = [.json]
          if await panel.beginSheetModal(for: window) == .OK, let url = panel.url {
            let file = try FileHandle(forReadingFrom: url)
            defer { try? file.close() }
            guard let bytes = try file.read(upToCount: 65001), bytes.count <= 65000,
              let string = String(data: bytes, encoding: .utf8)
            else { throw Failure("Invalid pixel pack.") }
            replyHandler(string, nil)
          } else {
            replyHandler("", nil)
          }
        } else if action == "connect" {
          guard playback.night == nil else {
            throw Failure("Turn off Do Not Disturb before changing clocks.")
          }
          guard !automatic && playback.rotation == nil && !sending else {
            throw Failure("Stop automatic status and playback before changing devices.")
          }
          let previousDevice = Device.saved()?.mac
          let result = await ClockPicker.present(on: window, device: device)
          if result != nil {
            if previousDevice != Device.saved()?.mac { needsWake = false }
            last = nil
            connected = true
            manual = nil
            output = ""
            outputKey = ""
            report("Connected")
          }
          replyHandler(result ?? "", nil)
        } else if action == "rotation" || action == "live" {
          let next = try Rotation.decode(base64)
          _ = try await device.perform("check", data: "")
          connected = true
          manual = nil
          standalone = action == "live"
          playback.set(next)
          lastPeriod = -1
          requestClock = false
          nextAttempt = 0
          lastSummary = ""
          report(standalone ? "Starting live display…" : "Starting playlist…")
          replyHandler("Playlist scheduled", nil)
        } else if action == "endRotation" {
          standalone = false
          playback.set(nil)
          requestClock = playback.agent == nil
          nextAttempt = 0
          report("Playlist stopped")
          replyHandler("Playlist stopped", nil)
        } else if action == "advance" {
          playback.advance()
          replyHandler("Next scene selected", nil)
        } else if action == "start" {
          _ = try await device.perform("check", data: "")
          try activity.start { [weak controller = self] line in controller?.change(line) }
          connected = true
          automatic = true
          manual = nil
          UserDefaults.standard.set(true, forKey: "auto")
          replyHandler("Watching for new activity", nil)
        } else if action == "stop" {
          let showingAgent = playback.agent != nil
          stopAuto()
          requestClock = showingAgent && playback.rotation == nil
          report("Automatic updates off")
          replyHandler("Automatic updates off", nil)
        } else if action == "replaceLive" || action == "show" || action == "home" {
          let replacing = action == "replaceLive"
          let stopAndSend = action == "show" && body["stopAuto"] == "yes"
          guard automatic == stopAndSend, replacing ? standalone && playback.rotation != nil : playback.rotation == nil else {
            throw Failure("Playback changed. Check the clock status before sending.")
          }
          while sending { try await Task.sleep(nanoseconds: 100_000_000) }
          guard nightSchedule.active(at: Date()) == nil else {
            throw Failure("Do Not Disturb is active. Change the schedule to send now.")
          }
          let result = try await device.perform(replacing ? "show" : action, data: base64)
          if stopAndSend { stopAuto() }
          if replacing {
            standalone = false
            playback.set(nil)
          }
          requestClock = false
          last = nil
          output = action == "home" ? "Clock face" : body["title"] ?? "Artwork"
          outputKey = action == "home" ? "" : body["source"] ?? ""
          manual = action == "home" ? nil : (base64, output, outputKey)
          if needsWake { needsWake = false }
          report(output)
          replyHandler(result, nil)
        } else if ["save", "export"].contains(action), let bytes = Data(base64Encoded: base64),
          bytes.count <= 65000,
          action == "export" ? bytes.first == 123 : bytes.starts(with: Data("GIF89a".utf8))
        {
          let panel = NSSavePanel()
          if action == "export" {
            panel.message = "Save an editable animation. Reopen the JSON file with File → Open Pack."
          }
          panel.nameFieldStringValue =
            (body["name"] ?? "Animation") + (action == "save" ? ".gif" : ".pixel.json")
          panel.allowedContentTypes = action == "save" ? [.gif] : [.json]
          if await panel.beginSheetModal(for: window) == .OK, let url = panel.url {
            try bytes.write(to: url, options: .atomic)
            replyHandler("Saved " + url.lastPathComponent, nil)
          } else {
            replyHandler("", nil)
          }
        } else {
          let result = try await device.perform(action, data: base64)
          replyHandler(result, nil)
        }
      } catch let error as URLError where error.code == .notConnectedToInternet {
        replyHandler(
          nil,
          "Check Wi-Fi and System Settings → Privacy & Security → Local Network → Pixel Desk.")
      } catch { replyHandler(nil, error.localizedDescription) }
    }
  }
}
MainActor.assumeIsolated {
  let app = NSApplication.shared
  app.appearance = DeskAppearance.preferred.appearance
  let studio = Studio()
  app.delegate = studio
  app.setActivationPolicy(UserDefaults.standard.bool(forKey: "menuBarOnly") ? .accessory : .regular)
  app.run()
}
