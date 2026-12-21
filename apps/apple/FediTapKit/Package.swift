// swift-tools-version: 6.2
import PackageDescription

let package = Package(
    name: "FediTapKit",
    platforms: [.iOS(.v26), .macOS(.v26)],
    products: [
        .library(name: "FediTapKit", targets: ["FediTapKit"]),
    ],
    targets: [
        .target(
            name: "FediTapKit",
            swiftSettings: [.swiftLanguageMode(.v6)]
        ),
        .testTarget(
            name: "FediTapKitTests",
            dependencies: ["FediTapKit"],
            swiftSettings: [.swiftLanguageMode(.v6)]
        ),
    ]
)
