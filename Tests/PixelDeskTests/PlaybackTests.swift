import XCTest

@testable import PixelDesk

final class PlaybackTests: XCTestCase {
  private let sample = Rotation(
    items: [.init(name: "A", gif: "a"), .init(name: "B", gif: "b"), .init(name: "Time", gif: nil)],
    interval: 15, quiet: .init(start: 1320, end: 420))
  func testPreemptionAndResume() {
    var p = Playback()
    XCTAssertEqual(p.target(at: 0, minute: 720), .clock)
    p.set(sample)
    let first = p.target(at: 0, minute: 720)
    XCTAssertEqual(first, .item(0, sample.items[0]))
    p.agent = "codex work"
    XCTAssertEqual(p.target(at: 14, minute: 720), .agent("codex work"))
    XCTAssertEqual(p.target(at: 200, minute: 720), .agent("codex work"))
    p.agent = nil
    XCTAssertEqual(p.target(at: 225, minute: 720), first)
    XCTAssertEqual(p.target(at: 239, minute: 720), first)
    XCTAssertEqual(p.target(at: 240, minute: 720), .item(1, sample.items[1]))
    XCTAssertEqual(p.target(at: 255, minute: 720), .clock)
    XCTAssertEqual(p.target(at: 270, minute: 720), first)
  }
  func testQuietWinsAndStopsAtBoundary() {
    var p = Playback()
    p.set(sample)
    p.agent = "claude work"
    for minute in [1320, 1439, 0, 419] { XCTAssertEqual(p.target(at: 1, minute: minute), .clock) }
    for minute in [420, 1319] {
      XCTAssertEqual(p.target(at: 2, minute: minute), .agent("claude work"))
    }
    p.set(nil)
    XCTAssertEqual(p.target(at: 3, minute: 0), .agent("claude work"))
    let day = Rotation.QuietHours(start: 60, end: 90)
    XCTAssertTrue(day.contains(60))
    XCTAssertFalse(day.contains(90))
  }
  func testSkipAndDelayedTimer() {
    var p = Playback()
    p.set(sample)
    p.advance()
    XCTAssertEqual(p.target(at: 0, minute: 720), .item(1, sample.items[1]))
    XCTAssertEqual(p.target(at: 15000, minute: 720), .clock)
    p.set(nil)
    p.advance()
    XCTAssertEqual(p.target(at: 16000, minute: 720), .clock)
  }
  func testRejectedPrograms() {
    let base = #"{"items":[{"name":"Time"}],"interval":15}"#
    XCTAssertNoThrow(try Rotation.decode(base))
    for str in [
      base.replacingOccurrences(of: "15", with: "1"), #"{"items":[],"interval":15}"#,
      #"{"items":[{"name":"A","gif":"broken"}],"interval":30}"#,
      #"{"items":[{"name":"A"}],"quiet":{"start":0,"end":0},"interval":30}"#,
    ] {
      XCTAssertThrowsError(try Rotation.decode(str))
    }
  }
}

extension PlaybackTests {
  func testOfficeInterruptsRotationAndRespectsQuietHours() throws {
    let both = try XCTUnwrap(AgentSnapshot("claude work|done|work"))
    XCTAssertEqual(both.label(office: false, hasPlaylist: true), "claude work")
    XCTAssertNil(AgentSnapshot("codex work|private|idle"))
    XCTAssertNil(AgentSnapshot("clock|idle|idle|extra"))
    var p = Playback()
    p.set(sample)
    let original = p.target(at: 0, minute: 720)
    p.agent = both.label(office: true, hasPlaylist: true)
    XCTAssertEqual(p.target(at: 20, minute: 720), .agent("Codex done · Claude work"))
    XCTAssertEqual(p.target(at: 25, minute: 1400), .clock)
    p.agent = AgentSnapshot.resting.label(office: true, hasPlaylist: true)
    XCTAssertEqual(p.target(at: 40, minute: 720), original)
    XCTAssertEqual(AgentSnapshot.resting.label(office: true, hasPlaylist: false), "Codex idle · Claude idle")
  }
}

extension PlaybackTests {
  func testSessionsRotatePinAndPrioritizeCompletion() throws {
    func make(_ n: Int, _ state: String = "work", _ activity: String = "reading") throws -> OfficeSession {
      let id = String(repeating: String(n), count: 24)
      let line = """
        {"v":1,"classic":"codex work","codex":"work","claude":"idle","sessions":[{"id":"\(id)","slot":\(n),"agent":"codex","state":"\(state)","activity":"\(activity)"}]}
        """
      guard let item = AgentSnapshot(line)?.sessions.first else { throw Rotation.Invalid.payload }
      return item
    }
    let a = try make(1), b = try make(2), c = try make(3)
    XCTAssertEqual(try make(4, "work", "private").category, "working")
    XCTAssertThrowsError(try make(9,"invalid"))
    var pager = SessionPager()
    XCTAssertEqual(pager.select([a,b,c], at: 0), a)
    XCTAssertEqual(pager.select([a,b,c], at: 4), a)
    XCTAssertEqual(pager.select([a,b,c], at: 5), b)
    let done = try make(3, "done")
    XCTAssertEqual(pager.select([a,b,done], at: 6), done)
    pager.pin = a.id
    XCTAssertEqual(pager.select([a,b,done], at: 7), a)
    XCTAssertEqual(pager.select([a,b], at: 15), a)
    let resting = try make(1, "idle")
    XCTAssertEqual(pager.select([resting,b], at: 15.1), b)
    XCTAssertEqual(pager.pin,a.id)
    XCTAssertEqual(pager.select([a,b], at: 15.5), a)
    XCTAssertEqual(pager.select([b], at: 16), b)
    XCTAssertNil(pager.pin)
    XCTAssertNil(pager.select([], at: 17))
  }
}

extension PlaybackTests {
  func testNightScheduleAcrossMidnightAndRestart() throws {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = try XCTUnwrap(TimeZone(identifier: "America/Los_Angeles"))
    func date(_ day: Int, _ hour: Int, _ minute: Int = 0) throws -> Date {
      try XCTUnwrap(calendar.date(from: DateComponents(year: 2026, month: 12, day: day, hour: hour, minute: minute)))
    }
    var plan = NightSchedule()
    XCTAssertNil(plan.active(at: try date(1, 22), calendar: calendar))
    plan.enabled = true
    XCTAssertNil(plan.active(at: try date(1, 21, 59), calendar: calendar))
    for when in try [date(1, 22), date(2, 0), date(2, 8, 59)] {
      XCTAssertEqual(plan.active(at: when, calendar: calendar), .drift)
    }
    XCTAssertNil(plan.active(at: try date(2, 9), calendar: calendar))
    plan.enabled = false
    plan.screen = .black
    plan.startNow(at: try date(2, 15), calendar: calendar)
    let saved = try NightSchedule.decode(JSONEncoder().encode(plan))
    XCTAssertEqual(saved.active(at: try date(3, 8, 59), calendar: calendar), .black)
    XCTAssertNil(saved.active(at: try date(3, 9), calendar: calendar))
    XCTAssertNil(saved.active(at: try date(4, 0), calendar: calendar))
    for bad in [-1, 540, 1440] {
      plan.start = bad
      XCTAssertThrowsError(try NightSchedule.decode(JSONEncoder().encode(plan)))
    }
  }

  func testNightOverridesEverySourceAndResumesWithoutSkipping() {
    var p = Playback()
    p.night = .drift
    XCTAssertEqual(p.target(at: 0, minute: 1), .rest(.drift))
    p.set(sample)
    p.agent = "codex work"
    XCTAssertEqual(p.target(at: 1, minute: 1), .rest(.drift))
    p.night = .black
    XCTAssertEqual(p.target(at: 2, minute: 600), .rest(.black))
    p.night = nil
    XCTAssertEqual(p.target(at: 3, minute: 1), .clock)
    XCTAssertEqual(p.target(at: 4, minute: 540), .agent("codex work"))
    p.agent = nil
    let first = p.target(at: 5, minute: 540)
    p.night = .drift
    XCTAssertEqual(p.target(at: 10, minute: 600), .rest(.drift))
    p.night = nil
    XCTAssertEqual(p.target(at: 999, minute: 600), first)
    XCTAssertEqual(p.target(at: 1014, minute: 600), .item(1, sample.items[1]))
  }
}
