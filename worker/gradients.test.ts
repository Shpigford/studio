import { expect, it } from "vitest"
import { DEFAULTS } from "@/tools/gradients/config"
import { gradientPixels } from "./gradients"

it("interpolates sorted stops along the requested axis", () => {
  const flat = {
    ...DEFAULTS, flowAngle: 0, grainIntensity: 0, noiseIntensity: 0,
    depthIntensity: 0, shadowStrength: 0, highlightStrength: 0,
    colorStops: [{ color: "#ffffff", position: 100 }, { color: "#000000", position: 0 }],
  }
  const x = gradientPixels(flat, 3, 3)
  expect(Array.from(x.slice(0, 12))).toEqual([4, 4, 4, 255, 128, 128, 128, 255, 251, 251, 251, 255])
  const y = gradientPixels({ ...flat, flowAngle: 90 }, 3, 3)
  expect(y[0]).toBe(251)
  expect(y[24]).toBe(4)
})

it("keeps the unseeded starting frame, then varies the surface even with no grain", () => {
  const start = { ...DEFAULTS, grainIntensity: 0, seed: 0 }
  const original = gradientPixels(start, 17, 9)
  expect(gradientPixels({ ...start, seed: 15 }, 17, 9)).not.toEqual(original)
  expect(gradientPixels({ ...start, frameTime: 27 }, 17, 9)).not.toEqual(original)
  expect(gradientPixels({ ...start, noiseIntensity: 0 }, 17, 9)).not.toEqual(original)
})
