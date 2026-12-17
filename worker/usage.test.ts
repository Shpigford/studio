import { afterEach, expect, it, vi } from "vitest"
import { images } from "./api"
import { recordExport } from "./usage"

vi.mock("./raster", () => ({ raster: vi.fn() }))
afterEach(() => vi.restoreAllMocks())

const origin = "https://example.test"
function submit(editor: string, format: string, from = origin) {
  return recordExport(new Request(origin + "/events/export", {
    method: "POST", headers: { Origin: from, "X-Editor": editor, "X-Format": format },
  }), origin)
}

it("logs only known browser export combinations from the same origin", () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {})
  expect(submit("ascii", "svg").status).toBe(400)
  expect(submit("unknown", "png").status).toBe(400)
  expect(submit("lines", "mp4", "https://other.test").status).toBe(403)
  expect(submit("lines", "mp4").status).toBe(204)
  expect(log).toHaveBeenCalledTimes(1)
  expect(log.mock.calls[0][0]).toEqual({
    event: "export_started", source: "browser", style: "lines", format: "mp4",
  })
})

it("separates links and renders, excluding probes, invalid requests and settings", async () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {})
  const request = (path: string, head = false) => images(new URL("/v1/" + path, origin), head)
  await request("blocks/4.svg", true)
  await request("gradients/4.svg")
  await request("cut/4.json?palette=ink")
  await request("blocks/4.svg?grain=20")
  await request("gradients/4.webp?grainIntensity=8")
  expect(log.mock.calls.map(([entry]) => entry)).toEqual([
    { event: "image_links", source: "api", style: "cut", format: "json" },
    { event: "image_render", source: "api", style: "blocks", format: "svg" },
    { event: "image_render", source: "api", style: "gradients", format: "webp" },
  ])
})
