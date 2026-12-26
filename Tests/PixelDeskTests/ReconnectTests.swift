import XCTest
@testable import PixelDesk

final class ReconnectTests: XCTestCase {
  private let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  private var url: URL { folder.appendingPathComponent("clock.json") }
  private let old = Device.Config(ip: "192.168.1.10", mac: "11223344abcd")
  private let moved = Device.Config(ip: "192.168.1.12", mac: "11223344abcd")
  private let other = Device.Config(ip: "192.168.1.11", mac: "aabbccddabcd")

  override func tearDown() {
    try? FileManager.default.removeItem(at: folder)
    super.tearDown()
  }

  private func stream(_ clocks: [Device.Config]) -> AsyncThrowingStream<Device.Config, Error> {
    AsyncThrowingStream { continuation in
      for clock in clocks { continuation.yield(clock) }
      continuation.finish()
    }
  }

  func testFreshOrInvalidPairingDoesNotDiscoverOrContactAnyClock() async throws {
    for config in [nil, Device.Config(ip: old.ip, mac: "abcd"),
                   Device.Config(ip: "example.com", mac: old.mac)] {
      if let config { try Device.save(config, at: url) }
      do {
        _ = try await ClockDiscovery.reconnect(at: url, announcements: {
          XCTFail("No automatic pairing"); return self.stream([])
        }) { _ in XCTFail("No requests"); return "" }
        XCTFail("User must pair first")
      } catch is Failure {}
    }
  }

  func testSavedAddressSkipsDiscovery() async throws {
    try Device.save(old, at: url)
    let status = try await ClockDiscovery.reconnect(at: url, announcements: {
      XCTFail("No discovery needed"); return self.stream([])
    }) { candidate in
      XCTAssertEqual(candidate, self.old)
      return "connected"
    }
    XCTAssertEqual(status, "connected")
    XCTAssertEqual(Device.saved(at: url), old)
  }

  func testChangedAddressIgnoresSameSuffixAndVerifiesBeforeSaving() async throws {
    try Device.save(old, at: url)
    var requests = [Device.Config]()
    let status = try await ClockDiscovery.reconnect(at: url, announcements: {
      self.stream([self.other, self.moved])
    }) { candidate in
      requests.append(candidate)
      XCTAssertEqual(Device.saved(at: self.url), self.old)
      if candidate == self.old { throw Failure("Different device") }
      return "connected"
    }
    XCTAssertEqual(status, "connected")
    XCTAssertEqual(requests, [old, moved])
    XCTAssertEqual(Device.saved(at: url), moved)
    let attributes = try FileManager.default.attributesOfItem(atPath: url.path)
    XCTAssertEqual(attributes[.posixPermissions] as? Int, 0o600)
  }

  func testUnverifiedOrMissingAnnouncementsKeepLastPairing() async throws {
    try Device.save(old, at: url)
    for packets in [[], [other], [moved, moved, moved]] {
      var requests = [Device.Config]()
      do {
        _ = try await ClockDiscovery.reconnect(at: url, announcements: { self.stream(packets) }) { candidate in
          requests.append(candidate)
          throw URLError(.timedOut)
        }
        XCTFail("Should remain offline")
      } catch is Failure {}
      XCTAssertEqual(requests, packets.contains(moved) ? [old, moved] : [old])
      XCTAssertEqual(Device.saved(at: url), old)
    }
  }

  func testReconnectionNeverOverwritesANewerPairing() async throws {
    try Device.save(old, at: url)
    do {
      _ = try await ClockDiscovery.reconnect(at: url, announcements: { self.stream([self.moved]) }) { candidate in
        if candidate == self.old { throw URLError(.timedOut) }
        try Device.save(self.other, at: self.url)
        return "connected"
      }
      XCTFail("Pairing changed while verifying")
    } catch is Failure {}
    XCTAssertEqual(Device.saved(at: url), other)
  }
}
