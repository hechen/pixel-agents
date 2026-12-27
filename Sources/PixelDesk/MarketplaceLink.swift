import Foundation

enum MarketplaceLink {
  // Only a compressed stage draft may be passed to the fixed creator page.
  static func stageDraft(_ code: String) -> URL? {
    guard (1...24000).contains(code.utf8.count),
          code.utf8.allSatisfy({ (65...90).contains($0) || (97...122).contains($0) ||
              (48...57).contains($0) || $0 == 45 || $0 == 95 }) else { return nil }
    return URL(string: "https://hechen.github.io/pixel-desk/#stage/" + code)
  }

  static func pluginID(_ url: URL) -> String? {
    let prefix = "pixeldesk://install/"
    let link = url.absoluteString
    guard link.hasPrefix(prefix), link.utf8.count <= prefix.utf8.count + 48 else { return nil }
    let id = String(link.dropFirst(prefix.count))
    guard id.range(of: #"^[a-z][a-z0-9-]{2,47}$"#, options: .regularExpression) != nil else { return nil }
    return id
  }
}
