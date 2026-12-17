import { expect, it, vi } from "vitest"
import { defaults } from "@/images/recipes"
import { images, preset } from "./api"
import { resolveDesign } from "./design"
import { raster } from "./raster"
import { organicImage, topoImage } from "./strokes"
import { DEFAULTS as organic } from "@/tools/organic/config"
import { DEFAULTS as topo } from "@/tools/topo/config"

const origin = "https://example.test"

// The RGB encoder emits a single IDAT. Undo PNG Up on repeated cell rows.
async function decode(bytes: Uint8Array<ArrayBuffer>) {
  expect(Buffer.from(bytes).toString("ascii", 1, 4)).toBe("PNG")
  const header = new DataView(bytes.buffer, bytes.byteOffset)
  const width = header.getUint32(16), height = header.getUint32(20)
  expect(bytes[25]).toBe(2)
  const stream = new Response(bytes.subarray(41, -16)).body!.pipeThrough(new DecompressionStream("deflate"))
  const raw = new Uint8Array(await new Response(stream).arrayBuffer())
  const stride = width * 3 + 1
  for (let i = 0; i < raw.length; i += stride) {
    if (raw[i] === 0) continue
    expect(raw[i]).toBe(2)
    for (let j = i + 1; j < i + stride; j++) raw[j] += raw[j - stride]
  }
  function at(x: number, y: number) {
    const i = y * stride + x * 3 + 1
    return Array.from(raw.subarray(i, i + 3))
  }
  return { width, height, at }
}

it("reuses the pixels of equivalent Flare seeds without reusing their edit links", async () => {
  const first = preset(origin, { ...defaults, seed: 98451 }, "flare")
  const second = preset(origin, { ...defaults, seed: 98468 }, "flare")
  const original = await raster(first)
  const render = vi.fn(() => Promise.reject(new Error("unexpected cache miss")))
  expect(await raster({ ...second, raster: render })).toEqual(original)
  expect(render).not.toHaveBeenCalled()
  const a = await images(new URL(origin + "/v1/flare/98451.png"), false)
  const b = await images(new URL(origin + "/v1/flare/98468.png"), false)
  expect(a.headers.get("Link")).not.toEqual(b.headers.get("Link"))
  expect(await a.arrayBuffer()).toEqual(await b.arrayBuffer())
  expect(await raster(preset(origin, { ...defaults, seed: 98468, palette: "ocean" }, "flare"))).not.toEqual(original)
})

it("renders whole cells and keeps different marks, weights and radial overlays separate", async () => {
  const colors = [{ color: "#010203", weight: 1 }, { color: "#ffffff", weight: 0 }]
  const settings = { customWidth: 256, customHeight: 256, cellSize: 11, colors }
  const draw = (changes = {}) => resolveDesign(origin, "dither", { settings: { ...settings, ...changes } })
  const square = await decode(await raster(draw()))
  expect([square.width, square.height]).toEqual([264, 264])
  expect(square.at(263, 263)).toEqual([1, 2, 3])
  for (const shapeType of ["circle", "diamond"]) {
    const mark = await decode(await raster(draw({ shapeType })))
    expect(mark.at(0, 0)).toEqual([255, 255, 255])
    expect(mark.at(5, 5)).toEqual([1, 2, 3])
  }
  const radial = { ditherMode: "radial", colors: colors.map(c => ({ ...c, weight: 1 })) }
  const a = await raster(draw({ ...radial, offsetX: -40 }))
  const b = await raster(draw({ ...radial, offsetX: 40 }))
  expect(a).not.toEqual(b)
})

it("clips organic stroke caps and honors color stops", async () => {
  const geometry = { width: 40, height: 20, paths: [[{ x: 0, y: 10 }, { x: 40, y: 10 }]] }
  const frame = await decode(await organicImage(geometry, {
    ...organic, padding: 4, lineWeight: 4,
    colorStops: [{ color: "#ff0000", position: 0 }, { color: "#0000ff", position: 100 }],
  }, "png"))
  expect(frame.at(3, 10)).toEqual([255, 255, 255])
  expect(frame.at(4, 10)[0]).toBeGreaterThan(200)
  expect(frame.at(35, 10)[2]).toBeGreaterThan(200)
  expect(frame.at(36, 10)).toEqual([255, 255, 255])
})

it("applies opacity once at joins and again for each separate contour", async () => {
  const line = { level: 0, points: [{ x: 0, y: 10 }, { x: 20, y: 10 }, { x: 40, y: 10 }] }
  const cross = { level: .5, points: [{ x: 30, y: 0 }, { x: 30, y: 20 }] }
  for (const smoothing of [0, 50]) {
    const frame = await decode(await topoImage({ width: 40, height: 20, contours: [line, cross] }, {
      ...topo, margin: 3, strokeWeight: 4, lineColor: "#000000", opacity: 50, smoothing,
    }, "png"))
    expect(frame.at(2, 10)[0]).toBe(255)
    expect(frame.at(20, 10)[0]).toBe(128)
    expect(frame.at(30, 10)[0]).toBe(64)
  }
})

it("keeps unsupported Plotter shapes on the vector path and skips drawing for HEAD", async () => {
  const job = (shapeType: string) => resolveDesign(origin, "plotter", { settings: { shapeType } })
  expect(job("diamond").raster).toBeUndefined()
  expect(job("circle").raster).toBeTypeOf("function")
  const head = await images(new URL(origin + "/v1/organic/42.png"), true)
  expect(head.headers.get("Content-Type")).toBe("image/png")
  expect(head.body).toBeNull()
})

it("renders a closed Plotter path once per stroke and leaves the interior clear", async () => {
  const job = resolveDesign(origin, "plotter", { settings: {
    patternType: "concentric", concentric: { count: 1, spacing: 20 }, customWidth: 256, customHeight: 256,
    noiseIntensity: 0, colors: ["#ffffff"], bgColor: "#000000", strokeWeight: 5,
  } })
  const frame = await decode(await raster(job))
  expect(frame.at(128, 128)).toEqual([0, 0, 0])
  expect(frame.at(148, 128)).toEqual([255, 255, 255])
  expect(frame.at(128, 148)).toEqual([255, 255, 255])
})
