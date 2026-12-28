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

// Only embed the pairing, repeating interval and bundled artwork. Keep the
// payload inert in the Python template, even if the pairing file is malformed.
extension NightSchedule {
  func synologyScript(clock: Device.Config, gif: Data, template: String) throws -> Data {
    guard enabled, Device.Config.isLocal(clock.ip),
      clock.mac.utf8.count == 12, clock.mac.allSatisfy({ $0.isHexDigit }),
      template.contains("__PIXEL_DESK_EXPORT__") else {
      throw Failure("Pair a clock and enable daily repeat before exporting.")
    }
    let payload: [String: Any] = [
      "ip": clock.ip, "mac": clock.mac.lowercased(), "start": start, "end": end,
      "gif": gif.base64EncodedString()
    ]
    let encoded = try JSONSerialization.data(withJSONObject: payload).base64EncodedString()
    return Data(template.replacingOccurrences(of: "__PIXEL_DESK_EXPORT__", with: encoded).utf8)
  }
}
