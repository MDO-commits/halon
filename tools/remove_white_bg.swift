import AppKit

func clamp(_ value: CGFloat, min minValue: CGFloat, max maxValue: CGFloat) -> CGFloat {
    Swift.max(minValue, Swift.min(maxValue, value))
}

guard CommandLine.arguments.count == 3 else {
    fputs("Usage: remove_white_bg.swift <input> <output>\n", stderr)
    exit(1)
}

let inputPath = CommandLine.arguments[1]
let outputPath = CommandLine.arguments[2]

guard let image = NSImage(contentsOfFile: inputPath) else {
    fputs("Cannot open input image: \(inputPath)\n", stderr)
    exit(1)
}

guard let tiff = image.tiffRepresentation,
      let sourceBitmap = NSBitmapImageRep(data: tiff) else {
    fputs("Cannot decode image bitmap: \(inputPath)\n", stderr)
    exit(1)
}

let width = sourceBitmap.pixelsWide
let height = sourceBitmap.pixelsHigh

guard let outputBitmap = NSBitmapImageRep(
    bitmapDataPlanes: nil,
    pixelsWide: width,
    pixelsHigh: height,
    bitsPerSample: 8,
    samplesPerPixel: 4,
    hasAlpha: true,
    isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0,
    bitsPerPixel: 0
) else {
    fputs("Cannot create output bitmap\n", stderr)
    exit(1)
}

for y in 0..<height {
    for x in 0..<width {
        guard let color = sourceBitmap.colorAt(x: x, y: y)?.usingColorSpace(.deviceRGB) else {
            continue
        }

        let red = color.redComponent
        let green = color.greenComponent
        let blue = color.blueComponent
        let alpha = color.alphaComponent

        let maxComponent = max(red, green, blue)
        let minComponent = min(red, green, blue)
        let average = (red + green + blue) / 3
        let isLowSaturation = (maxComponent - minComponent) < 0.12

        var targetAlpha = alpha

        if average > 0.78 && isLowSaturation {
            let normalized = clamp((0.98 - average) / 0.2, min: 0, max: 1)
            targetAlpha = normalized
        }

        if targetAlpha < 0.03 {
            targetAlpha = 0
        }

        outputBitmap.setColor(
            NSColor(
                calibratedRed: red,
                green: green,
                blue: blue,
                alpha: targetAlpha
            ),
            atX: x,
            y: y
        )
    }
}

guard let pngData = outputBitmap.representation(using: .png, properties: [:]) else {
    fputs("Cannot encode output PNG\n", stderr)
    exit(1)
}

do {
    try pngData.write(to: URL(fileURLWithPath: outputPath))
} catch {
    fputs("Cannot write output file: \(outputPath)\n", stderr)
    exit(1)
}
