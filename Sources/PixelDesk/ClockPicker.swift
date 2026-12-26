import AppKit
import SwiftUI

@MainActor
struct ClockPicker: View {
  let device: Device
  let saved: Device.Config?
  let finish: (String?) -> Void

  @State private var manual = false
  @State private var ip = ""
  @State private var suffix = ""
  @State private var clocks = [Device.Config]()
  @State private var selection: String?
  @State private var scanID = 0
  @State private var scanning = false
  @State private var connecting = false
  @State private var problem: String?
  @FocusState private var editingIP: Bool

  static func present(on window: NSWindow, device: Device) async -> String? {
    let panel = NSPanel(contentRect: .zero, styleMask: [.titled, .fullSizeContentView],
                        backing: .buffered, defer: false)
    panel.title = "Connect a TC002"
    panel.titleVisibility = .hidden
    panel.titlebarAppearsTransparent = true
    panel.isReleasedWhenClosed = false
    var result: String?
    let view = ClockPicker(device: device, saved: Device.saved()) { [weak panel] value in
      guard let panel, let parent = panel.sheetParent else { return }
      result = value
      parent.endSheet(panel)
    }
    let host = NSHostingController(rootView: view)
    panel.contentViewController = host
    panel.setContentSize(host.view.fittingSize)
    _ = await window.beginSheet(panel)
    panel.contentViewController = nil
    return result
  }

  private var candidate: Device.Config? {
    if manual { return .manual(ip: ip, suffix: suffix) }
    return clocks.first { $0.mac == selection }
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      HStack(spacing: 10) {
        Image(systemName: "clock.badge.checkmark").font(.title).foregroundStyle(.orange)
        Text("Connect a TC002").font(.title2.bold())
      }
      Picker("Connection method", selection: $manual) {
        Text("Nearby").tag(false)
        Text("Enter manually").tag(true)
      }
      .pickerStyle(.segmented).labelsHidden().disabled(connecting)
      VStack(alignment: .leading, spacing: 8) {
        if manual {
          Text("Use the clock’s local address and the last four characters of its device ID.")
            .foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
          Grid(alignment: .leading, horizontalSpacing: 12, verticalSpacing: 10) {
            GridRow {
              Text("Local IP")
              TextField("192.168.1.42", text: $ip).focused($editingIP).accessibilityLabel("Local IP")
            }
            GridRow {
              Text("Device ID ending")
              TextField("A1B2", text: $suffix).accessibilityLabel("Device ID ending")
            }
          }
          .textFieldStyle(.roundedBorder).controlSize(.large)
        } else {
          nearby
        }
      }
      .frame(maxWidth: .infinity, minHeight: 133, alignment: .topLeading)
      .disabled(connecting)
      if let problem {
        Text(problem).foregroundStyle(.red).fixedSize(horizontal: false, vertical: true)
      }
      Divider()
      HStack {
        if !manual {
          Button("Scan again", systemImage: "arrow.clockwise") { scanID += 1 }
            .disabled(scanning || connecting)
        }
        Spacer()
        Button("Cancel") { finish(nil) }.keyboardShortcut(.cancelAction).disabled(connecting)
        Button(connecting ? "Connecting…" : "Connect") { connect() }
          .keyboardShortcut(.defaultAction).disabled(candidate == nil || connecting)
      }
    }
    .padding(22).frame(width: 406)
    .onAppear {
      ip = saved?.ip ?? ""
      suffix = saved?.suffix ?? ""
    }
    .onChange(of: manual) { _, value in
      problem = nil
      editingIP = value
    }
    .task(id: manual ? -1 : scanID) {
      if !manual { await scan() }
    }
  }

  private var nearby: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack {
        if scanning { ProgressView().controlSize(.small) }
        Text(scanning ? "Looking for clocks on this network…" :
               clocks.isEmpty ? "No clocks found" : "Choose a clock to connect.")
          .foregroundStyle(.secondary)
      }
      if clocks.isEmpty {
        Text(scanning ? "Make sure the TC002 is on the same network as this Mac." :
              "Check Wi-Fi and allow Pixel Desk in System Settings → Privacy & Security → Local Network. You can also enter the details manually.")
          .fixedSize(horizontal: false, vertical: true)
      } else {
        ScrollView {
          VStack(spacing: 5) {
            ForEach(clocks, id: \.mac) { clock in
              Button {
                selection = clock.mac
                problem = nil
              } label: {
                HStack {
                  Image(systemName: selection == clock.mac ? "checkmark.circle.fill" : "circle")
                    .foregroundStyle(selection == clock.mac ? Color.accentColor : Color.secondary)
                  Text("TC002 · " + clock.suffix).fontWeight(.semibold)
                  if clock.mac == saved?.mac { Text("Saved").font(.caption) }
                  Spacer()
                  Text(clock.ip).font(.system(.callout, design: .monospaced)).foregroundStyle(.secondary)
                }
                .padding(10).background(.quaternary, in: RoundedRectangle(cornerRadius: 8))
                .contentShape(Rectangle())
              }
              .buttonStyle(.plain)
              .accessibilityAddTraits(selection == clock.mac ? .isSelected : [])
            }
          }
        }.frame(height: 96)
      }
    }
  }

  private func scan() async {
    clocks = []
    selection = nil
    problem = nil
    scanning = true
    defer { if !Task.isCancelled { scanning = false } }
    do {
      for try await clock in ClockDiscovery.nearby() {
        guard !Task.isCancelled, !connecting else { return }
        if let index = clocks.firstIndex(where: { $0.mac == clock.mac }) {
          if clocks[index] != clock { clocks[index] = clock }
        } else if clocks.count < 32 {
          clocks.append(clock)
          if selection == nil && (saved == nil || clock.mac == saved?.mac) { selection = clock.mac }
        }
      }
    } catch {
      if !Task.isCancelled { problem = error.localizedDescription }
    }
  }

  private func connect() {
    guard let candidate, !connecting else { return }
    connecting = true
    problem = nil
    Task {
      defer { connecting = false }
      do {
        finish(try await device.perform("connect", data: "", candidate: candidate))
      } catch {
        problem = error is Failure ? error.localizedDescription :
          "Couldn’t verify this clock. Check its network and your Mac’s Local Network permission."
      }
    }
  }
}
