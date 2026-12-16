import { afterEach, expect, it, vi } from "vitest"
import { createBlockCache, regionBoundary } from "./blocks"
import { createContourCache } from "./contours"
import type { AsciiSettings } from "./types"

afterEach(() => vi.unstubAllGlobals())

function splitImage(size: number, gray: number) {
  const data = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++) {
    data.fill(gray, (y * size + size / 2) * 4, (y + 1) * size * 4)
  }
  return { data, width: size, height: size } as ImageData
}

it("shares regions and boundaries until the number of levels changes", () => {
  const blocks = createBlockCache(splitImage(8, 100))
  const { regions, res } = blocks(2)
  expect(regions).toHaveLength(1)
  const boundary = regionBoundary(regions[0], res)
  expect(boundary).toHaveLength(16)
  expect(regionBoundary(blocks(2).regions[0], res)).toBe(boundary)
  expect(blocks(4).regions.map(region => region.cells.length)).toEqual([8, 8])
})

it("reuses contours for paint edits and retraces for geometry, noise or image changes", () => {
  vi.stubGlobal("Path2D", class {
    moveTo() {}
    bezierCurveTo() {}
  })
  const p = { width: 96, height: 96, noise: () => 0.5 }
  const wobble = (x: number, y: number) => ({ x, y })
  const contours = createContourCache(splitImage(96, 255), p, wobble)
  const s = {
    contourSmoothness: 12, contourMinStrength: 20, contourFlowDirection: "vertical",
    sketchDensity: 100, sketchWobble: 1, sketchOpacity: 50,
  } as AsciiSettings
  const first = contours(s, 42)
  expect(first.length).toBeGreaterThan(0)
  expect(contours({ ...s, sketchOpacity: 100, sketchStrokeWeight: 3 }, 42)).toBe(first)
  expect(contours(s, 11)).not.toBe(first)
  const resized = contours(s, 11)
  p.width += 1
  expect(contours(s, 11)).not.toBe(resized)
  const current = contours(s, 11)
  expect(contours({ ...s, sketchWobble: 4 }, 11)).not.toBe(current)
  expect(createContourCache(splitImage(96, 0), p, wobble)(s, 42)).toEqual([])
})
