// swift-tools-version: 5.9
import PackageDescription
let package = Package(name: "PixelDesk", platforms: [.macOS(.v14)], targets: [.executableTarget(name: "PixelDesk"), .testTarget(name: "PixelDeskTests", dependencies: ["PixelDesk"])])
