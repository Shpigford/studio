import { describe, expect, it } from "vitest"
import { settingsFromBase64Url, settingsToBase64Url } from "@/lib/url-settings"
import { toolNames, type ImageTool } from "@/images/tools"
import { resolveDesign } from "./design"
import { applyBlockEffects } from "@/tools/blocks/effects"
import { DEFAULTS } from "@/tools/blocks/config"

const origin = "https://example.test"
const examples = {
  blocks: { patternType: "horizontal", complexity: 5, texture: 40, grain: 20, halftone: 60 },
  dither: { gradientType: "noise", shapeType: "diamond", pattern: "crosses", cellSize: 12 },
  plotter: { patternType: "waves", waves: { count: 3 }, brushType: "stamp", stamp: { spacing: 23 } },
  organic: { pathType: "waves", waves: { count: 3, amplitude: 40 }, roughness: 4 },
  gradients: { flowAngle: 34, noiseOctaves: 3, customWidth: 320, customHeight: 256, frameTime: 5.25 },
  topo: { noiseScale: 0.027, contourLevels: 10, colorMode: "palette", ramp: "forest" },
}
function packed(url: string) {
  return new URL(url).searchParams.get("s")!
}

describe.each(toolNames)("%s recipes", tool => {
  it("reopens the same drawing through both links and varies the seed", async () => {
    const job = resolveDesign(origin, tool, { settings: examples[tool], seed: 0, palette: "ink" })
    const { result } = job
    expect(result.editUrl).toContain("/" + tool + "?draft=1&s=")
    const s = packed(result.editUrl)
    expect(settingsFromBase64Url(s)).toEqual(result.settings)
    expect(result.pngUrl.length).toBeLessThan(2048)
    expect(packed(result.pngUrl)).toBe(s)
    expect(result.webpUrl).toBe(result.pngUrl.replace(".png?", ".webp?"))
    const same = resolveDesign(origin, tool, { s })
    const varied = resolveDesign(origin, tool, { seed: 93, s })
    expect(same.result).toEqual(result)
    if (job.svg && same.svg && varied.svg) {
      expect(packed(result.svgUrl!)).toBe(s)
      const original = job.svg()
      expect(original).toContain(`width="${result.width}" height="${result.height}"`)
      expect(same.svg()).toEqual(original)
      expect(varied.svg()).not.toBe(original)
    } else if (!job.svg && !same.svg && !varied.svg) {
      expect(tool).toBe("gradients")
      expect(result.svgUrl).toBeNull()
      const original = Buffer.from(await job.raster("png"))
      expect(original.readUInt32BE(16)).toBe(result.width)
      expect(original.readUInt32BE(20)).toBe(result.height)
      expect(original.equals(await same.raster("png"))).toBe(true)
      expect(original.equals(await varied.raster("png"))).toBe(false)
    } else throw new Error("Changing the seed changed the format")
    expect(() => resolveDesign(origin, tool, { s, size: "square" })).toThrow()
    expect(() => resolveDesign(origin, tool, { s, settings: {} })).toThrow()
  })
})

it("rounds Dither to whole cells and leaves explicit angles alone", () => {
  const settings = { pattern: "lines", gradientType: "linear", gradientAngle: 28, cellSize: 12 }
  const { result } = resolveDesign(origin, "dither", { settings, seed: 0 })
  expect(result).toMatchObject({ width: 1200, height: 636, settings })
})

it("varies a radial source without changing unseeded editor links", () => {
  const s = settingsToBase64Url({ gradientType: "radial", canvasPreset: "custom", customWidth: 384, customHeight: 384 })
  const original = resolveDesign(origin, "dither", { s })
  expect(original.result.settings).not.toHaveProperty("gradientSeed")
  expect(resolveDesign(origin, "dither", { s, seed: 2 }).svg?.()).not.toBe(original.svg?.())
})

it("preserves editor defaults for a packed diff and keeps print effects repeatable", () => {
  const s = settingsToBase64Url({ seed: 5, patternType: "grid" })
  const { effects } = resolveDesign(origin, "blocks", { s })
  expect(effects).toEqual({ ...DEFAULTS, seed: 5, patternType: "grid" })
  function print(seed: number) {
    const pixels = new Uint8ClampedArray(256).fill(80)
    applyBlockEffects(pixels, 8, 8, { ...DEFAULTS, seed, texture: 0, halftone: 40 }, null, 0)
    return pixels
  }
  expect(print(0)).toEqual(print(0))
  expect(print(0)).not.toEqual(print(1))
})

it("rejects invalid shapes, local-only inputs, unbounded work and non-color SVG values", () => {
  const cases: [ImageTool, Record<string, unknown>][] = [
    ["gradients", { noiseOctaves: 7 }], ["gradients", { isAnimating: true }],
    ["gradients", { colorStops: [{ color: "#ffffff", position: 50 }] }],
    ["gradients", { grainSize: 0 }], ["gradients", { frameTime: -1 }],
    ["blocks", { seed: -1 }], ["blocks", { canvasPreset: "tall" }],
    ["blocks", { colors: ["#fff"] }], ["blocks", { complexity: 9 }],
    ["blocks", { lineColor: '" onload="bad' }], ["blocks", { grain: -3 }],
    ["dither", { cellSize: 2 }], ["dither", { sourceType: "image" }],
    ["dither", { pattern: "bogus" }], ["plotter", { stamp: { spacing: 0 } }],
    ["plotter", { textureAmount: 40 }], ["organic", { pathCount: 100 }], ["topo", { contourLevels: 500 }],
  ]
  for (const [tool, settings] of cases) {
    expect(() => resolveDesign(origin, tool, { s: settingsToBase64Url(settings) })).toThrow()
    expect(() => resolveDesign(origin, tool, { settings })).toThrow()
  }
  for (const s of ["!", "W10", "e30=".repeat(2048), "bnVsbA"]) {
    expect(() => resolveDesign(origin, "blocks", { s })).toThrow()
  }
})

it("bounds generated primitives before returning Plotter links", () => {
  const settings = { patternType: "waves", brushType: "stamp", stamp: { spacing: 1 }, waves: { count: 60 } }
  expect(() => resolveDesign(origin, "plotter", { settings })).toThrow(/strokes/)
})
