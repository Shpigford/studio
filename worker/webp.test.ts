import { readFileSync } from "node:fs"
import { expect, it, vi } from "vitest"
import { images } from "./api"
import { resolveDesign } from "./design"
import * as geometry from "./geometry"
import { raster } from "./raster"

// During deployment Workers supplies the precompiled module. Compile the same
// encoder in Node so the tests exercise the real WebP bytes.
vi.mock("@jsquash/webp/codec/enc/webp_enc_simd.wasm", () => ({
  default: new WebAssembly.Module(readFileSync(new URL(import.meta.resolve("@jsquash/webp/codec/enc/webp_enc_simd.wasm")))),
}))

const origin = "https://example.test"
const get = (path: string, head = false) => images(new URL(path, origin), head)

it("keeps WebP separate from lossless PNG for named, packed and repeated requests", async () => {
  const base = "/v1/gradients/610"
  const query = "?customWidth=320&customHeight=256"
  const { webpUrl, editUrl, pngUrl } = await (await get(base + ".json" + query)).json()
  const head = await get(webpUrl, true)
  expect(head.headers.get("Content-Type")).toBe("image/webp")
  expect(head.body).toBeNull()
  const image = await get(base + ".webp" + query)
  expect(image.headers.get("Link")).toBe(`<${editUrl}>; rel="edit"`)
  expect(image.headers.get("Cache-Control")).toContain("public")
  const webp = Buffer.from(await image.arrayBuffer())
  expect(webp.toString("ascii", 8, 16)).toBe("WEBPVP8 ")
  expect([webp.readUInt16LE(26), webp.readUInt16LE(28)]).toEqual([320, 256])
  const png = Buffer.from(await (await get(pngUrl)).arrayBuffer())
  expect(png.toString("ascii", 1, 4)).toBe("PNG")
  expect(Buffer.from(await (await get(webpUrl)).arrayBuffer()).equals(webp)).toBe(true)
  expect((await get(webpUrl + "&grainIntensity=20")).status).toBe(400)
  expect((await get("/v1/gradients/610.webp?customWidth=3840&customHeight=3840", true)).status).toBe(400)
})

it("uses lossless WebP for flat cells and keeps equivalent seeds' edit links distinct", async () => {
  const png = await get("/v1/flare/98451.png")
  const a = await get("/v1/flare/98451.webp")
  const b = await get("/v1/flare/98468.webp")
  expect(a.headers.get("Link")).toBe(png.headers.get("Link"))
  expect(a.headers.get("Link")).not.toBe(b.headers.get("Link"))
  const bytes = Buffer.from(await a.arrayBuffer())
  expect(bytes.toString("ascii", 8, 16)).toBe("WEBPVP8L")
  expect(bytes.equals(Buffer.from(await b.arrayBuffer()))).toBe(true)
})

it("skips cached Topo geometry but computes missing formats and validates new designs", async () => {
  const spy = vi.spyOn(geometry, "topo")
  try {
    const job = resolveDesign(origin, "topo", { seed: 70721, settings: { customWidth: 256, customHeight: 256 } })
    const webp = await raster(job, "webp")
    const { webpUrl, pngUrl, svgUrl } = job.result
    expect(Buffer.from(await (await get(webpUrl)).arrayBuffer()).equals(webp)).toBe(true)
    expect((await get(pngUrl, true)).status).toBe(200)
    expect(spy).toHaveBeenCalledTimes(1)
    expect((await (await get(svgUrl!)).text()).startsWith("<svg")).toBe(true)
    expect(Buffer.from(await (await get(pngUrl)).arrayBuffer()).toString("ascii", 1, 4)).toBe("PNG")
    expect(spy).toHaveBeenCalledTimes(3)
    expect((await get("/v1/topo/70722.json")).status).toBe(200)
    expect(spy).toHaveBeenCalledTimes(4)
  } finally {
    spy.mockRestore()
  }
})
