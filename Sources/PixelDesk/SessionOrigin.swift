import Foundation

/// Ephemeral, Mac-only context. Never attach this to the rendering packet.
struct SessionOrigin: Equatable {
  let project: String?
  let thread: UUID?

  private struct Record: Decodable {
    struct Metadata: Decodable { let id: String?; let cwd: String? }
    let type: String?
    let payload: Metadata?
    let cwd: String?
  }

  static func read(_ bytes: Data, provider: String, filename: String) -> SessionOrigin? {
    let decoder = JSONDecoder()
    for line in bytes.split(separator: 10, maxSplits: 64).prefix(64) {
      guard let record = try? decoder.decode(Record.self, from: Data(line)) else { continue }
      if provider == "codex", record.type == "session_meta", let meta = record.payload {
        let thread = meta.id.flatMap(UUID.init(uuidString:)).flatMap { uuid in
          filename.lowercased().hasSuffix("-" + uuid.uuidString.lowercased() + ".jsonl") ? uuid : nil
        }
        return SessionOrigin(project: folder(meta.cwd), thread: thread)
      }
      if provider == "claude", let project = folder(record.cwd) {
        return SessionOrigin(project: project, thread: nil)
      }
    }
    return nil
  }

  private static func folder(_ path: String?) -> String? {
    guard let path, path.hasPrefix("/"), path != NSHomeDirectory() else { return nil }
    let name = (path as NSString).lastPathComponent
    guard !["", ".", "..", "/"].contains(name),
      name.rangeOfCharacter(from: .controlCharacters) == nil else { return nil }
    return String(name.prefix(80))
  }

  var url: URL? {
    guard let thread else { return nil }
    return URL(string: "codex://threads/" + thread.uuidString.lowercased())
  }

  func row(_ session: OfficeSession) -> [String: Any] {
    var row = session.fields
    row["project"] = project
    row["canOpen"] = session.agent == .codex && thread != nil
    return row
  }
}
