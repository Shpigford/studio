import { applyBlockEffects } from './effects'
import { previewEffects } from "@/lib/preview-effects"
import { fillPaper } from "@/lib/paper"
import type p5 from 'p5'
import type { RefObject } from 'react'
import type { BlocksSettings, RectBlock, BlocksGeometry } from './types'
import { layout, pickColor } from './layout'
import { seededRandom } from '@/lib/math'
import { resolveCanvasSize } from '@/lib/canvas-size'

export const PALETTES: Record<string, string[]> = {
  mondrian: ['#c92a2a', '#1862a8', '#f4d03f', '#ffffff', '#ffffff'],
  'neo-mondrian': ['#e63946', '#457b9d', '#f1c453', '#f1faee', '#a8dadc'],
  warm: ['#d64045', '#e8985e', '#f4d35e', '#fffffc', '#fffffc'],
  cool: ['#264653', '#2a9d8f', '#e9c46a', '#f4f1de', '#f4f1de'],
  monochrome: ['#212529', '#495057', '#adb5bd', '#f8f9fa', '#ffffff'],
}

export function createBlocksSketch(p: p5, settingsRef: RefObject<BlocksSettings>, geometryRef?: RefObject<BlocksGeometry | null>) {
  const ctx = () => p.drawingContext as CanvasRenderingContext2D

  // Cached geometry
  let geometry: BlocksGeometry | undefined
  let cachedLayoutKey = ''

  // Pre-effects canvas cache — avoids redrawing geometry when only effects change.
  let preEffectsCanvas: OffscreenCanvas | null = null
  let cachedDrawKey = ''
  let cachedNoiseMap: Float32Array | null = null
  let cachedNoiseMapW = 0
  let cachedNoiseMapDims = ''

  function layoutKey(s: BlocksSettings): string {
    return `${s.seed}|${s.patternType}|${s.blockCount}|${s.complexity}|${s.asymmetry}|${s.gridDivisions}|${s.canvasPreset}|${s.customWidth}|${s.customHeight}`
  }

  // Everything that affects the drawn geometry (before effects)
  function drawKey(s: BlocksSettings): string {
    return `${layoutKey(s)}|${s.bgColor}|${s.colors.join(',')}|${s.colorDensity}|${s.lineWeight}|${s.lineColor}|${s.edgeWobble}|${s.rotation}`
  }

  p.setup = () => {
    const s = settingsRef.current
    const [w, h] = resolveCanvasSize(s.canvasPreset, s.customWidth, s.customHeight)
    p.createCanvas(w, h)
    p.pixelDensity(1)
    p.colorMode(p.RGB, 255)
    p.noLoop()
  }

  p.draw = () => {
    const s = settingsRef.current

    // Resize canvas if needed
    const [tw, th] = resolveCanvasSize(s.canvasPreset, s.customWidth, s.customHeight)
    if (p.width !== tw || p.height !== th) {
      p.resizeCanvas(tw, th, true)
      p.colorMode(p.RGB, 255)
      cachedLayoutKey = '' // force recompute
      cachedDrawKey = '' // force geometry redraw
    }

    const dk = drawKey(s)
    const needsGeometryRedraw = dk !== cachedDrawKey

    if (needsGeometryRedraw) {
      const c = ctx()

      // Use p.background() to clear — it resets p5's internal transform state
      p.background(s.bgColor)

      // Recompute layout if cache key changed
      const lk = layoutKey(s)
      if (!geometry || lk !== cachedLayoutKey) {
        geometry = layout(s, p.width, p.height)
        cachedLayoutKey = lk
      }

      // Expose geometry for SVG export
      if (geometryRef) geometryRef.current = geometry

      // Assign colors deterministically
      const colorRng = seededRandom(s.seed + 7)
      const colorDensity = s.colorDensity / 100
      const wobble = s.edgeWobble / 100

      // Apply rotation via Canvas 2D
      c.save()
      c.translate(p.width / 2, p.height / 2)
      c.rotate(s.rotation * Math.PI / 180)
      c.translate(-p.width / 2, -p.height / 2)

      if (s.patternType === 'diagonal') {
        const drawRng = seededRandom(s.seed + 13)
        for (const poly of geometry.polys) {
          const blockColor = pickColor(colorRng, colorDensity, s.colors)
          drawPaintedPolygon(c, poly.points, blockColor, wobble, drawRng)
        }
        if (s.lineWeight > 0) {
          const outlineRng = seededRandom(s.seed + 19)
          c.strokeStyle = s.lineColor
          c.lineWidth = s.lineWeight
          for (const poly of geometry.polys) {
            c.beginPath()
            for (let k = 0; k < poly.points.length; k++) {
              const pt = poly.points[k]
              const px = pt.x + (outlineRng() - 0.5) * wobble * 4
              const py = pt.y + (outlineRng() - 0.5) * wobble * 4
              if (k === 0) c.moveTo(px, py)
              else c.lineTo(px, py)
            }
            c.closePath()
            c.stroke()
          }
        }
      } else {
        const drawRng = seededRandom(s.seed + 13)
        for (const rect of geometry.rects) {
          const blockColor = pickColor(colorRng, colorDensity, s.colors)
          drawPaintedBlock(c, rect, blockColor, wobble, drawRng)
        }
        if (s.lineWeight > 0) {
          const outlineRng = seededRandom(s.seed + 19)
          c.strokeStyle = s.lineColor
          c.lineWidth = s.lineWeight
          for (const rect of geometry.rects) {
            drawWobblyRectOutline(c, rect, wobble, outlineRng)
          }
        }
      }

      c.restore()

      // Snapshot pre-effects state to offscreen canvas
      const d = p.pixelDensity()
      const pw = p.width * d
      const ph = p.height * d
      if (!preEffectsCanvas || preEffectsCanvas.width !== pw || preEffectsCanvas.height !== ph) {
        preEffectsCanvas = new OffscreenCanvas(pw, ph)
      }
      preEffectsCanvas.getContext('2d')!.drawImage(c.canvas, 0, 0)
      cachedDrawKey = dk
    } else {
      // Geometry hasn't changed — restore from cache
      const c = ctx()
      c.drawImage(preEffectsCanvas!, 0, 0)
    }

    // Post-processing effects
    if (s.texture > 0 || s.grain > 0 || s.halftone > 0) {
      applyEffects(s)
    }
  }

  // --- Drawing helpers (Canvas 2D API for performance) ---

  function drawPaintedBlock(
    c: CanvasRenderingContext2D,
    rect: RectBlock,
    blockColor: string,
    wobble: number,
    rng: () => number,
  ) {
    c.fillStyle = blockColor

    if (wobble <= 0) {
      c.fillRect(rect.x, rect.y, rect.w, rect.h)
      return
    }

    const maxWobble = wobble * 4
    const mw2 = maxWobble * 2
    const segments = 15
    c.beginPath()
    // Top edge
    c.moveTo(rect.x, rect.y + (rng() - 0.5) * mw2)
    for (let i = 1; i <= segments; i++) {
      c.lineTo(
        rect.x + (rect.w * i) / segments,
        rect.y + (rng() - 0.5) * mw2,
      )
    }
    // Right edge
    for (let i = 1; i <= segments; i++) {
      c.lineTo(
        rect.x + rect.w + (rng() - 0.5) * mw2,
        rect.y + (rect.h * i) / segments,
      )
    }
    // Bottom edge
    for (let i = 1; i <= segments; i++) {
      c.lineTo(
        rect.x + rect.w - (rect.w * i) / segments,
        rect.y + rect.h + (rng() - 0.5) * mw2,
      )
    }
    // Left edge
    for (let i = 1; i < segments; i++) {
      c.lineTo(
        rect.x + (rng() - 0.5) * mw2,
        rect.y + rect.h - (rect.h * i) / segments,
      )
    }
    c.closePath()
    c.fill()
  }

  function drawPaintedPolygon(
    c: CanvasRenderingContext2D,
    originalPoints: { x: number; y: number }[],
    blockColor: string,
    wobble: number,
    rng: () => number,
  ) {
    c.fillStyle = blockColor

    if (wobble <= 0) {
      c.beginPath()
      c.moveTo(originalPoints[0].x, originalPoints[0].y)
      for (let k = 1; k < originalPoints.length; k++) {
        c.lineTo(originalPoints[k].x, originalPoints[k].y)
      }
      c.closePath()
      c.fill()
      return
    }

    const maxWobble = wobble * 4
    const mw2 = maxWobble * 2
    const segments = 10
    c.beginPath()
    let first = true
    for (let i = 0; i < originalPoints.length; i++) {
      const p1 = originalPoints[i]
      const p2 = originalPoints[(i + 1) % originalPoints.length]
      const dx = p2.x - p1.x
      const dy = p2.y - p1.y
      for (let j = 0; j < segments; j++) {
        const t = j / segments
        const vx = p1.x + dx * t + (rng() - 0.5) * mw2
        const vy = p1.y + dy * t + (rng() - 0.5) * mw2
        if (first) { c.moveTo(vx, vy); first = false }
        else c.lineTo(vx, vy)
      }
    }
    c.closePath()
    c.fill()
  }

  function drawWobblyRectOutline(
    c: CanvasRenderingContext2D,
    rect: RectBlock,
    wobble: number,
    rng: () => number,
  ) {
    const w4 = wobble * 4
    c.beginPath()
    // Top edge
    c.moveTo(
      rect.x + (rng() - 0.5) * w4,
      rect.y + (rng() - 0.5) * w4,
    )
    for (let i = 1; i <= 10; i++) {
      c.lineTo(
        rect.x + (rect.w * i) / 10 + (rng() - 0.5) * w4,
        rect.y + (rng() - 0.5) * w4,
      )
    }
    // Right edge
    for (let i = 0; i <= 10; i++) {
      c.lineTo(
        rect.x + rect.w + (rng() - 0.5) * w4,
        rect.y + (rect.h * i) / 10 + (rng() - 0.5) * w4,
      )
    }
    // Bottom edge
    for (let i = 0; i <= 10; i++) {
      c.lineTo(
        rect.x + rect.w - (rect.w * i) / 10 + (rng() - 0.5) * w4,
        rect.y + rect.h + (rng() - 0.5) * w4,
      )
    }
    // Right-to-left on bottom already handled, now left edge going up
    for (let i = 0; i <= 10; i++) {
      c.lineTo(
        rect.x + (rng() - 0.5) * w4,
        rect.y + rect.h - (rect.h * i) / 10 + (rng() - 0.5) * w4,
      )
    }
    c.closePath()
    c.stroke()
  }

  // --- Post-processing effects ---

  function applyEffects(s: BlocksSettings) {
    const c = ctx()
    const d = p.pixelDensity()
    const w = p.width * d
    const h = p.height * d
    const textureStrength = s.texture / 100
    const grainStrength = s.grain / 100
    const halftoneStrength = s.halftone / 100

    // Noise map only depends on canvas dimensions (always seeded with 42).
    // Cache it so dragging texture/grain sliders doesn't recompute Perlin noise.
    let noiseMap: Float32Array | null = null
    let nmW = 0
    if (textureStrength > 0) {
      const dims = `${w}|${h}|${d}`
      if (cachedNoiseMap && cachedNoiseMapDims === dims) {
        noiseMap = cachedNoiseMap
        nmW = cachedNoiseMapW
      } else {
        const step = 2
        nmW = Math.ceil(w / (d * step))
        const nmH = Math.ceil(h / (d * step))
        noiseMap = new Float32Array(nmW * nmH)
        fillPaper(nmW, nmH, 0.08, noiseMap, 2)
        cachedNoiseMap = noiseMap
        cachedNoiseMapW = nmW
        cachedNoiseMapDims = dims
      }
    }

    if (previewEffects(p, c, {
      grain: grainStrength * 70,
      paper: noiseMap ? { samples: noiseMap, strength: textureStrength * 50 } : undefined,
      halftone: [halftoneStrength * 0.7, s.halftoneSize * 2, s.halftoneAngle * Math.PI / 180, s.halftoneMisalign * 0.04],
    })) return

    const imageData = c.getImageData(0, 0, w, h)
    const data = imageData.data

    applyBlockEffects(data, w, h, s, noiseMap, nmW, d)
    c.putImageData(imageData, 0, 0)
  }
}
