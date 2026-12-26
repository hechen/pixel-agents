import Foundation

enum MarketplaceLink {
  static func pluginID(_ url: URL) -> String? {
    let prefix = "pixeldesk://install/"
    let link = url.absoluteString
    guard link.hasPrefix(prefix), link.utf8.count <= prefix.utf8.count + 48 else { return nil }
    let id = String(link.dropFirst(prefix.count))
    guard id.range(of: #"^[a-z][a-z0-9-]{2,47}$"#, options: .regularExpression) != nil else { return nil }
    return id
  }
}
