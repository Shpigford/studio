import { seededRandom } from "@/lib/math"
import type { DitherSettings } from './types'
import { hexToRgb } from "@/lib/color"

// ============================================================
// Bayer matrices
// ============================================================

const BAYER: Record<number, number[][]> = {
  2: [
    [0, 2],
    [3, 1],
  ],
  4: [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ],
  8: (() => {
    const b4 = [
      [0, 8, 2, 10],
      [12, 4, 14, 6],
      [3, 11, 1, 9],
      [15, 7, 13, 5],
    ]
    const m = Array.from({ length: 8 }, () => new Array<number>(8))
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const bx = x % 4,
          by = y % 4
        const quad = (y < 4 ? 0 : 2) + (x < 4 ? 0 : 1)
        const offsets = [0, 2, 3, 1]
        m[y][x] = 4 * b4[by][bx] + offsets[quad]
      }
    }
    return m
  })(),
}

const BAYER_NORM: Record<number, number[][]> = {}
for (const [size, matrix] of Object.entries(BAYER)) {
  const n = parseInt(size)
  const max = n * n
  BAYER_NORM[n] = matrix.map((row) => row.map((v) => (v + 0.5) / max))
}

// ============================================================
// Pattern thresholds
// ============================================================

function getPatternThreshold(
  pattern: string,
  x: number,
  y: number,
  cellSize: number,
): number {
  const nx = (x % cellSize) / cellSize
  const ny = (y % cellSize) / cellSize
  const cx = 0.5,
    cy = 0.5

  switch (pattern) {
    case "halftone": {
      const dx = nx - cx,
        dy = ny - cy
      return Math.sqrt(dx * dx + dy * dy) * 1.414
    }
    case "lines":
      return ny
    case "crosses": {
      const distX = Math.abs(nx - cx)
      const distY = Math.abs(ny - cy)
      return Math.min(distX, distY) * 2
    }
    case "dots": {
      const dx = nx - cx,
        dy = ny - cy
      return Math.sqrt(dx * dx + dy * dy) * 1.414
    }
    case "grid": {
      const distX = Math.abs(nx - cx)
      const distY = Math.abs(ny - cy)
      return Math.max(distX, distY) * 2
    }
    case "scales": {
      const sx = (nx * 2) % 1
      const sy = (ny * 2) % 1
      const dx = sx - 0.5,
        dy = sy - 0.5
      return Math.sqrt(dx * dx + dy * dy) * 1.414
    }
    default:
      return 0.5
  }
}

// ============================================================
// Gradient generation
// ============================================================

function pseudoNoise(x: number, y: number): number {
  let n = x * 374761393 + y * 668265263
  n = (n ^ (n >> 13)) * 1274126177
  n = n ^ (n >> 16)
  return (n & 0x7fffffff) / 0x7fffffff
}

export function generateGradientGrid(
  type: string,
  size: number,
  cellSize: number,
  height: number,
  angle: number,
  gradientSeed?: number,
): { grid: Float64Array[]; cols: number; rows: number } {
  const cols = Math.ceil(size / cellSize)
  const rows = Math.ceil((height || size) / cellSize)
  const angleRad = ((angle || 0) * Math.PI) / 180

  // Keep the original centered radial gradient for unseeded browser designs.
  const random = type === "radial" && gradientSeed !== undefined ? seededRandom(gradientSeed) : null
  const centerX = random ? .25 + random() * .5 : .5
  const centerY = random ? .25 + random() * .5 : .5
  const grid = new Array<Float64Array>(rows)
  for (let gy = 0; gy < rows; gy++) {
    grid[gy] = new Float64Array(cols)
    for (let gx = 0; gx < cols; gx++) {
      const nx = gx / (cols - 1 || 1)
      const ny = gy / (rows - 1 || 1)

      let lum: number
      switch (type) {
        case "linear": {
          const raw = nx * Math.cos(angleRad) + ny * Math.sin(angleRad)
          const maxProj =
            Math.abs(Math.cos(angleRad)) + Math.abs(Math.sin(angleRad))
          lum = maxProj > 0 ? raw / maxProj : 0
          break
        }
        case "radial": {
          const dx = nx - centerX,
            dy = ny - centerY
          lum = Math.min(1, Math.sqrt(dx * dx + dy * dy) * 2)
          break
        }
        case "conic": {
          const a = Math.atan2(ny - 0.5, nx - 0.5) + angleRad
          lum = ((a + Math.PI) % (2 * Math.PI)) / (2 * Math.PI)
          break
        }
        case "noise":
          lum = pseudoNoise(gx + (gradientSeed ?? 0), gy)
          break
        default:
          lum = nx
      }
      grid[gy][gx] = lum
    }
  }

  return { grid, cols, rows }
}

// ============================================================
// Dithering core
// ============================================================

export function buildEngineSettings(s: DitherSettings): EngineSettings {
  const totalWeight = s.colors.reduce((sum, c) => sum + c.weight, 0)
  const percentages = s.colors.map((c) => (c.weight / totalWeight) * 100)
  const palette = s.colors.map((c) => c.color)
  return {
    pattern: s.pattern,
    mode: s.ditherMode,
    style: s.ditherStyle,
    shape: s.shapeType,
    cellSize: s.cellSize,
    angle: s.angle,
    scale: s.scale,
    offsetX: s.offsetX,
    offsetY: s.offsetY,
    palette,
    percentages,
  }
}

export type EngineSettings = {
  pattern: string
  mode: string
  style: string
  shape: string
  cellSize: number
  angle: number
  scale: number
  offsetX: number
  offsetY: number
  palette: string[]
  percentages: number[]
}

// Stream the same cells to the screen and SVG without a second grid of objects.
export function forEachCell(
  luminanceGrid: ArrayLike<number>[],
  cols: number,
  rows: number,
  settings: EngineSettings,
  visit: (x: number, y: number, color: number, size: number) => void,
): void {
  const { pattern, mode, style, cellSize, angle, percentages } = settings
  const matrix = pattern.startsWith("bayer") ? BAYER_NORM[Number(pattern.slice(5))] : undefined
  const period = Math.max(2, Math.floor(cellSize / 2))
  const angleRad = (angle * Math.PI) / 180
  const cos = Math.cos(angleRad), sin = Math.sin(angleRad)
  const centerX = 0.5 + settings.offsetX / 100
  const centerY = 0.5 + settings.offsetY / 100
  let sum = 0
  const cuts = percentages.map(weight => (sum += weight) / 100)

  for (let y = 0; y < rows; y++) {
    const ny = y / rows
    const thresholds = matrix?.[y % matrix.length]
    for (let x = 0; x < cols; x++) {
      let brightness = luminanceGrid[y][x]
      const nx = x / cols
      if (mode === "linear") {
        const gradient = nx * cos + ny * sin
        brightness = Math.max(0, Math.min(1, brightness * 0.7 + gradient * 0.3))
      } else if (mode === "radial") {
        const dx = nx - centerX
        const dy = ny - centerY
        const dist = Math.sqrt(dx * dx + dy * dy) * (settings.scale / 100) * 2
        brightness = Math.max(0, Math.min(1, brightness * 0.7 + dist * 0.3))
      }

      let size = 1
      if (style === "scaled") {
        size = 1 - brightness
      } else {
        const threshold = thresholds
          ? thresholds[x % thresholds.length]
          : getPatternThreshold(pattern, x, y, period)
        brightness = Math.max(0, Math.min(1, brightness + (threshold - 0.5) * 0.5))
      }

      let color = cuts.length - 1
      for (let i = 0; i < cuts.length - 1; i++) {
        if (brightness <= cuts[i]) {
          color = i
          break
        }
      }
      visit(x, y, color, size)
    }
  }
}

// ============================================================
// Image processing
// ============================================================

export function readImagePixels(image: HTMLImageElement): ImageData {
  const { width, height } = image
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")!
  ctx.drawImage(image, 0, 0)
  return ctx.getImageData(0, 0, width, height)
}

export function processImageToGrid(
  { width, height, data }: ImageData,
  cellSize: number,
): { grid: Float64Array[]; cols: number; rows: number } {
  const cols = Math.ceil(width / cellSize)
  const rows = Math.ceil(height / cellSize)

  const grid = new Array<Float64Array>(rows)
  for (let gy = 0; gy < rows; gy++) {
    grid[gy] = new Float64Array(cols)
    for (let gx = 0; gx < cols; gx++) {
      let totalLum = 0
      let count = 0
      const startX = gx * cellSize
      const startY = gy * cellSize
      const endX = Math.min(startX + cellSize, width)
      const endY = Math.min(startY + cellSize, height)

      for (let py = startY; py < endY; py++) {
        for (let px = startX; px < endX; px++) {
          const i = (py * width + px) * 4
          const lum =
            (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255
          totalLum += lum
          count++
        }
      }
      grid[gy][gx] = count > 0 ? totalLum / count : 0
    }
  }

  return { grid, cols, rows }
}

// ============================================================
// Canvas rendering
// ============================================================

function drawShape(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  shape: string,
  cx: number,
  cy: number,
  cellSize: number,
  sizeFactor: number,
): void {
  const half = (cellSize / 2) * sizeFactor
  if (half < 0.5) return

  switch (shape) {
    case "circle":
      ctx.beginPath()
      ctx.arc(cx, cy, half, 0, Math.PI * 2)
      ctx.fill()
      break
    case "square":
      ctx.fillRect(cx - half, cy - half, half * 2, half * 2)
      break
    case "diamond":
      ctx.beginPath()
      ctx.moveTo(cx, cy - half)
      ctx.lineTo(cx + half, cy)
      ctx.lineTo(cx, cy + half)
      ctx.lineTo(cx - half, cy)
      ctx.closePath()
      ctx.fill()
      break
  }
}

// Dense threshold grids repeat one identical stamp per ink. Rasterize a
// single strip, including the opaque background behind antialiased edges.
function renderStamps(
  ctx: CanvasRenderingContext2D, grid: ArrayLike<number>[], cols: number, rows: number,
  settings: EngineSettings,
) {
  const { palette, shape, cellSize: size } = settings
  const strip = new OffscreenCanvas(size, size * palette.length)
  const pen = strip.getContext("2d")
  if (!pen) return false
  pen.fillStyle = palette[palette.length - 1]
  pen.fillRect(0, 0, strip.width, strip.height)
  for (let i = 0; i < palette.length - 1; i++) {
    pen.fillStyle = palette[i]
    drawShape(pen, shape, size / 2, size * (i + 0.5), size, 1)
  }
  const stamps = new Uint32Array(pen.getImageData(0, 0, strip.width, strip.height).data.buffer)
  const width = cols * size
  const image = ctx.createImageData(width, rows * size)
  const pixels = new Uint32Array(image.data.buffer)
  forEachCell(grid, cols, rows, settings, (x, y, color) => {
    let source = color * size * size
    let dest = (y * width + x) * size
    for (let row = 0; row < size; row++, dest += width) {
      for (let col = 0; col < size; col++) pixels[dest + col] = stamps[source++]
    }
  })
  ctx.putImageData(image, 0, 0)
  return true
}

export function renderDither(
  ctx: CanvasRenderingContext2D,
  grid: ArrayLike<number>[],
  cols: number,
  rows: number,
  settings: EngineSettings,
): void {
  const { cellSize, palette, style, shape } = settings
  const width = cols * cellSize
  const height = rows * cellSize

  const fixed = style === "threshold" && Number.isInteger(cellSize) && typeof OffscreenCanvas !== "undefined"
  // With larger shapes the extra full-canvas pixel upload outweighs path setup.
  if (fixed && (shape === "circle" || shape === "diamond") && cellSize <= 4 &&
      cols * rows >= 16384 && renderStamps(ctx, grid, cols, rows, settings)) return

  if (fixed && shape === "square") {
    const colors = palette.map(hexToRgb)
    if (colors.every(color => color !== null)) {
      // Pack in native byte order. Upload one pixel per cell and let the
      // canvas scale it by an integer factor without filtering.
      const rgba = new Uint8Array(colors.flatMap(({ r, g, b }) => [r, g, b, 255]))
      const inks = new Uint32Array(rgba.buffer)
      const cells = new OffscreenCanvas(cols, rows)
      const cellContext = cells.getContext("2d")!
      const image = cellContext.createImageData(cols, rows)
      const pixels = new Uint32Array(image.data.buffer)
      forEachCell(grid, cols, rows, settings, (x, y, color) => {
        pixels[y * cols + x] = inks[color]
      })
      cellContext.putImageData(image, 0, 0)
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(cells, 0, 0, width, height)
      return
    }
  }

  ctx.fillStyle = palette[palette.length - 1]
  ctx.fillRect(0, 0, width, height)
  forEachCell(grid, cols, rows, settings, (x, y, color, size) => {
    if (color === palette.length - 1 || size < 0.01) return
    ctx.fillStyle = palette[color]
    drawShape(ctx, shape, (x + 0.5) * cellSize, (y + 0.5) * cellSize, cellSize, size)
  })
}
