import XCTest
@testable import PixelDesk

final class GitHubStatsTests: XCTestCase {
  func testPaths() throws {
    let repo = "org/My.Project_2"
    XCTAssertEqual(try GitHubStats.endpoint(repo).absoluteString, "https://api.github.com/repos/org/My.Project_2")
    for value in ["wrong", "a/b/c", "a/..", "a/.","a/b?x","a/b#x","a/b&private","a/b\n","a/%2F"] {
      XCTAssertThrowsError(try GitHubStats.endpoint(value))
    }
    for filter in [GitHubStats.Search.pr, .issue] {
      let url = try GitHubStats.endpoint(repo, search: filter)
      let parts = URLComponents(url: url, resolvingAgainstBaseURL: false)
      XCTAssertEqual(parts?.queryItems?.first?.value, "repo:"+repo+" is:open is:"+filter.rawValue)
    }
    XCTAssertEqual(SourcePolicy.interval(#"{"kind":"plugin","plugin":"stats"}"#),60)
  }
  func testCountsAreSeparate() throws {
    let repo = Data(#"{"stargazers_count":151,"forks_count":0,"open_issues_count":12}"#.utf8)
    let prs = Data(#"{"total_count":5,"incomplete_results":false}"#.utf8)
    let issues = Data(#"{"total_count":7,"incomplete_results":false}"#.utf8)
    let expected = GitHubStats(stars:151,forks:0,prs:5,issues:7)
    XCTAssertEqual(try GitHubStats.decode(project:repo,pulls:prs,issues:issues),expected)
    let incomplete = Data(#"{"total_count":5,"incomplete_results":true}"#.utf8)
    XCTAssertThrowsError(try GitHubStats.decode(project:repo,pulls:incomplete,issues:issues))
    let graph = Data(#"{"data":{"repository":{"stargazerCount":151,"forkCount":0,"pullRequests":{"totalCount":5},"issues":{"totalCount":7}}}}"#.utf8)
    XCTAssertEqual(try GitHubStats.decodeCLI(graph),expected)
    XCTAssertThrowsError(try GitHubStats.decodeCLI(Data(#"{"data":{"repository":null}}"#.utf8)))
  }
  @MainActor func testLivePublicStats() async throws {
    guard ProcessInfo.processInfo.environment["PIXEL_CHECK_STATS"]=="yes" else {throw XCTSkip("Opt-in public stats check")}
    let client=PluginSources()
    let repo="actions/checkout"
    let raw=try await client.sample(["source":"stats","repo":repo])
    let result=try JSONDecoder().decode(GitHubStats.self,from:Data(raw.utf8))
    XCTAssertGreaterThan(result.stars,0)
    let graph = try await PluginSources.signedInStats(repo)
    XCTAssertGreaterThan(graph.forks,0)
    print("Public counts",result,"GitHub CLI counts",graph)
  }
}
