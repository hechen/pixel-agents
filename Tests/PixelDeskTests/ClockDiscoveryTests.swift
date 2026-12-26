import XCTest
@testable import PixelDesk

final class ClockDiscoveryTests: XCTestCase {
  private let packet = "Ulanzi TC002 abcd:11223344abcd:example:true"
  private let host = "192.168.1.42"

  func testExtractsFullIdentityFromAnnouncementSender() {
    let found = ClockDiscovery.parse(Data(packet.utf8), from: host)
    XCTAssertEqual(found, Device.Config(ip: host, mac: "11223344abcd"))
    XCTAssertEqual(found?.suffix, "ABCD")
    let other = "Ulanzi TC002 ABCD:00001111ABCD:example:false"
    XCTAssertNotEqual(found, ClockDiscovery.parse(Data(other.utf8), from: host))
  }

  func testIgnoreUnexpectedPackets() {
    for value in ["", "not a clock", "Ulanzi TC002 1234:11223344abcd:other",
                  "Ulanzi TC002 abcd:xyz:other", "Ulanzi TC002 ABCD:11223344abcd",
                  "Ulanzi TC001 abcd:11223344abcd:other", packet + String(repeating: "x", count: 513)] {
      XCTAssertNil(ClockDiscovery.parse(Data(value.utf8), from: host))
    }
    XCTAssertNil(ClockDiscovery.parse(Data([255, 0, 128]), from: host))
  }

  func testOnlyPrivateIPv4() {
    for ip in ["127.0.0.1","192.169.1.1","169.254.1.2","172.15.255.255","172.32.0.1",
               "10.0.0.1:80","10.0.0.1/","10.0.0.1\n","10.0.0.1@evil.example","10.1.3.999","::1"] {
      XCTAssertFalse(Device.Config.isLocal(ip))
      XCTAssertNil(ClockDiscovery.parse(Data(packet.utf8), from: ip))
    }
    for ip in ["10.1.3.1", "172.16.0.1", "172.31.255.1", host] {
      XCTAssertTrue(Device.Config.isLocal(ip))
    }
  }

  func testManualEntry() {
    XCTAssertEqual(Device.Config.manual(ip: "  " + host, suffix: " AbCd\n"),
                   Device.Config(ip: host, mac: "abcd"))
    for suffix in ["", "123", "12345", "X789", "２０２４", "11:22"] {
      XCTAssertNil(Device.Config.manual(ip: host, suffix: suffix))
    }
  }
}
