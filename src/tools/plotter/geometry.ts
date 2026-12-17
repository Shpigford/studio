import type { DrawingMath } from '@/lib/drawing-math'
import type p5 from 'p5'
import type { PlotterSettings, PlotterPoint as Point } from './types'
import { createBrushes } from './brushes'
import { createShapes } from './shapes'

export function plotterGeometry(p: DrawingMath, s: PlotterSettings, paint?: p5) {
  const brushes = createBrushes(p, paint)
  const { renderBrushPath, elements } = brushes
  const drawShape = createShapes(p, brushes, paint)
  switch (s.patternType) {
    case 'dotGrid':
      drawDotGrid(s)
      break
    case 'flowField':
      drawFlowField(s)
      break
    case 'concentric':
      drawConcentric(s)
      break
    case 'waves':
      drawWaves(s)
      break
    case 'hatching':
      drawHatching(s)
      break
    case 'geometric':
      drawGeometric(s)
      break
  }
  return { elements, bgColor: s.bgColor, width: p.width, height: p.height, margin: s.margin }

  // ── Pattern: Dot Grid ──

  function drawDotGrid(s: PlotterSettings) {
    const cols = s.columns
    const rows = s.rows
    const margin = s.margin
    const colors = s.colors
    if (colors.length === 0) return

    const cellW = (p.width - margin * 2) / cols
    const cellH = (p.height - margin * 2) / rows

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        let x = margin + col * cellW + cellW / 2
        let y = margin + row * cellH + cellH / 2

        if (s.jitter > 0) {
          x += (p.random() - 0.5) * cellW * s.jitter
          y += (p.random() - 0.5) * cellH * s.jitter
        }

        const n = p.noise(x * s.noiseScale, y * s.noiseScale)
        const size = p.map(
          Math.pow(n, 1 / s.noiseIntensity),
          0, 1,
          s.minSize, s.maxSize
        )

        const colorIndex = Math.min(Math.floor(n * colors.length), colors.length - 1)
        drawShape(s, x, y, size, colors[colorIndex])
      }
    }
  }

  // ── Pattern: Flow Field ──

  function drawFlowField(s: PlotterSettings) {
    const margin = s.margin
    const colors = s.colors
    if (colors.length === 0) return

    paint?.strokeWeight(s.strokeWeight)
    paint?.noFill()

    for (let i = 0; i < s.flowField.lineCount; i++) {
      let x = p.random(margin, p.width - margin)
      let y = p.random(margin, p.height - margin)

      const startNoise = p.noise(x * s.noiseScale * 0.5, y * s.noiseScale * 0.5)
      const colorIndex = Math.min(Math.floor(startNoise * colors.length), colors.length - 1)
      paint?.stroke(colors[colorIndex])

      const points: Point[] = []
      for (let j = 0; j < s.flowField.steps; j++) {
        points.push({ x, y })

        const angle = p.noise(x * s.noiseScale, y * s.noiseScale) * p.TWO_PI * 2 * s.noiseIntensity
        x += Math.cos(angle) * s.flowField.stepLength
        y += Math.sin(angle) * s.flowField.stepLength

        if (x < margin || x > p.width - margin || y < margin || y > p.height - margin) break
      }

      if (points.length > 1) {
        renderBrushPath(s, points, false, { color: colors[colorIndex], filled: false })
      }
    }
  }

  // ── Pattern: Concentric ──

  function drawConcentric(s: PlotterSettings) {
    const centerX = p.width / 2
    const centerY = p.height / 2
    const maxRadius = Math.min(p.width, p.height) / 2 - s.margin
    const colors = s.colors
    if (colors.length === 0) return

    paint?.noFill()
    paint?.strokeWeight(s.strokeWeight)

    for (let i = 0; i < s.concentric.count; i++) {
      const baseRadius = (i + 1) * s.concentric.spacing
      if (baseRadius > maxRadius) break

      const colorIndex = i % colors.length
      paint?.stroke(colors[colorIndex])

      const points: Point[] = []
      for (let angle = 0; angle < p.TWO_PI; angle += 0.02) {
        const noiseVal = p.noise(
          Math.cos(angle) * s.noiseScale * 50 + i * 0.1,
          Math.sin(angle) * s.noiseScale * 50 + i * 0.1
        )
        const distortion = (noiseVal - 0.5) * s.noiseIntensity * 50
        const r = baseRadius + distortion
        points.push({
          x: centerX + Math.cos(angle) * r,
          y: centerY + Math.sin(angle) * r,
        })
      }

      renderBrushPath(s, points, true, { color: colors[colorIndex], filled: false })
    }
  }

  // ── Pattern: Waves ──

  function drawWaves(s: PlotterSettings) {
    const margin = s.margin
    const colors = s.colors
    if (colors.length === 0) return

    paint?.noFill()
    paint?.strokeWeight(s.strokeWeight)

    const spacing = (p.height - margin * 2) / s.waves.count

    for (let i = 0; i < s.waves.count; i++) {
      const baseY = margin + i * spacing + spacing / 2
      const colorIndex = i % colors.length
      paint?.stroke(colors[colorIndex])

      const points: Point[] = []
      for (let x = margin; x <= p.width - margin; x += 2) {
        const noiseVal = p.noise(x * s.noiseScale, i * 0.5)
        const wave = Math.sin(x * s.waves.frequency + i * 0.5) * s.waves.amplitude
        const noiseOffset = (noiseVal - 0.5) * s.noiseIntensity * 30
        points.push({ x, y: baseY + wave + noiseOffset })
      }

      renderBrushPath(s, points, false, { color: colors[colorIndex], filled: false })
    }
  }

  // ── Pattern: Hatching ──

  function drawHatching(s: PlotterSettings) {
    const colors = s.colors
    if (colors.length === 0) return

    paint?.strokeWeight(s.strokeWeight)

    const angleRad = (s.hatching.angle * Math.PI) / 180
    drawHatchLines(s, angleRad, s.hatching.spacing, colors)

    if (s.hatching.crossHatch) {
      drawHatchLines(s, angleRad + p.HALF_PI, s.hatching.spacing, colors)
    }
  }

  function drawHatchLines(s: PlotterSettings, angleRad: number, spacing: number, colors: string[]) {
    const margin = s.margin
    const diagonal = Math.sqrt(p.width * p.width + p.height * p.height)
    const numLines = Math.ceil(diagonal / spacing)

    paint?.noFill()

    for (let i = -numLines; i < numLines; i++) {
      const lineNoise = p.noise(i * 0.1, s.seed * 0.01)
      if (lineNoise < 0.3 * (1 - s.noiseIntensity)) continue

      const colorIndex = Math.min(Math.floor(lineNoise * colors.length), colors.length - 1)
      paint?.stroke(colors[colorIndex])

      const offset = i * spacing
      const cx = p.width / 2
      const cy = p.height / 2

      const perpX = Math.cos(angleRad + p.HALF_PI)
      const perpY = Math.sin(angleRad + p.HALF_PI)
      const dirX = Math.cos(angleRad)
      const dirY = Math.sin(angleRad)

      const startX = cx + perpX * offset - dirX * diagonal
      const startY = cy + perpY * offset - dirY * diagonal
      const endX = cx + perpX * offset + dirX * diagonal
      const endY = cy + perpY * offset + dirY * diagonal

      const clipped = clipLineToRect(
        startX, startY, endX, endY,
        margin, margin, p.width - margin, p.height - margin
      )

      if (clipped) {
        renderBrushPath(s, [
          { x: clipped.x1, y: clipped.y1 },
          { x: clipped.x2, y: clipped.y2 },
        ], false, { color: colors[colorIndex], filled: false })
      }
    }
  }

  // ── Pattern: Geometric ──

  function drawGeometric(s: PlotterSettings) {
    const margin = s.margin
    const size = s.geometric.size
    const colors = s.colors
    if (colors.length === 0) return

    paint?.strokeWeight(s.strokeWeight)

    switch (s.geometric.shape) {
      case 'hexagon':
        drawHexGrid(s, margin, size, colors)
        break
      case 'triangle':
        drawTriGrid(s, margin, size, colors)
        break
      case 'square':
        drawSquareGrid(s, margin, size, colors)
        break
    }
  }

  function drawHexGrid(s: PlotterSettings, margin: number, size: number, colors: string[]) {
    const h = size * Math.sqrt(3)
    const cols = Math.ceil((p.width - margin * 2) / (size * 1.5)) + 1
    const rows = Math.ceil((p.height - margin * 2) / h) + 1
    const shapeSize = size * 0.9
    const half = shapeSize / 2

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = margin + col * size * 1.5
        const y = margin + row * h + (col % 2 === 1 ? h / 2 : 0)

        if (x - half < margin || x + half > p.width - margin) continue
        if (y - half < margin || y + half > p.height - margin) continue

        const n = p.noise(x * s.noiseScale, y * s.noiseScale)
        if (n < 0.2 * (1 - s.noiseIntensity)) continue

        const ci = Math.min(Math.floor(n * colors.length), colors.length - 1)
        drawShape(s, x, y, shapeSize, colors[ci])
      }
    }
  }

  function drawTriGrid(s: PlotterSettings, margin: number, size: number, colors: string[]) {
    const h = size * Math.sqrt(3) / 2
    const cols = Math.ceil((p.width - margin * 2) / size) + 1
    const rows = Math.ceil((p.height - margin * 2) / h) + 1
    const shapeSize = size * 0.9
    const half = shapeSize / 2

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = margin + col * size + (row % 2 === 1 ? size / 2 : 0)
        const y = margin + row * h

        if (x - half < margin || x + half > p.width - margin) continue
        if (y - half < margin || y + half > p.height - margin) continue

        const n = p.noise(x * s.noiseScale, y * s.noiseScale)
        if (n < 0.2 * (1 - s.noiseIntensity)) continue

        const ci = Math.min(Math.floor(n * colors.length), colors.length - 1)
        drawShape(s, x, y, shapeSize, colors[ci])
      }
    }
  }

  function drawSquareGrid(s: PlotterSettings, margin: number, size: number, colors: string[]) {
    const cols = Math.ceil((p.width - margin * 2) / size)
    const rows = Math.ceil((p.height - margin * 2) / size)
    const shapeSize = size * 0.85
    const half = shapeSize / 2

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = margin + col * size + size / 2
        const y = margin + row * size + size / 2

        if (x - half < margin || x + half > p.width - margin) continue
        if (y - half < margin || y + half > p.height - margin) continue

        const n = p.noise(x * s.noiseScale, y * s.noiseScale)
        if (n < 0.2 * (1 - s.noiseIntensity)) continue

        const ci = Math.min(Math.floor(n * colors.length), colors.length - 1)
        drawShape(s, x, y, shapeSize, colors[ci])
      }
    }
  }

  function clipLineToRect(
    x1: number, y1: number, x2: number, y2: number,
    left: number, top: number, right: number, bottom: number
  ): { x1: number; y1: number; x2: number; y2: number } | null {
    const INSIDE = 0, LEFT = 1, RIGHT = 2, BOTTOM = 4, TOP = 8

    function computeCode(x: number, y: number): number {
      let code = INSIDE
      if (x < left) code |= LEFT
      else if (x > right) code |= RIGHT
      if (y < top) code |= TOP
      else if (y > bottom) code |= BOTTOM
      return code
    }

    let code1 = computeCode(x1, y1)
    let code2 = computeCode(x2, y2)

    while (true) {
      if (!(code1 | code2)) {
        return { x1, y1, x2, y2 }
      } else if (code1 & code2) {
        return null
      } else {
        let x = 0, y = 0
        const codeOut = code1 ? code1 : code2

        if (codeOut & TOP) {
          x = x1 + (x2 - x1) * (top - y1) / (y2 - y1)
          y = top
        } else if (codeOut & BOTTOM) {
          x = x1 + (x2 - x1) * (bottom - y1) / (y2 - y1)
          y = bottom
        } else if (codeOut & RIGHT) {
          y = y1 + (y2 - y1) * (right - x1) / (x2 - x1)
          x = right
        } else if (codeOut & LEFT) {
          y = y1 + (y2 - y1) * (left - x1) / (x2 - x1)
          x = left
        }

        if (codeOut === code1) {
          x1 = x; y1 = y
          code1 = computeCode(x1, y1)
        } else {
          x2 = x; y2 = y
          code2 = computeCode(x2, y2)
        }
      }
    }
  }
}
