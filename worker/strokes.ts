import { hexToRgb } from "@/lib/color"
import { forEachStroke } from "@/tools/organic/svg"
import type { PlotterGeometry } from "@/tools/plotter/types"
import type { OrganicGeometry, OrganicSettings } from "@/tools/organic/types"
import { forEachCurve, getContourColorHex } from "@/tools/topo/svg"
import type { TopoGeometry, TopoSettings } from "@/tools/topo/types"
import { encode, type RasterFormat } from "./encode"

// Distance to a segment gives round ends and joins. Visit only its padded
// bounding box and blend a one-pixel band along the boundary.
function surface(width: number, height: number, background: string, inset: number, levels = 0) {
  const bg = hexToRgb(background)!
  const pixels = new Uint8ClampedArray(width * height * 4)
  const words = new Uint32Array(pixels.buffer)
  const ink = new Uint8Array([bg.r, bg.g, bg.b, 0])
  words.fill(new Uint32Array(ink.buffer)[0])
  const touched = levels ? new Uint32Array(width * height) : null
  let count = 0

  function blend(i: number, a: number, r: number, g: number, b: number) {
    pixels[i] += (r - pixels[i]) * a
    pixels[i + 1] += (g - pixels[i + 1]) * a
    pixels[i + 2] += (b - pixels[i + 2]) * a
  }

  function stroke(x: number, y: number, x2: number, y2: number, weight: number, r = 0, g = 0, b = 0) {
    const dx = x2 - x, dy = y2 - y
    const inv = 1 / (dx * dx + dy * dy || 1)
    const radius = weight / 2, outer = radius + .5
    const full = Math.max(0, radius - .5) ** 2
    const left = Math.max(inset, Math.floor(Math.min(x, x2) - radius))
    const right = Math.min(width - inset, Math.ceil(Math.max(x, x2) + radius))
    const top = Math.max(inset, Math.floor(Math.min(y, y2) - radius))
    const bottom = Math.min(height - inset, Math.ceil(Math.max(y, y2) + radius))
    for (let row = top; row < bottom; row++) {
      const v = row + .5 - y
      let i = (row * width + left) * 4
      for (let col = left; col < right; col++, i += 4) {
        const u = col + .5 - x
        const t = Math.max(0, Math.min(1, (u * dx + v * dy) * inv))
        const d2 = (u - t * dx) ** 2 + (v - t * dy) ** 2
        if (d2 >= outer * outer) continue
        const coverage = d2 < full ? 1 : Math.min(weight, outer - Math.sqrt(d2))
        if (touched) {
          // A contour is one stroke. Use the spare alpha byte to accumulate
          // coverage so translucent joins never darken from repeated painting.
          const alpha = Math.round(levels * coverage)
          if (alpha <= pixels[i + 3]) continue
          if (!pixels[i + 3]) touched[count++] = i
          pixels[i + 3] = alpha
        } else {
          blend(i, coverage, r, g, b)
        }
      }
    }
  }

  function flush(color: string, opacity: number) {
    const { r, g, b } = hexToRgb(color)!
    while (count) {
      const i = touched![--count]
      blend(i, pixels[i + 3] * opacity / levels, r, g, b)
      pixels[i + 3] = 0
    }
  }
  return { stroke, flush, encode: (format: RasterFormat, flat = false) => encode(pixels, width, height, format, { flat }) }
}

export function organicImage(geometry: OrganicGeometry, s: OrganicSettings, format: RasterFormat) {
  const canvas = surface(geometry.width, geometry.height, s.bgColor, s.padding)
  forEachStroke(geometry, s, canvas.stroke)
  return canvas.encode(format)
}

export function topoImage({ contours, width, height }: TopoGeometry, s: TopoSettings, format: RasterFormat) {
  // Match a 4×4 sampling grid for regular strokes. Hairlines need finer steps.
  const canvas = surface(width, height, s.bgColor, s.margin, s.strokeWeight < 1 ? 255 : 16)
  for (const { points, level } of contours) {
    let x = Math.round(points[0].x * 100) / 100, y = Math.round(points[0].y * 100) / 100
    function line(u: number, v: number) {
      canvas.stroke(x, y, u, v, s.strokeWeight)
      x = u
      y = v
    }
    if (s.smoothing && points.length > 2) {
      forEachCurve(points, (a, b, c, d, endX, endY) => {
        // For a cubic, the second derivative is linear. Its endpoints bound
        // chord error by max |B''| / (8 * steps²). Target 1/8 pixel.
        const curvature = Math.max(
          Math.hypot(x - 2 * a + c, y - 2 * b + d),
          Math.hypot(a - 2 * c + endX, b - 2 * d + endY),
        )
        const steps = Math.ceil(Math.sqrt(6 * curvature))
        const startX = x, startY = y
        for (let k = 1; k < steps; k++) {
          const t = k / steps, u = 1 - t
          const w0 = u ** 3, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t ** 3
          line(w0 * startX + w1 * a + w2 * c + w3 * endX, w0 * startY + w1 * b + w2 * d + w3 * endY)
        }
        line(endX, endY)
      })
    } else {
      for (let i = 1; i < points.length; i++) {
        line(Math.round(points[i].x * 100) / 100, Math.round(points[i].y * 100) / 100)
      }
    }
    canvas.flush(getContourColorHex(level, s), s.opacity / 100)
  }
  return canvas.encode(format, true)
}

export function plotterImage({ width, height, margin, elements, bgColor }: PlotterGeometry, format: RasterFormat) {
  const canvas = surface(width, height, bgColor, margin, elements[0]?.type === "path" ? 255 : 0)
  for (const el of elements) {
    if (el.type === "shape") {
      const { r, g, b } = hexToRgb(el.color)!
      canvas.stroke(el.x, el.y, el.x, el.y, el.size, r, g, b)
      continue
    }
    const { points, strokeWeight } = el
    const end = points.length - 2
    for (let i = 0; i < end; i += 2) {
      canvas.stroke(points[i], points[i + 1], points[i + 2], points[i + 3], strokeWeight)
    }
    if (el.closed) canvas.stroke(points[end], points[end + 1], points[0], points[1], strokeWeight)
    canvas.flush(el.color, 1)
  }
  return canvas.encode(format)
}
