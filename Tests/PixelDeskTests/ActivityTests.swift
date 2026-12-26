import XCTest
@testable import PixelDesk

final class ActivityTests: XCTestCase {
  func testClaudeFirstRunAfterMonitoringStarts() throws {
    let fm = FileManager.default
    let home = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    defer { try? fm.removeItem(at: home) }
    try fm.createDirectory(at: home.appendingPathComponent(".codex/sessions"), withIntermediateDirectories: true)
    let source = try String(contentsOfFile: "dist/Activity.js", encoding: .utf8)
    let detected = expectation(description: "New Claude project outside original event stream")
    let watcher = try SessionObserver(home: home, salt: "fixture", source: source) { line, _ in
      guard let packet = AgentSnapshot(line), !packet.sessions.isEmpty else { return }
      XCTAssertEqual(packet.sessions.count, 1)
      XCTAssertEqual(packet.sessions.first?.agent, .claude)
      detected.fulfill()
    }
    try watcher.start()
    defer { watcher.stop() }
    Thread.sleep(forTimeInterval: 0.1)
    let dir = home.appendingPathComponent(".claude/projects/agent-project")
    try fm.createDirectory(at: dir, withIntermediateDirectories: true)
    let iso = ISO8601DateFormatter()
    iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    let event = #"{"type":"user","timestamp":"\#(iso.string(from: Date()))"}"#
    for file in ["main.jsonl", "agent-nested.jsonl"] {
      try Data((event + "\n").utf8).write(to: dir.appendingPathComponent(file))
    }
    wait(for: [detected], timeout: 10)
  }

  func testLocalSessions() throws {
    let fm = FileManager.default
    let home = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    defer { try? fm.removeItem(at: home) }
    let codex = home.appendingPathComponent(".codex/sessions/private-name.jsonl")
    let claude = home.appendingPathComponent(".claude/projects/example/private-name.jsonl")
    for file in [codex, claude] {
      try fm.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
    }
    let source = try String(contentsOfFile: "dist/Activity.js", encoding: .utf8)
    let work = expectation(description: "Two sessions")
    let done = expectation(description: "Codex completed")
    let watcher = try SessionObserver(home: home, salt: "fixture", source: source) { line, _ in
      XCTAssertFalse(line.contains("private-name"))
      XCTAssertFalse(line.contains("swift test"))
      guard let packet = AgentSnapshot(line), packet.sessions.count == 2 else { return }
      if packet.codex == .done && packet.claude == .work { done.fulfill() }
      if packet.classic == "team work" {
        XCTAssertEqual(Set(packet.sessions.map(\.category)), ["testing", "editing"])
        work.fulfill()
      }
    }
    try watcher.start()
    defer { watcher.stop() }
    let iso = ISO8601DateFormatter()
    iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    Thread.sleep(forTimeInterval: 0.1)
    let now = iso.string(from: Date())
    let old = #"{"type":"event_msg","timestamp":"2020-01-01T00:00:00Z","payload":{"type":"task_started"}}"#
    for name in ["stale", "agent-nested"] {
      let url = claude.deletingLastPathComponent().appendingPathComponent(name + ".jsonl")
      let event = #"{"type":"user","timestamp":"\#(now)"}"#
      try Data(((name == "stale" ? old.replacingOccurrences(of: "event_msg", with: "user") : event) + "\n").utf8).write(to: url)
    }
    let test = #"{"type":"response_item","timestamp":"\#(now)","payload":{"type":"function_call","name":"exec_command","arguments":"{\"cmd\":\"swift test\"}"}}"#
    let edit = #"{"type":"assistant","timestamp":"\#(now)","message":{"content":[{"type":"tool_use","name":"Edit"}]}}"#
    try Data((test + "\n").utf8).write(to: codex)
    try Data((edit + "\n").utf8).write(to: claude)
    wait(for: [work], timeout: 12)
    let finish = #"{"type":"event_msg","timestamp":"\#(iso.string(from: Date()))","payload":{"type":"task_complete"}}"#
    let file = try FileHandle(forWritingTo: codex)
    try file.seekToEnd()
    try file.write(contentsOf: Data((finish + "\n").utf8))
    try file.close()
    wait(for: [done], timeout: 12)
  }
}
