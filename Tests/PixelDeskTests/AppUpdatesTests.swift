import XCTest

@testable import PixelDesk

final class AppUpdatesTests: XCTestCase {
  @MainActor func testLocalBuildCannotStartReleaseUpdater() async {
    XCTAssertNil(AppUpdates(bundle: .main))
  }

  @MainActor func testReleaseIdentifierAloneDoesNotEnableUpdates() async throws {
    let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".app")
    let contents = url.appendingPathComponent("Contents")
    try FileManager.default.createDirectory(at: contents, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: url) }
    let info = ["CFBundleIdentifier": "app.hechen.pixeldesk"]
    let data = try PropertyListSerialization.data(fromPropertyList: info, format: .xml, options: 0)
    try data.write(to: contents.appendingPathComponent("Info.plist"))
    let bundle = try XCTUnwrap(Bundle(url: url))
    XCTAssertEqual(bundle.bundleIdentifier, info["CFBundleIdentifier"])
    XCTAssertNil(AppUpdates(bundle: bundle))
  }
}
