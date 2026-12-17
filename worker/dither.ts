import { hexToRgb } from "@/lib/color"
import { buildEngineSettings, forEachCell, generateGradientGrid, type EngineSettings } from "@/tools/dither/engine"
import type { DitherSettings } from "@/tools/dither/types"
import { encode, encodeRows, type RasterFormat } from "./encode"

type Grid = ReturnType<typeof generateGradientGrid>

// A square threshold cell is one solid ink. Write just its first scanline.
// PNG Up with all-zero deltas repeats it for the remaining rows.
function squareRows({ grid, cols, rows }: Grid, settings: EngineSettings) {
  const size = settings.cellSize
  const inks = settings.palette.map(hex => {
    const { r, g, b } = hexToRgb(hex)!
    const strip = new Uint8Array(size * 3)
    for (let i = 0; i < strip.length; i += 3) {
      strip[i] = r
      strip[i + 1] = g
      strip[i + 2] = b
    }
    return strip
  })
  const stride = cols * size * 3 + 1
  const raw = new Uint8Array(stride * rows * size)
  for (let y = 0; y < rows * size; y++) if (y % size) raw[y * stride] = 2
  forEachCell(grid, cols, rows, settings, (x, y, color) => {
    raw.set(inks[color], y * size * stride + 1 + x * size * 3)
  })
  return raw
}

// Marks never overlap their cell. Composite directly against the last ink.
function markRows({ grid, cols, rows }: Grid, settings: EngineSettings) {
  const size = settings.cellSize
  const palette = settings.palette.map(hex => hexToRgb(hex)!)
  const bg = palette[palette.length - 1]
  const stride = cols * size * 3 + 1
  const raw = new Uint8ClampedArray(stride * rows * size)
  forEachCell(grid, cols, rows, settings, (x, y, color, factor) => {
    const radius = factor < .01 ? 0 : Math.round(size * factor * 50) / 100
    const ink = palette[color]
    for (let j = 0; j < size; j++) {
      const dy = Math.abs(j + .5 - size / 2)
      let i = (y * size + j) * stride + x * size * 3 + 1
      for (let k = 0; k < size; k++) {
        const dx = Math.abs(k + .5 - size / 2)
        let a = 0
        if (radius > 0 && ink !== bg) {
          if (radius <= .5 && settings.shape !== "square") {
            // A tiny mark lies in one central pixel or four equal quarters.
            const area = (settings.shape === "circle" ? Math.PI : 2) * radius * radius
            if (dx <= .5 && dy <= .5) a = size % 2 ? area : area / 4
          } else if (settings.shape === "circle") {
            a = Math.min(1, Math.max(0, radius + .5 - Math.sqrt(dx * dx + dy * dy)))
          } else if (settings.shape === "diamond") {
            const d = Math.min(1, Math.max(-1, radius - dx - dy))
            a = d > 0 ? 1 - (1 - d) ** 2 / 2 : (1 + d) ** 2 / 2
          } else {
            a = Math.min(1, 2 * radius, Math.max(0, radius + .5 - dx))
              * Math.min(1, 2 * radius, Math.max(0, radius + .5 - dy))
          }
        }
        raw[i++] = bg.r + (ink.r - bg.r) * a
        raw[i++] = bg.g + (ink.g - bg.g) * a
        raw[i++] = bg.b + (ink.b - bg.b) * a
      }
    }
  })
  return new Uint8Array(raw.buffer)
}

export function drawDither(s: DitherSettings, width: number, height: number) {
  // Flare maps 100,000 seeds to 360 angles. Offsets, angle and scale of the
  // radial/linear overlay have no effect in image mode.
  const settings = buildEngineSettings(s)
  const pixelKey = JSON.stringify([width, height, s.cellSize, s.pattern, s.colors, s.shapeType, s.ditherStyle,
    s.gradientType, s.gradientAngle, s.gradientSeed, s.ditherMode,
    s.ditherMode === "image" ? null : [s.offsetX, s.offsetY, s.scale, s.angle]])
  async function raster(format: RasterFormat) {
    const source = generateGradientGrid(s.gradientType, width, s.cellSize, height, s.gradientAngle, s.gradientSeed)
    const rows = s.shapeType === "square" && s.ditherStyle === "threshold" ? squareRows : markRows
    const raw = rows(source, settings)
    if (format === "png") return encodeRows(raw, width, height)

    // Expand the same RGB marks for WebP. An Up row repeats the entire row above.
    const pixels = new Uint8ClampedArray(width * height * 4)
    const stride = width * 4
    for (let y = 0; y < height; y++) {
      let i = y * (3 * width + 1), j = y * stride
      if (raw[i++] === 2) {
        pixels.copyWithin(j, j - stride, j)
        continue
      }
      for (let x = 0; x < width; x++, j += 4) {
        pixels[j] = raw[i++]
        pixels[j + 1] = raw[i++]
        pixels[j + 2] = raw[i++]
      }
    }
    return encode(pixels, width, height, format, { flat: rows === squareRows })
  }
  return { pixelKey, raster }
}
