import { expect, it } from "vitest"
import { encode } from "./encode"

it("packs overlapping RGB rows and resets the Sub predictor at each row", async () => {
  for (const width of [1, 2]) {
    const rgba = new Uint8ClampedArray([99, 20, 50, 70, 255, 10, 60, 40, 255]).subarray(1)
    const png = await encode(rgba, width, 2 / width, "png", { sub: true })
    const stream = new Response(png.subarray(41, -16)).body!.pipeThrough(new DecompressionStream("deflate"))
    const rows = new Uint8Array(await new Response(stream).arrayBuffer())
    expect([...rows]).toEqual(width === 1 ? [1, 20, 50, 70, 1, 10, 60, 40] : [1, 20, 50, 70, 246, 10, 226])
  }
})

it("preserves every scanline when using faster compression for grain", async () => {
  const pixels = Uint8ClampedArray.from({ length: 128 * 128 * 4 }, (_, i) => i * i % 256)
  for (const sub of [false, true]) {
    async function rows(grain: boolean) {
      const bytes = await encode(pixels.slice(), 128, 128, "png", { sub, grain })
      const stream = new Response(bytes.subarray(41, -16)).body!.pipeThrough(new DecompressionStream("deflate"))
      return Buffer.from(await new Response(stream).arrayBuffer())
    }
    expect((await rows(true)).equals(await rows(false))).toBe(true)
  }
})
