import { expect, it, vi } from "vitest"
import { createArtworkCache } from "./artwork-cache"

it("reuses only the unfiltered artwork and evicts it on source, style or size changes", () => {
  const cache = createArtworkCache()
  const getImageData = vi.fn(() => ({ data: new Uint8ClampedArray([255, 0, 0, 255]) }))
  const ctx = { canvas: { width: 1, height: 1 }, getImageData } as unknown as CanvasRenderingContext2D
  const design = { textureAmount: 50, grainAmount: 0, imageVersion: 1, stops: [{ color: "red" }] }
  expect(cache.lookup(ctx, design)).toBeUndefined()
  const first = cache.capture(ctx)
  design.textureAmount = 10
  design.grainAmount = 20
  expect(cache.lookup(ctx, design)).toBe(first)
  expect(cache.capture(ctx)).toBe(first)
  expect(getImageData).toHaveBeenCalledOnce()
  design.stops[0].color = "blue"
  expect(cache.lookup(ctx, design)).toBeUndefined()
  cache.capture(ctx)
  design.imageVersion++
  expect(cache.lookup(ctx, design)).toBeUndefined()
  cache.capture(ctx)
  ctx.canvas.width++
  expect(cache.lookup(ctx, design)).toBeUndefined()
})
