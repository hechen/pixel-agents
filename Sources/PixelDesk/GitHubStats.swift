import Foundation

struct GitHubStats: Codable, Equatable, Sendable {
  let stars, forks, prs, issues: Int

  static func repository(_ input: String) throws -> String {
    guard input.wholeMatch(of: try Regex(#"[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_.-]{1,100}"#)) != nil,
          !input.contains(".."), !input.hasSuffix("/.") else {
      throw Failure("Use a GitHub.com repository in owner/name form.")
    }
    return input
  }

  static func endpoint(_ name: String, search: Search? = nil) throws -> URL {
    let repo = try repository(name)
    var url = URLComponents()
    url.scheme = "https"
    url.host = "api.github.com"
    url.path = "/repos/" + repo
    if let search {
      url.path = "/search/issues"
      url.queryItems = [
        URLQueryItem(name: "q", value: "repo:" + repo + " is:open is:" + search.rawValue),
        URLQueryItem(name: "per_page", value: "1")
      ]
    }
    guard let result = url.url else { throw Failure("Invalid GitHub endpoint.") }
    return result
  }

  enum Search: String { case pr, issue }

  // GitHub's general issues count includes pull requests. Query each type explicitly.
  static func decode(project: Data, pulls: Data, issues: Data) throws -> GitHubStats {
    struct Project: Decodable { let stargazers_count, forks_count: Int }
    struct Counts: Decodable { let total_count: Int; let incomplete_results: Bool }
    let decoder = JSONDecoder()
    let metadata = try decoder.decode(Project.self, from: project)
    func count(_ data: Data) throws -> Int {
      let result = try decoder.decode(Counts.self, from: data)
      guard !result.incomplete_results else { throw Failure("GitHub returned an incomplete search. Try again later.") }
      return result.total_count
    }
    return try GitHubStats(stars: metadata.stargazers_count, forks: metadata.forks_count,
                           prs: count(pulls), issues: count(issues)).validated()
  }

  static let query = """
    query($owner:String!, $name:String!) {
      repository(owner:$owner, name:$name) {
        stargazerCount forkCount
        pullRequests(states:[OPEN]) { totalCount }
        issues(states:[OPEN]) { totalCount }
      }
    }
    """
  static func decodeCLI(_ data: Data) throws -> GitHubStats {
    struct Count: Decodable { let totalCount: Int }
    struct Repo: Decodable { let stargazerCount, forkCount: Int; let pullRequests, issues: Count }
    struct Result: Decodable { let repository: Repo }
    struct Response: Decodable { let data: Result }
    let r = try JSONDecoder().decode(Response.self, from: data).data.repository
    return try GitHubStats(stars: r.stargazerCount, forks: r.forkCount,
                           prs: r.pullRequests.totalCount, issues: r.issues.totalCount).validated()
  }
  private func validated() throws -> GitHubStats {
    guard [stars, forks, prs, issues].allSatisfy({ $0 >= 0 }) else {
      throw Failure("GitHub returned an invalid count.")
    }
    return self
  }
}
