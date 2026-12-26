import XCTest
@testable import PixelDesk

final class SourceTests: XCTestCase {
  func testURLPolicy() throws {
    XCTAssertEqual(try SourcePolicy.feed("43791").absoluteString,"http://127.0.0.1:43791/pixel-desk/v1")
    for port in ["80","65536","-1","1234/path","127.0.0.1:43791"]{XCTAssertThrowsError(try SourcePolicy.feed(port))}
    XCTAssertEqual(try SourcePolicy.github("octo-org/example","release/2","build.yml"),"/repos/octo-org/example/actions/workflows/build.yml/runs?per_page=1&branch=release/2")
    for repo in ["org/name?q","owner/..","https://github.com/owner/name","o/n/x"]{XCTAssertThrowsError(try SourcePolicy.github(repo,"",""))}
    XCTAssertThrowsError(try SourcePolicy.github("o/n","x&secret",""))
    XCTAssertThrowsError(try SourcePolicy.github("o/n","","../file.yml"))
  }
  func testCPUAndInterval() {
    XCTAssertNil(MachineSample.cpu([0,0,0,0],[0,0,0,0]))
    XCTAssertEqual(MachineSample.cpu([0,0,0,0],[10,10,80,0]),20)
    XCTAssertEqual(SourcePolicy.interval(#"{"kind":"plugin","plugin":"focus"}"#),15)
    XCTAssertEqual(SourcePolicy.interval(#"{"kind":"plugin","plugin":"system"}"#),10)
    XCTAssertEqual(SourcePolicy.interval(#"{"kind":"weather"}"#),60)
  }
  @MainActor func testActualSystem() async throws {
    let data=try await PluginSources().sample(["source":"system"])
    let values=try JSONDecoder().decode([String:Int].self,from:Data(data.utf8))
    for key in ["cpu","ram","disk"]{XCTAssertTrue((0...100).contains(values[key] ?? -1))}
  }
  @MainActor func testOptionalSources()async throws{
    guard ProcessInfo.processInfo.environment["PIXEL_CHECK_SOURCES"]=="yes" || FileManager.default.fileExists(atPath:FileManager.default.currentDirectoryPath+"/.build/check-sources") else {throw XCTSkip("Opt-in local starter and public repo check")}
    let client=PluginSources()
    let response=try await client.sample(["source":"feed","port":"43791"])
    XCTAssertTrue(response.contains("version"))
    let actions=try await client.sample(["source":"actions","repo":"actions/checkout"])
    XCTAssertTrue(actions.contains("number"))
  }
}
