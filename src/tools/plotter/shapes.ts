import type { DrawingMath } from '@/lib/drawing-math'
import type p5 from 'p5'
import type { PlotterSettings, PlotterPoint as Point } from './types'
import type { createBrushes, ExportStyle } from './brushes'

export function createShapes(p: DrawingMath, brushes: ReturnType<typeof createBrushes>, paint?: p5) {
  const { drawSimpleShape, renderBrushPath, pushShapePrimitive, renderTaperedPath } = brushes
  return drawShape

  function drawShape(s: PlotterSettings, x: number, y: number, size: number, color: string) {
    const hasOrganic = s.wobble > 0 || s.roughness > 0
    if (!hasOrganic && (s.shapeType === 'circle' || s.shapeType === 'diamond')) {
      pushShapePrimitive(s.shapeType, x, y, size, color, s.rotation, s.filled, s.strokeWeight)
      drawSimpleShape(s.shapeType, x, y, size, (s.rotation * Math.PI) / 180, color, s.filled, s.strokeWeight)
      return
    }

    paint?.push()
    paint?.translate(x, y)
    paint?.rotate((s.rotation * Math.PI) / 180)
    brushes.setTransform({ tx: x, ty: y, rot: s.rotation })

    const exportFilled = s.filled && s.shapeType !== 'line' && s.shapeType !== 'cross' && s.shapeType !== 'ring'
    const exportStyle: ExportStyle = { color, filled: exportFilled }

    if (s.filled) {
      paint?.fill(color)
      paint?.noStroke()
    } else {
      paint?.noFill()
      paint?.stroke(color)
      paint?.strokeWeight(s.strokeWeight)
    }

    // For non-organic shapes, push a shape primitive for SVG export
    if (!hasOrganic) {
      pushShapePrimitive(s.shapeType, 0, 0, size, color, 0, exportFilled, s.strokeWeight)
    }
    // Organic shapes go through renderBrushPath which pushes path primitives

    switch (s.shapeType) {
      case 'circle':
        drawOrganicEllipse(s, 0, 0, size, size, x, y, exportStyle)
        break
      case 'square':
        if (hasOrganic) drawOrganicRect(s, 0, 0, size, size, x, y, exportStyle)
        else { paint?.rectMode(paint.CENTER); paint?.rect(0, 0, size, size) }
        break
      case 'line':
        paint?.stroke(color)
        paint?.strokeWeight(s.strokeWeight)
        if (hasOrganic) drawOrganicLine(s, -size / 2, 0, size / 2, 0, x, y, { color, filled: false })
        else paint?.line(-size / 2, 0, size / 2, 0)
        break
      case 'cross':
        paint?.stroke(color)
        paint?.strokeWeight(s.strokeWeight)
        if (hasOrganic) {
          drawOrganicLine(s, -size / 2, 0, size / 2, 0, x, y, { color, filled: false })
          drawOrganicLine(s, 0, -size / 2, 0, size / 2, x, y + 1000, { color, filled: false })
        } else {
          paint?.line(-size / 2, 0, size / 2, 0)
          paint?.line(0, -size / 2, 0, size / 2)
        }
        break
      case 'ring':
        paint?.noFill()
        paint?.stroke(color)
        paint?.strokeWeight(s.strokeWeight)
        if (hasOrganic) drawOrganicEllipse(s, 0, 0, size, size, x, y, { color, filled: false })
        else paint?.ellipse(0, 0, size, size)
        break
      case 'diamond':
        drawOrganicPolygon(s, [
          { x: 0, y: -size / 2 },
          { x: size / 2, y: 0 },
          { x: 0, y: size / 2 },
          { x: -size / 2, y: 0 },
        ], x, y, exportStyle)
        break
    }

    brushes.setTransform(null)
    paint?.pop()
  }

  // ── Organic Helpers ──

  function applyWobble(s: PlotterSettings, px: number, py: number, seedX: number, seedY: number): Point {
    let offsetX = 0
    let offsetY = 0

    if (s.wobble > 0) {
      const ws = 0.1
      offsetX += (p.noise(px * ws + seedX, py * ws) - 0.5) * s.wobble * 10
      offsetY += (p.noise(px * ws, py * ws + seedY) - 0.5) * s.wobble * 10
    }

    if (s.roughness > 0) {
      offsetX += (p.random() - 0.5) * s.roughness * 3
      offsetY += (p.random() - 0.5) * s.roughness * 3
    }

    return { x: px + offsetX, y: py + offsetY }
  }

  function drawOrganicEllipse(
    s: PlotterSettings,
    cx: number,
    cy: number,
    w: number,
    h: number,
    seedX: number,
    seedY: number,
    style: ExportStyle,
  ) {
    const segments = Math.max(12, Math.floor(Math.max(w, h) * 0.8))
    const points: Point[] = []
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * p.TWO_PI
      const px = cx + Math.cos(angle) * w / 2
      const py = cy + Math.sin(angle) * h / 2
      points.push(applyWobble(s, px, py, seedX + i * 0.1, seedY + i * 0.1))
    }
    renderBrushPath(s, points, true, style)
  }

  function drawOrganicRect(
    s: PlotterSettings,
    cx: number,
    cy: number,
    w: number,
    h: number,
    seedX: number,
    seedY: number,
    style: ExportStyle,
  ) {
    const segs = Math.max(4, Math.floor(Math.max(w, h) * 0.2))
    const points: Point[] = []

    for (let i = 0; i <= segs; i++) {
      const t = i / segs
      points.push(applyWobble(s, cx - w / 2 + t * w, cy - h / 2, seedX, seedY))
    }
    for (let i = 1; i <= segs; i++) {
      const t = i / segs
      points.push(applyWobble(s, cx + w / 2, cy - h / 2 + t * h, seedX + 100, seedY))
    }
    for (let i = 1; i <= segs; i++) {
      const t = i / segs
      points.push(applyWobble(s, cx + w / 2 - t * w, cy + h / 2, seedX + 200, seedY))
    }
    for (let i = 1; i < segs; i++) {
      const t = i / segs
      points.push(applyWobble(s, cx - w / 2, cy + h / 2 - t * h, seedX + 300, seedY))
    }

    renderBrushPath(s, points, true, style)
  }

  function drawOrganicLine(
    s: PlotterSettings,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    seedX: number,
    seedY: number,
    style: ExportStyle,
  ) {
    const d = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
    const segments = Math.max(4, Math.floor(d * 0.3))
    const points: Point[] = []

    for (let i = 0; i <= segments; i++) {
      const t = i / segments
      const px = x1 + (x2 - x1) * t
      const py = y1 + (y2 - y1) * t
      points.push(applyWobble(s, px, py, seedX + i * 0.2, seedY + i * 0.2))
    }

    if (s.brushType === 'normal' && s.strokeTaper > 0) {
      renderTaperedPath(s, points, style)
    } else {
      renderBrushPath(s, points, false, style)
    }
  }

  function drawOrganicPolygon(
    s: PlotterSettings,
    inputPoints: Point[],
    seedX: number,
    seedY: number,
    style: ExportStyle,
  ) {
    const segs = Math.max(3, Math.floor(s.wobble + s.roughness) + 2)
    const points: Point[] = []

    for (let i = 0; i < inputPoints.length; i++) {
      const p1 = inputPoints[i]
      const p2 = inputPoints[(i + 1) % inputPoints.length]

      for (let j = 0; j < segs; j++) {
        const t = j / segs
        const px = p1.x + (p2.x - p1.x) * t
        const py = p1.y + (p2.y - p1.y) * t
        points.push(applyWobble(s, px, py, seedX + i * 50 + j * 0.2, seedY + i * 50))
      }
    }

    renderBrushPath(s, points, true, style)
  }
}
