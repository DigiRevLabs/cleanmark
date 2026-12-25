#!/usr/bin/env swift
import AppKit
import CoreGraphics
import Foundation

let outDir = URL(fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "icons", isDirectory: true)
try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

func renderCleanMarkIcon(size: Int) -> Data {
    let s = CGFloat(size)
    let cs = CGColorSpaceCreateDeviceRGB()
    guard let ctx = CGContext(
        data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0,
        space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else { fatalError("CGContext failed") }

    let rect = CGRect(x: s * 0.06, y: s * 0.06, width: s * 0.88, height: s * 0.88)
    let r = rect.width * 0.24
    let bg = CGPath(roundedRect: rect, cornerWidth: r, cornerHeight: r, transform: nil)

    ctx.saveGState()
    ctx.addPath(bg)
    ctx.clip()

    let colors = [
        CGColor(red: 0.09, green: 0.114, blue: 0.165, alpha: 1),
        CGColor(red: 0.035, green: 0.045, blue: 0.070, alpha: 1)
    ] as CFArray
    if let g = CGGradient(colorsSpace: cs, colors: colors, locations: [0, 1]) {
        ctx.drawLinearGradient(g, start: CGPoint(x: s * 0.5, y: rect.maxY), end: CGPoint(x: s * 0.5, y: rect.minY), options: [])
    }

    // Crisp editorial Markdown '#' + clean lines
    let cyan = CGColor(red: 0, green: 0.898, blue: 1, alpha: 1)
    let light = CGColor(red: 0.90, green: 0.94, blue: 0.99, alpha: 0.85)
    let lw = max(1.6, rect.width * 0.085)

    // Markdown 'M' chevron emblem in cyan
    ctx.saveGState()
    ctx.setStrokeColor(cyan)
    ctx.setLineWidth(lw)
    ctx.setLineCap(.round)
    ctx.setLineJoin(.round)
    ctx.move(to: CGPoint(x: rect.minX + rect.width * 0.22, y: rect.minY + rect.height * 0.30))
    ctx.addLine(to: CGPoint(x: rect.minX + rect.width * 0.22, y: rect.minY + rect.height * 0.72))
    ctx.addLine(to: CGPoint(x: rect.minX + rect.width * 0.50, y: rect.minY + rect.height * 0.44))
    ctx.addLine(to: CGPoint(x: rect.minX + rect.width * 0.78, y: rect.minY + rect.height * 0.72))
    ctx.addLine(to: CGPoint(x: rect.minX + rect.width * 0.78, y: rect.minY + rect.height * 0.30))
    ctx.strokePath()
    ctx.restoreGState()

    // Bottom subtle reader bar
    let barRect = CGRect(
        x: rect.minX + rect.width * 0.24,
        y: rect.minY + rect.height * 0.15,
        width: rect.width * 0.52,
        height: max(1.4, rect.height * 0.075)
    )
    let barPath = CGPath(roundedRect: barRect, cornerWidth: barRect.height * 0.5, cornerHeight: barRect.height * 0.5, transform: nil)
    ctx.addPath(barPath)
    ctx.setFillColor(light)
    ctx.fillPath()

    ctx.addPath(bg)
    ctx.setLineWidth(max(1, s * 0.02))
    ctx.setStrokeColor(CGColor(red: 1, green: 1, blue: 1, alpha: 0.14))
    ctx.strokePath()
    ctx.restoreGState()

    let rep = NSBitmapImageRep(cgImage: ctx.makeImage()!)
    return rep.representation(using: .png, properties: [:])!
}

for size in [16, 48, 128] {
    try renderCleanMarkIcon(size: size).write(to: outDir.appendingPathComponent("icon-\(size).png"))
}
