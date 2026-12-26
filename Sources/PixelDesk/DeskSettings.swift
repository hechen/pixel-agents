import AppKit
import SwiftUI

enum DeskAppearance: String, CaseIterable {
  case system, light, dark

  var appearance: NSAppearance? {
    switch self {
    case .system: return nil
    case .light: return NSAppearance(named: .aqua)
    case .dark: return NSAppearance(named: .darkAqua)
    }
  }

  static var preferred: Self {
    Self(rawValue: UserDefaults.standard.string(forKey: "appearance") ?? "") ?? .system
  }
}

@MainActor
struct DeskSettings: View {
  @State private var appearance = DeskAppearance.preferred
  @State private var menuOnly = NSApp.activationPolicy() == .accessory
  @State private var error = ""
  let setMenuOnly: (Bool) -> Bool

  var body: some View {
    Form {
      Picker("Appearance", selection: $appearance) {
        ForEach(DeskAppearance.allCases, id: \.self) { value in
          Text(value.rawValue.capitalized).tag(value)
        }
      }
      .pickerStyle(.segmented)
      .onChange(of: appearance) { _, value in
        NSApp.appearance = value.appearance
        UserDefaults.standard.set(value.rawValue, forKey: "appearance")
      }
      Section {
        Toggle("Menu bar only", isOn: Binding(get: { menuOnly }, set: { enabled in
          guard setMenuOnly(enabled) else {
            error = "Couldn’t change the Dock icon. Check menu bar visibility and try again."
            return
          }
          menuOnly = enabled
          error = ""
        }))
        .toggleStyle(.switch).accessibilityLabel("Menu bar only")
        Text("Hide the Dock icon and launch with the window closed. Click the menu bar icon to open Pixel Desk. Right-click it for Settings or Quit.")
          .foregroundStyle(.secondary).font(.callout).fixedSize(horizontal: false, vertical: true)
        if !error.isEmpty { Text(error).foregroundStyle(.red) }
      }
    }
    .formStyle(.grouped)
    .frame(width: 412, height: error.isEmpty ? 215 : 275)
  }
}
