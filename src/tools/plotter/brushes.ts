import type { DrawingMath } from '@/lib/drawing-math'
import type p5 from 'p5'
import type { PlotterSettings, PlotterPoint as Point } from './types'
import type { PlotterPathPrimitive, PlotterPrimitiveShapeType, PlotterShapePrimitive } from './types'

export type ExportStyle = { color: string; filled: boolean }

export function createBrushes(p: DrawingMath, paint?: p5) {
  let pointCount = 0
  function reserve(points: number) {
    if (paint) return
    pointCount += points
    if (svgElements.length >= 16000 || pointCount > 80000) {
      throw new RangeError('Too many strokes. Reduce density or increase spacing.')
    }
  }
  const svgElements: (PlotterShapePrimitive | PlotterPathPrimitive)[] = []
  // Track current transform for converting local-space organic path points to world space
  let activeTransform: { tx: number; ty: number; rot: number } | null = null

  function toWorldSpace(pt: Point): Point {
    if (!activeTransform) return pt
    const { tx, ty, rot } = activeTransform
    const rad = (rot * Math.PI) / 180
    const cos = Math.cos(rad)
    const sin = Math.sin(rad)
    return {
      x: tx + pt.x * cos - pt.y * sin,
      y: ty + pt.x * sin + pt.y * cos,
    }
  }

  function toWorldRotation(rotationDegrees: number): number {
    return rotationDegrees + (activeTransform?.rot ?? 0)
  }

  function pushPathPrimitive(
    points: Point[],
    closed: boolean,
    color: string,
    strokeWeight: number,
    filled: boolean,
  ) {
    if (points.length < 2) return
    reserve(points.length)
    const coords = new Float64Array(points.length * 2)
    for (let i = 0; i < points.length; i++) {
      const pt = toWorldSpace(points[i])
      coords[i * 2] = pt.x
      coords[i * 2 + 1] = pt.y
    }
    svgElements.push({
      type: 'path',
      points: coords,
      closed,
      color,
      strokeWeight,
      filled,
    })
  }

  function pushShapePrimitive(
    shapeType: PlotterPrimitiveShapeType,
    x: number,
    y: number,
    size: number,
    color: string,
    rotationDegrees: number,
    filled: boolean,
    strokeWeight: number,
  ) {
    reserve(1)
    const world = toWorldSpace({ x, y })
    svgElements.push({
      type: 'shape',
      shapeType,
      x: world.x,
      y: world.y,
      size,
      color,
      rotation: toWorldRotation(rotationDegrees),
      filled,
      strokeWeight,
    })
  }

  return {
    drawSimpleShape, elements: svgElements, renderBrushPath, renderTaperedPath, pushShapePrimitive,
    setTransform(transform: typeof activeTransform) { activeTransform = transform },
  }

  function renderBrushPath(s: PlotterSettings, points: Point[], closed: boolean, style: ExportStyle) {
    if (points.length < 2) return

    switch (s.brushType) {
      case 'stippled':
        renderStippledPath(s, points, closed, style)
        break
      case 'multiStroke':
        renderMultiStrokePath(s, points, closed, style)
        break
      case 'calligraphic':
        renderCalligraphicPath(s, points, closed, style)
        break
      case 'stamp':
        renderStampPath(s, points, closed, style)
        break
      case 'normal':
      default:
        renderNormalPath(points, closed, style, s.strokeWeight)
        break
    }
  }

  function renderNormalPath(points: Point[], closed: boolean, style: ExportStyle, strokeWeight: number) {
    pushPathPrimitive(points, closed, style.color, strokeWeight, style.filled && closed)

    if (!paint) return
    if (!closed && !activeTransform) {
      const path = new Path2D()
      path.moveTo(points[0].x, points[0].y)
      for (let i = 1; i < points.length; i++) path.lineTo(points[i].x, points[i].y)
      const c = paint.drawingContext as CanvasRenderingContext2D
      c.stroke(path)
      return
    }

    paint?.beginShape()
    for (const pt of points) {
      paint?.vertex(pt.x, pt.y)
    }
    paint?.endShape(closed ? paint.CLOSE : undefined)
  }

  function renderTaperedPath(s: PlotterSettings, points: Point[], style: ExportStyle) {
    const baseWeight = s.strokeWeight
    const taper = s.strokeTaper
    paint?.noFill()
    paint?.stroke(style.color)

    for (let i = 0; i < points.length - 1; i++) {
      const t = (i + 0.5) / (points.length - 1)
      const taperAmount = Math.sin(t * Math.PI)
      const weight = baseWeight * (1 - taper + taper * taperAmount)
      pushPathPrimitive([points[i], points[i + 1]], false, style.color, weight, false)
      paint?.strokeWeight(weight)
      paint?.line(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y)
    }

    paint?.strokeWeight(baseWeight)
  }

  function renderStippledPath(s: PlotterSettings, points: Point[], closed: boolean, style: ExportStyle) {
    const spacing = s.stippled.dotSpacing
    const baseSize = s.stippled.dotSize
    const variation = s.stippled.sizeVariation
    const isDash = s.stippled.dash
    const dashLength = s.stippled.dashLength

    paint?.push()
    if (isDash) {
      paint?.stroke(style.color)
      paint?.strokeWeight(s.strokeWeight)
    } else {
      paint?.noStroke()
      paint?.fill(style.color)
    }

    let accumulated = 0
    const totalPoints = closed ? points.length : points.length - 1

    for (let i = 0; i < totalPoints; i++) {
      const p1 = points[i]
      const p2 = points[(i + 1) % points.length]
      const segDist = Math.sqrt((p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2)
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x)

      let pos = accumulated
      while (pos < segDist) {
        const t = pos / segDist
        const x = p1.x + (p2.x - p1.x) * t
        const y = p1.y + (p2.y - p1.y) * t
        const size = baseSize * (1 + (p.random() - 0.5) * variation * 2)

        if (isDash) {
          const dx = Math.cos(angle) * dashLength / 2
          const dy = Math.sin(angle) * dashLength / 2
          pushPathPrimitive([
            { x: x - dx, y: y - dy },
            { x: x + dx, y: y + dy },
          ], false, style.color, s.strokeWeight, false)
          paint?.line(x - dx, y - dy, x + dx, y + dy)
        } else {
          pushShapePrimitive('circle', x, y, size, style.color, 0, true, 0)
          paint?.ellipse(x, y, size, size)
        }

        pos += spacing
      }
      accumulated = pos - segDist
    }
    paint?.pop()
  }

  function renderMultiStrokePath(s: PlotterSettings, points: Point[], closed: boolean, style: ExportStyle) {
    const count = s.multiStroke.count
    const spread = s.multiStroke.spread
    const variation = s.multiStroke.variation

    const normals = calculatePathNormals(points, closed)

    for (let si = 0; si < count; si++) {
      const baseOffset = count > 1 ? ((si / (count - 1)) - 0.5) * spread : 0
      const offsetPoints: Point[] = []

      for (let i = 0; i < points.length; i++) {
        const pt = points[i]
        const n = normals[i]
        const varOffset = (p.random() - 0.5) * variation * spread
        const totalOffset = baseOffset + varOffset
        const offsetPoint = { x: pt.x + n.x * totalOffset, y: pt.y + n.y * totalOffset }
        offsetPoints.push(offsetPoint)
      }
      renderNormalPath(offsetPoints, closed, style, s.strokeWeight)
    }
  }

  function renderCalligraphicPath(s: PlotterSettings, points: Point[], _closed: boolean, style: ExportStyle) {
    const penAngle = (s.calligraphic.angle * Math.PI) / 180
    const minWidth = s.calligraphic.minWidth
    const maxWidth = s.calligraphic.maxWidth
    const smoothing = s.calligraphic.smoothing
    const baseWeight = s.strokeWeight

    const leftEdge: Point[] = []
    const rightEdge: Point[] = []
    let prevWidth: number | null = null

    for (let i = 0; i < points.length; i++) {
      let direction: number
      if (i === 0) {
        direction = Math.atan2(points[1].y - points[0].y, points[1].x - points[0].x)
      } else if (i === points.length - 1) {
        direction = Math.atan2(points[i].y - points[i - 1].y, points[i].x - points[i - 1].x)
      } else {
        direction = Math.atan2(points[i + 1].y - points[i - 1].y, points[i + 1].x - points[i - 1].x)
      }

      const angleDiff = Math.abs(Math.sin(direction - penAngle))
      let targetWidth = p.map(angleDiff, 0, 1, maxWidth, minWidth) * baseWeight

      if (prevWidth !== null) {
        targetWidth = prevWidth + (targetWidth - prevWidth) * (1 - smoothing)
      }
      prevWidth = targetWidth

      const perpAngle = direction + p.HALF_PI
      const ox = Math.cos(perpAngle) * targetWidth / 2
      const oy = Math.sin(perpAngle) * targetWidth / 2

      leftEdge.push({ x: points[i].x - ox, y: points[i].y - oy })
      rightEdge.push({ x: points[i].x + ox, y: points[i].y + oy })
    }

    // Capture calligraphic shape as a filled path for SVG
    const calliPoints: Point[] = [...leftEdge, ...rightEdge.slice().reverse()]
    pushPathPrimitive(calliPoints, true, style.color, 0, true)

    paint?.push()
    paint?.noStroke()
    paint?.fill(style.color)
    paint?.beginShape()
    for (const pt of leftEdge) paint?.vertex(pt.x, pt.y)
    for (let i = rightEdge.length - 1; i >= 0; i--) paint?.vertex(rightEdge[i].x, rightEdge[i].y)
    paint?.endShape(paint.CLOSE)
    paint?.pop()
  }

  function renderStampPath(s: PlotterSettings, points: Point[], closed: boolean, style: ExportStyle) {
    const spacing = s.stamp.spacing
    const baseSize = s.stamp.size
    const sizeVar = s.stamp.sizeVariation
    const baseRotation = (s.stamp.rotation * Math.PI) / 180
    const rotVar = (s.stamp.rotationVariation * Math.PI) / 180
    const scatter = s.stamp.scatter
    const shape = s.stamp.shape

    let accumulated = 0
    const totalPoints = closed ? points.length : points.length - 1

    for (let i = 0; i < totalPoints; i++) {
      const p1 = points[i]
      const p2 = points[(i + 1) % points.length]
      const segDist = Math.sqrt((p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2)
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x)
      const perpAngle = angle + p.HALF_PI

      let pos = accumulated
      while (pos < segDist) {
        const t = pos / segDist
        let x = p1.x + (p2.x - p1.x) * t
        let y = p1.y + (p2.y - p1.y) * t

        if (scatter > 0) {
          const so = (p.random() - 0.5) * scatter * 2
          x += Math.cos(perpAngle) * so
          y += Math.sin(perpAngle) * so
        }

        const size = baseSize * (1 + (p.random() - 0.5) * sizeVar * 2)
        const rot = baseRotation + (p.random() - 0.5) * rotVar * 2

        pushShapePrimitive(shape, x, y, size, style.color, (rot * 180) / Math.PI, true, 0)
        drawStampShape(x, y, size, rot, shape, style.color)

        pos += spacing
      }
      accumulated = pos - segDist
    }
  }

  function drawSimpleShape(
    shape: 'circle' | 'diamond', x: number, y: number, size: number, rotation: number,
    color: string, filled: boolean, strokeWeight: number,
  ) {
    if (!paint) return
    const c = paint.drawingContext as CanvasRenderingContext2D
    const half = Math.abs(size) / 2
    c.save()
    c.translate(x, y)
    c.rotate(rotation)
    c.beginPath()
    if (shape === 'circle') {
      c.ellipse(0, 0, half, half, 0, 0, Math.PI * 2)
    } else {
      c.moveTo(0, -half)
      c.lineTo(half, 0)
      c.lineTo(0, half)
      c.lineTo(-half, 0)
    }
    c.closePath()
    if (filled) {
      c.fillStyle = color
      c.fill()
    } else {
      c.strokeStyle = color
      c.lineWidth = strokeWeight
      c.stroke()
    }
    c.restore()
  }

  function drawStampShape(x: number, y: number, size: number, rotation: number, shape: string, color: string) {
    if (shape === 'circle') {
      drawSimpleShape(shape, x, y, size, rotation, color, true, 0)
      return
    }
    paint?.push()
    paint?.translate(x, y)
    paint?.rotate(rotation)
    paint?.noStroke()
    paint?.fill(color)

    switch (shape) {
      case 'square':
        paint?.rectMode(paint.CENTER)
        paint?.rect(0, 0, size, size)
        break
      case 'triangle': {
        const h = size * 0.866
        paint?.triangle(0, -h / 2, -size / 2, h / 2, size / 2, h / 2)
        break
      }
      case 'star':
        drawStar(0, 0, size / 4, size / 2, 5)
        break
      case 'cross': {
        const t = size / 4
        paint?.rectMode(paint.CENTER)
        paint?.rect(0, 0, size, t)
        paint?.rect(0, 0, t, size)
        break
      }
    }
    paint?.pop()
  }

  function drawStar(x: number, y: number, r1: number, r2: number, npoints: number) {
    const angle = p.TWO_PI / npoints
    const halfAngle = angle / 2
    paint?.beginShape()
    for (let a = -p.HALF_PI; a < p.TWO_PI - p.HALF_PI; a += angle) {
      paint?.vertex(x + Math.cos(a) * r2, y + Math.sin(a) * r2)
      paint?.vertex(x + Math.cos(a + halfAngle) * r1, y + Math.sin(a + halfAngle) * r1)
    }
    paint?.endShape(paint.CLOSE)
  }

  // ── Utilities ──

  function calculatePathNormals(points: Point[], closed: boolean): Point[] {
    const normals: Point[] = []

    for (let i = 0; i < points.length; i++) {
      let dx: number, dy: number

      if (closed) {
        const prev = points[(i - 1 + points.length) % points.length]
        const next = points[(i + 1) % points.length]
        dx = next.x - prev.x
        dy = next.y - prev.y
      } else {
        if (i === 0) {
          dx = points[1].x - points[0].x
          dy = points[1].y - points[0].y
        } else if (i === points.length - 1) {
          dx = points[i].x - points[i - 1].x
          dy = points[i].y - points[i - 1].y
        } else {
          dx = points[i + 1].x - points[i - 1].x
          dy = points[i + 1].y - points[i - 1].y
        }
      }

      const len = Math.sqrt(dx * dx + dy * dy) || 1
      normals.push({ x: -dy / len, y: dx / len })
    }

    return normals
  }
}
