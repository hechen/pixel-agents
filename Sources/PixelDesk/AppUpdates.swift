import AppKit
import Sparkle

// Sparkle owns the schedule and persists the user's choices across launches.
@MainActor
final class AppUpdates: NSObject, NSMenuItemValidation {
  private let controller: SPUStandardUpdaterController
  private var updater: SPUUpdater { controller.updater }

  init?(bundle: Bundle = .main) {
    guard bundle.bundleIdentifier == "app.hechen.pixeldesk",
      bundle.object(forInfoDictionaryKey: "SUPublicEDKey") is String
    else { return nil }
    controller = SPUStandardUpdaterController(
      startingUpdater: true, updaterDelegate: nil, userDriverDelegate: nil)
    super.init()
  }

  func addItems(to menu: NSMenu) {
    menu.addItem(.separator())
    let check = menu.addItem(
      withTitle: "Check for Updates…", action: #selector(checkForUpdates), keyEquivalent: "")
    check.target = self
    check.isEnabled = updater.canCheckForUpdates

    let preferences = NSMenu(title: "Automatic Updates")
    let parent = menu.addItem(withTitle: preferences.title, action: nil, keyEquivalent: "")
    parent.submenu = preferences
    for (title, action) in [
      ("Check Daily", #selector(toggleChecks)),
      ("Install Automatically", #selector(toggleInstallation)),
    ] {
      let item = preferences.addItem(withTitle: title, action: action, keyEquivalent: "")
      item.target = self
      item.isEnabled = validateMenuItem(item)
    }
    menu.addItem(.separator())
  }

  func validateMenuItem(_ item: NSMenuItem) -> Bool {
    switch item.action {
    case #selector(checkForUpdates):
      return updater.canCheckForUpdates
    case #selector(toggleChecks):
      item.state = updater.automaticallyChecksForUpdates ? .on : .off
      return true
    case #selector(toggleInstallation):
      item.state = updater.automaticallyDownloadsUpdates ? .on : .off
      return updater.automaticallyChecksForUpdates && updater.allowsAutomaticUpdates
    default:
      return false
    }
  }

  @objc private func checkForUpdates(_ sender: NSMenuItem) {
    guard updater.canCheckForUpdates else { return }
    NSApp.activate(ignoringOtherApps: true)
    controller.checkForUpdates(sender)
  }

  @objc private func toggleChecks() {
    if updater.automaticallyChecksForUpdates { updater.automaticallyDownloadsUpdates = false }
    updater.automaticallyChecksForUpdates.toggle()
  }

  @objc private func toggleInstallation() {
    guard updater.automaticallyChecksForUpdates && updater.allowsAutomaticUpdates else { return }
    updater.automaticallyDownloadsUpdates.toggle()
  }
}
