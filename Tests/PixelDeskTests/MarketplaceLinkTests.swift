import XCTest
@testable import PixelDesk

final class MarketplaceLinkTests: XCTestCase {
  func testOnlyStagePayloadCanReachTheCreator() {
    XCTAssertEqual(MarketplaceLink.stageDraft("test-12_A")?.absoluteString,
                   "https://hechen.github.io/pixel-desk/#stage/test-12_A")
    for value in ["", "https://example.org", "#plugin/abc", "abc?token", "a%2F", "a\n", String(repeating: "a", count: 24001)] {
      XCTAssertNil(MarketplaceLink.stageDraft(value))
    }
  }

  func testAcceptsOnlyCatalogIdentifiers() throws {
    for id in ["github-stats", "office-sprig", "abc", String(repeating: "a", count: 48)] {
      let url = try XCTUnwrap(URL(string: "pixeldesk://install/" + id))
      XCTAssertEqual(MarketplaceLink.pluginID(url), id)
    }
    for input in ["https://install/abc", "pixeldesk://evil@install/abc", "pixeldesk://install:80/abc",
                  "pixeldesk://run/abc", "pixeldesk://install/../abc", "pixeldesk://install/abc?url=https://example.org",
                  "pixeldesk://install/abc#x", "pixeldesk://install/%61bc", "pixeldesk://install/abc/def",
                  "pixeldesk://install/1abc", "pixeldesk://install/ab", "pixeldesk://install/ABC",
                  "pixeldesk://install/" + String(repeating: "a", count: 49)] {
      XCTAssertNil(MarketplaceLink.pluginID(try XCTUnwrap(URL(string: input))), input)
    }
  }
}
