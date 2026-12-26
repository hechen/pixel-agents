// swift-tools-version: 5.9
import PackageDescription

let package = Package(
  name: "PixelDesk",
  platforms: [.macOS(.v14)],
  dependencies: [
    .package(url: "https://github.com/sparkle-project/Sparkle", exact: "2.11.1")
  ],
  targets: [
    .executableTarget(
      name: "PixelDesk", dependencies: ["Sparkle"],
      linkerSettings: [.unsafeFlags(["-Xlinker", "-rpath", "-Xlinker", "@executable_path/../Frameworks"])]
    ),
    .testTarget(name: "PixelDeskTests", dependencies: ["PixelDesk"]),
  ])
