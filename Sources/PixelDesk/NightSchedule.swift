import Foundation

// The daily interval uses local wall time. A one-off start has an absolute
// expiry so it cannot run again after a restart or a daylight-saving change.
struct NightSchedule: Codable, Equatable {
  enum Screen: String, Codable { case drift, black }
  var enabled = false
  var start = 22 * 60
  var end = 9 * 60
  var screen: Screen = .drift
  var until: Date?

  static func decode(_ data: Data) throws -> Self {
    let value = try JSONDecoder().decode(Self.self, from: data)
    guard (0..<1440).contains(value.start), (0..<1440).contains(value.end),
          value.start != value.end else { throw Failure("Choose different start and end times.") }
    return value
  }

  func active(at date: Date, calendar: Calendar = .current) -> Screen? {
    if let until, date < until { return screen }
    let minute = calendar.component(.hour, from: date) * 60 + calendar.component(.minute, from: date)
    return enabled && Rotation.QuietHours(start: start, end: end).contains(minute) ? screen : nil
  }

  mutating func startNow(at date: Date, calendar: Calendar = .current) {
    until = calendar.nextDate(after: date, matching: DateComponents(hour: end / 60, minute: end % 60, second: 0),
                              matchingPolicy: .nextTime)
  }
}
