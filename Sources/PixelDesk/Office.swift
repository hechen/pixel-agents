import Foundation

// Clock rendering uses opaque IDs, seat numbers and allowlisted categories only.
struct OfficeSession: Decodable, Equatable {
  enum Provider: String, Decodable { case codex, claude }
  let id: String
  let slot: Int
  let agent: Provider
  let state: AgentSnapshot.Pose
  let activity: String

  var valid: Bool {
    id.utf8.count == 24 && id.utf8.allSatisfy { (48...57).contains($0) || (97...102).contains($0) }
      && (1...9999).contains(slot)
  }
  var category: String {
    if state != .work { return state.rawValue }
    return ["editing","reading","search","planning","testing","building","git","terminal",
            "tools","thinking","writing","waiting"].contains(activity) ? activity : "working"
  }
  var label: String { "\(agent.rawValue) \(slot) · \(category)" }
  var fields: [String: Any] {
    ["id": id, "slot": slot, "agent": agent.rawValue, "state": state.rawValue, "activity": category]
  }
}

struct AgentSnapshot: Equatable {
  enum Pose: String, Decodable {
    case idle, work, done, error
  }
  let classic: String
  let codex, claude: Pose
  let sessions: [OfficeSession]
  var live: [OfficeSession] { sessions.filter { $0.state != .idle } }
  private struct Packet: Decodable {
    let v: Int
    let classic: String
    let codex, claude: Pose
    let sessions: [OfficeSession]
  }
  static let resting = AgentSnapshot("clock|idle|idle")!

  init?(_ line: String) {
    guard line.utf8.count <= 32768 else { return nil }
    if line.hasPrefix("{") {
      guard let data = try? JSONDecoder().decode(Packet.self, from: Data(line.utf8)),
        data.v == 1, data.sessions.count <= 128, data.sessions.allSatisfy({ $0.valid }),
        Set(data.sessions.map(\.id)).count == data.sessions.count
      else { return nil }
      classic = data.classic
      codex = data.codex
      claude = data.claude
      sessions = data.sessions
    } else {
      let fields = line.components(separatedBy: "|")
      guard fields.count == 3, let left = Pose(rawValue: fields[1]),
        let right = Pose(rawValue: fields[2]) else { return nil }
      classic = fields[0]
      codex = left
      claude = right
      sessions = []
    }
    guard ["clock", "team work", "codex work", "codex done", "codex error", "claude work",
           "claude done", "claude error"].contains(classic) else { return nil }
  }

  func label(office: Bool, hasPlaylist: Bool) -> String? {
    if !office { return classic == "clock" ? nil : classic }
    if codex == .idle && claude == .idle && hasPlaylist { return nil }
    return "Codex " + codex.rawValue + " · Claude " + claude.rawValue
  }
}

// Use the native playback timer so the roster keeps cycling with the window closed.
struct SessionPager {
  var pin: String?
  private(set) var current: String?
  private var deadline: TimeInterval = 0
  private var previous: [OfficeSession] = []
  mutating func select(_ sessions: [OfficeSession], at time: TimeInterval) -> OfficeSession? {
    if !sessions.contains(where: { $0.id == pin }) { pin = nil }
    let rows = sessions.filter { $0.state != .idle }
    defer { previous = rows }
    guard !rows.isEmpty else { current = nil; return nil }
    let active = rows.firstIndex { $0.id == current }
    let next: OfficeSession
    if let pinned = rows.first(where: { $0.id == pin }) {
      next = pinned
    } else {
      let alerts = rows.filter { item in
        item.state != .work && !previous.contains { $0.id == item.id && $0.state == item.state }
      }
      if let alert = alerts.first(where: { $0.state == .error }) ?? alerts.first {
        next = alert
      } else if let active {
        if time < deadline { return rows[active] }
        next = rows[(active + 1) % rows.count]
      } else {
        let oldIndex = previous.firstIndex { $0.id == current } ?? 0
        next = rows[oldIndex % rows.count]
      }
    }
    current = next.id
    deadline = time + (next.state == .work ? 5 : 3)
    return next
  }
}
