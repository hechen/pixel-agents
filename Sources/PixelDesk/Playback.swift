import Foundation

struct Rotation: Decodable {
  struct Item: Decodable, Equatable {
    let name: String
    let gif: String?
    var live: String? = nil  // Both nil selects the stock clock.
  }
  struct QuietHours: Decodable {
    let start, end: Int
    func contains(_ minutes: Int) -> Bool {
      start < end ? (start..<end).contains(minutes) : minutes >= start || minutes < end
    }
  }
  let items: [Item]
  let interval: Int
  let quiet: QuietHours?
  enum Invalid: LocalizedError {
    case payload
    var errorDescription: String? { "Check the playlist, GIF size, and quiet hours." }
  }
  static func decode(_ text: String) throws -> Self {
    guard text.utf8.count < 1_100_000,
      let plan = try? JSONDecoder().decode(Self.self, from: Data(text.utf8)),
      (1...16).contains(plan.items.count), [15, 30, 60, 120, 300, 600].contains(plan.interval)
    else { throw Invalid.payload }
    if let q = plan.quiet {
      guard (0..<1440).contains(q.start), (0..<1440).contains(q.end), q.start != q.end else {
        throw Invalid.payload
      }
    }
    for item in plan.items {
      guard (1...48).contains(item.name.count) else { throw Invalid.payload }
      if let live = item.live {
        guard item.gif == nil, (1...1024).contains(live.utf8.count) else { throw Invalid.payload }
      }
      if let gif = item.gif {
        guard gif.utf8.count < 59970, let bytes = Data(base64Encoded: gif),
          bytes.starts(with: Array("GIF89a".utf8) + [52, 0, 16, 0]), bytes.last == 59
        else { throw Invalid.payload }
      }
    }
    return plan
  }
}

// All display decisions use one clock. An interruption pauses the index and
// gives the same item a fresh interval when activity or quiet hours end.
struct Playback {
  enum Target: Equatable {
    case rest(NightSchedule.Screen)
    case clock
    case agent(String)
    case item(Int, Rotation.Item)
  }
  private(set) var rotation: Rotation?
  private(set) var index = 0
  private var deadline: TimeInterval?
  var night: NightSchedule.Screen?
  var agent: String?
  private(set) var quiet = false
  mutating func set(_ next: Rotation?) {
    rotation = next
    index = 0
    deadline = nil
    quiet = false
  }
  mutating func advance() {
    guard let rotation else { return }
    index = (index + 1) % rotation.items.count
    deadline = nil
  }
  mutating func target(at seconds: TimeInterval, minute: Int) -> Target {
    if let night {
      quiet = true
      deadline = nil
      return .rest(night)
    }
    quiet = rotation?.quiet?.contains(minute) ?? false
    if quiet || agent != nil || rotation == nil {
      deadline = nil
      if !quiet, let agent { return .agent(agent) }
      return .clock
    }
    guard let rotation else { return .clock }
    if let due = deadline, seconds >= due { advance() }
    if deadline == nil { deadline = seconds + Double(rotation.interval) }
    let entry = rotation.items[index]
    return entry.gif == nil && entry.live == nil ? .clock : .item(index, entry)
  }
}
