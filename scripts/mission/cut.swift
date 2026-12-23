// 사진에서 사람만 오려 낸 알파를 만든다(macOS Vision).  swift scripts/mission/cut.swift <사진> <나갈 PNG>
import CoreImage
import Vision

let a = CommandLine.arguments
let handler = VNImageRequestHandler(url: URL(fileURLWithPath: a[1]))
let request = VNGenerateForegroundInstanceMaskRequest()
try handler.perform([request])
let found = request.results!.first!
let mask = try found.generateScaledMaskForImage(forInstances: found.allInstances, from: handler)
try CIContext().writePNGRepresentation(
  of: CIImage(cvPixelBuffer: mask), to: URL(fileURLWithPath: a[2]), format: .L8, colorSpace: CGColorSpaceCreateDeviceGray())
