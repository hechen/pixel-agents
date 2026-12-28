import XCTest
@testable import PixelDesk

final class SynologyTests: XCTestCase {
  func testExportsOnlyDailyScheduleAndDevice() throws {
    let clock = Device.Config(ip: "192.168.1.44", mac: "aabbccddeeff")
    let gif = Data("test".utf8)
    var schedule = NightSchedule()
    let template = "__PIXEL_DESK_EXPORT__"
    XCTAssertThrowsError(try schedule.synologyScript(clock: clock, gif: gif, template: template))
    schedule.enabled = true
    schedule.until = Date()
    let data = try schedule.synologyScript(clock: clock, gif: gif, template: template)
    let payload = try XCTUnwrap(Data(base64Encoded: data))
    let fields = try XCTUnwrap(JSONSerialization.jsonObject(with: payload) as? [String: Any])
    XCTAssertEqual(Set(fields.keys), ["ip", "mac", "gif", "start", "end"])
    XCTAssertEqual(fields["start"] as? Int, 1320)
    XCTAssertEqual(fields["end"] as? Int, 540)
    XCTAssertEqual(fields["gif"] as? String, gif.base64EncodedString())
    let unsafe = Device.Config(ip: "127.0.0.1", mac: clock.mac)
    XCTAssertThrowsError(try schedule.synologyScript(clock: unsafe, gif: gif, template: template))
  }
}
