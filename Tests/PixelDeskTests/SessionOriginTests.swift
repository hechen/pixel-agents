import XCTest
@testable import PixelDesk

final class SessionOriginTests: XCTestCase {
  let thread = "12345678-1234-1234-1234-123456789abc"

  func testMacRowIsSeparateFromClockPacket() throws {
    let line = #"{"type":"session_meta","payload":{"id":"\#(thread)","cwd":"/Users/example/private/PixelDesk","instructions":"hidden"}}"#
    let source = try XCTUnwrap(SessionOrigin.read(
      Data(line.utf8), provider: "codex", filename: "rollout-date-" + thread + ".jsonl"))
    XCTAssertEqual(source.url?.absoluteString, "codex://threads/" + thread)
    let session = OfficeSession(id: String(repeating: "a", count: 24), slot: 4,
                                agent: .codex, state: .work, activity: "thinking")
    XCTAssertEqual(source.row(session)["project"] as? String, "PixelDesk")
    XCTAssertEqual(source.row(session)["canOpen"] as? Bool, true)
    let row = String(decoding: try JSONSerialization.data(withJSONObject: source.row(session)), as: UTF8.self)
    for hidden in [thread, "private", "example", "hidden", "codex://"] {
      XCTAssertFalse(row.contains(hidden))
    }
    XCTAssertNil(session.fields["project"])
    XCTAssertFalse(session.label.contains("PixelDesk"))
    let other = SessionOrigin.read(Data(line.utf8), provider: "codex", filename: "unrelated.jsonl")
    XCTAssertNil(other?.url)
    XCTAssertEqual(other?.project, "PixelDesk")
  }

  func testClaudeHasNoCodexTargetAndDoesNotReadMessages() throws {
    let input = """
    {"type":"file-history-snapshot"}
    {"type":"user","message":{"cwd":"/private/fake"}}
    {"type":"assistant","cwd":"/private/Cloud Notes","sessionId":"\(thread)"}
    """
    let source = try XCTUnwrap(SessionOrigin.read(Data(input.utf8), provider: "claude", filename: "a.jsonl"))
    XCTAssertEqual(source.project, "Cloud Notes")
    XCTAssertNil(source.url)
    XCTAssertNil(SessionOrigin.read(Data(input.utf8), provider: "codex", filename: "test.jsonl"))
  }

  func testInvalidMetadata() {
    for path in ["relative", "/", "/tmp/..", "/tmp/a\\nb"] {
      let line = #"{"type":"session_meta","payload":{"cwd":"\#(path)","id":"https://invalid.example"}}"#
      let source = SessionOrigin.read(Data(line.utf8), provider: "codex", filename: "file.jsonl")
      XCTAssertNil(source?.url)
      XCTAssertNil(source?.project)
    }
  }
}
