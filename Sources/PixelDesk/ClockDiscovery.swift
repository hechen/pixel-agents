import Darwin
import Foundation
import Network

extension Device.Config {
  var suffix: String { mac.suffix(4).uppercased() }

  static func isLocal(_ address: String) -> Bool {
    guard let parsed = IPv4Address(address) else { return false }
    let bytes = Array(parsed.rawValue)
    guard bytes.map({ String($0) }).joined(separator: ".") == address else { return false }
    return bytes[0] == 10 || (bytes[0] == 192 && bytes[1] == 168)
      || (bytes[0] == 172 && (16...31).contains(bytes[1]))
  }

  static func manual(ip: String, suffix: String) -> Self? {
    let host = ip.trimmingCharacters(in: .whitespacesAndNewlines)
    let id = suffix.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    guard isLocal(host), id.utf8.count == 4, id.allSatisfy({ $0.isHexDigit }) else { return nil }
    return Self(ip: host, mac: id)
  }
}

enum ClockDiscovery {
  // The factory firmware broadcasts its model, suffix, MAC and extra fields.
  // Ignore the serial number and use only the datagram's actual source address.
  static func parse(_ data: Data, from ip: String) -> Device.Config? {
    guard data.count <= 512, Device.Config.isLocal(ip),
          let text = String(data: data, encoding: .utf8) else { return nil }
    let parts = text.split(separator: ":", maxSplits: 2, omittingEmptySubsequences: false)
    guard parts.count == 3 else { return nil }
    let mac = parts[1].lowercased()
    guard mac.utf8.count == 12, mac.allSatisfy({ $0.isHexDigit }),
          parts[0].lowercased() == "ulanzi tc002 " + mac.suffix(4) else { return nil }
    return Device.Config(ip: ip, mac: mac)
  }

  static func nearby() -> AsyncThrowingStream<Device.Config, Error> {
    AsyncThrowingStream(bufferingPolicy: .bufferingNewest(32)) { stream in
      let fd = socket(AF_INET, SOCK_DGRAM, IPPROTO_UDP)
      var local = sockaddr_in()
      local.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
      local.sin_family = sa_family_t(AF_INET)
      local.sin_port = UInt16(55555).bigEndian
      var yes: Int32 = 1
      let length = socklen_t(MemoryLayout<Int32>.size)
      guard fd >= 0,
            setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &yes, length) == 0,
            setsockopt(fd, SOL_SOCKET, SO_REUSEPORT, &yes, length) == 0,
            fcntl(fd, F_SETFL, O_NONBLOCK) == 0,
            withUnsafePointer(to: &local, { ptr in
              ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) {
                Darwin.bind(fd, $0, socklen_t(MemoryLayout<sockaddr_in>.size))
              }
            }) == 0 else {
        if fd >= 0 { close(fd) }
        stream.finish(throwing: Failure("Discovery is unavailable. Retry or enter the details manually."))
        return
      }

      let queue = DispatchQueue(label: "PixelDesk.ClockDiscovery", qos: .utility)
      let source = DispatchSource.makeReadSource(fileDescriptor: fd, queue: queue)
      source.setEventHandler {
        var bytes = [UInt8](repeating: 0, count: 513)
        var peer = sockaddr_in()
        var size = socklen_t(MemoryLayout<sockaddr_in>.size)
        let count = withUnsafeMutablePointer(to: &peer) { ptr in
          ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) {
            recvfrom(fd, &bytes, 513, 0, $0, &size)
          }
        }
        guard count > 0, count < bytes.count else { return }
        let ip = withUnsafeBytes(of: peer.sin_addr) { $0.map { String($0) }.joined(separator: ".") }
        if let clock = parse(Data(bytes.prefix(count)), from: ip) { stream.yield(clock) }
      }
      source.setCancelHandler { close(fd) }
      stream.onTermination = { _ in source.cancel() }
      source.resume()
      queue.asyncAfter(deadline: .now() + 6) { stream.finish() }
    }
  }
}

extension ClockDiscovery {
  // Only used at launch. Explicit pairing still goes through ClockPicker.
  static func reconnect(
    at url: URL = Device.configURL,
    announcements: () -> AsyncThrowingStream<Device.Config, Error> = nearby,
    verify: (Device.Config) async throws -> String
  ) async throws -> String {
    guard let saved = Device.saved(at: url), Device.Config.isLocal(saved.ip),
          saved.mac.utf8.count == 12, saved.mac.allSatisfy({ $0.isHexDigit }) else {
      throw Failure("Choose Connect a clock to find your TC002 on Wi-Fi.")
    }
    try Task.checkCancellation()
    if let status = try? await verify(saved) { return status }
    try Task.checkCancellation()

    // An announcement is a hint. Only the full saved ID, verified at /getBase,
    // can authorize an address change. Allow a repeat on the old IP after wake.
    var tried = Set<String>()
    for try await clock in announcements() {
      try Task.checkCancellation()
      guard clock.mac == saved.mac, Device.Config.isLocal(clock.ip),
            tried.insert(clock.ip).inserted else { continue }
      if let status = try? await verify(clock) {
        try Task.checkCancellation()
        guard Device.saved(at: url) == saved else {
          throw Failure("Pairing changed. Choose Connect a clock to reconnect.")
        }
        if clock != saved { try Device.save(clock, at: url) }
        return status
      }
      if tried.count >= 3 { break }
    }
    try Task.checkCancellation()
    throw Failure("Couldn’t reach TC002 · " + saved.suffix +
                  ". Check Wi-Fi and Local Network access, then choose Connect a clock.")
  }
}
