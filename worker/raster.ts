import { fillPaper } from "@/lib/paper"
import { applyBlockEffects } from "@/tools/blocks/effects"
import type { BlocksSettings } from "@/tools/blocks/types"
import { sizes, styleNames, type Options } from "@/images/recipes"
import { renderSvg } from "@/images/render"
import { encode, type RasterFormat } from "./encode"

type Render = (format: RasterFormat) => Promise<Uint8Array<ArrayBuffer>>
type Vector = { svg: () => string; effects?: BlocksSettings; raster?: Render }
type Renderer = Vector | { svg: null; raster: Render }
export type Drawing = Renderer & {
  result: { pngUrl: string } | { previewUrl: string }
  pixelKey?: string
}

// Named, packed and MCP requests can resolve to the same artwork. Keep only
// completed, public image bytes in the isolate. Links stay request-specific.
const recent = new Map<string, Uint8Array<ArrayBuffer>>()
const budget = 4 * 1024 * 1024
let retained = 0

// A cached render already passed the geometry limits for these exact settings.
// Validate new designs eagerly, even for HEAD and JSON. On a hit, rebuild only
// if the caller actually needs SVG or the other raster format.
export function checkedGeometry(url: string, draw: () => Vector): Vector {
  if (!recent.has("png:" + url) && !recent.has("webp:" + url)) return draw()
  return { svg: () => draw().svg(), raster: format => render(draw(), format) }
}

export async function raster(drawing: Drawing, format: RasterFormat = "png") {
  const { result } = drawing
  const key = format + ":" + (drawing.pixelKey ?? ("pngUrl" in result ? result.pngUrl : result.previewUrl))
  const hit = recent.get(key)
  if (hit) return hit
  const bytes = await render(drawing, format)
  if (bytes.length <= budget && !recent.has(key)) {
    for (const [old, value] of recent) {
      if (recent.size < 128 && retained + bytes.length <= budget) break
      recent.delete(old)
      retained -= value.length
    }
    recent.set(key, bytes)
    retained += bytes.length
  }
  return bytes
}

function render(drawing: Renderer, format: RasterFormat) {
  if (!drawing.svg) return drawing.raster(format)
  return drawing.raster?.(format) ?? vectorImage(drawing.svg(), format, drawing.effects)
}

async function rasterize(svg: string) {
  const { rendererFor } = await import("./resvg")
  const renderer = await rendererFor(svg)
  try {
    const image = renderer.render()
    try {
      const { width, height, pixels } = image
      return { width, height, pixels: new Uint8ClampedArray(pixels) }
    } finally {
      image.free()
    }
  } finally {
    renderer.free()
  }
}

async function vectorImage(svg: string, format: RasterFormat, effects?: BlocksSettings) {
  const { width, height, pixels } = await rasterize(svg)
  if (effects) {
    const w = Math.ceil(width / 2), h = Math.ceil(height / 2)
    const paper = effects.texture ? new Float32Array(w * h) : null
    if (paper) fillPaper(w, h, 0.08, paper, 2)
    applyBlockEffects(pixels, width, height, effects, paper, w)
  }
  return encode(pixels, width, height, format, { grain: !!effects?.grain, flat: !effects })
}

// Render at panel size so clipping a diagonal strip never needs a full-sheet mask.
export async function sheet(input: Options, format: RasterFormat) {
  const [w, h] = sizes[input.size]
  const width = w + 6, height = h + 6
  const pixels = new Uint8ClampedArray(width * height * 4).fill(24)
  for (const [index, style] of styleNames.entries()) {
    const svg = renderSvg({ ...input, style }).replace(`width="${w}" height="${h}"`, `width="${w / 2}" height="${h / 2}"`)
    const panel = await rasterize(svg)
    const x = (index % 2) * (w / 2 + 6)
    const y = Math.floor(index / 2) * (h / 2 + 6)
    const stride = panel.width * 4
    for (let row = 0; row < panel.height; row++) {
      pixels.set(panel.pixels.subarray(row * stride, (row + 1) * stride), ((y + row) * width + x) * 4)
    }
  }
  return encode(pixels, width, height, format, { flat: true })
}
