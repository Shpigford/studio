import { splinePath } from '@/lib/spline'
import { previewEffects } from "@/lib/preview-effects"
import type p5 from 'p5'
import type { RefObject } from 'react'
import type { TopoSettings, Point, ContourPath, TopoGeometry } from './types'
import { hexToRgb } from '@/lib/color'
import { resolveCanvasSize } from '@/lib/canvas-size'

import { extractContours, GRID_SIZE } from './contours'
import { onDispose, previewing } from '@/lib/preview'

export const PALETTES: Record<string, string[]> = {
  mono: ['#000000', '#333333', '#666666', '#999999', '#cccccc'],
  topo: ['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'],
  ocean: ['#03045e', '#0077b6', '#00b4d8', '#90e0ef', '#caf0f8'],
  earth: ['#606c38', '#283618', '#fefae0', '#dda15e', '#bc6c25'],
  sunset: ['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff'],
  forest: ['#1b4332', '#2d6a4f', '#40916c', '#52b788', '#74c69d'],
  heat: ['#03071e', '#370617', '#6a040f', '#d00000', '#dc2f02', '#e85d04', '#f48c06', '#faa307', '#ffba08'],
}

export function createTopoSketch(
  p: p5,
  settingsRef: RefObject<TopoSettings>,
  geometryRef?: RefObject<TopoGeometry | null>,
) {
  let elevationField: number[][] = []
  let contours: ContourPath[] = []
  const ctx = () => p.drawingContext as CanvasRenderingContext2D

  // Cache key for terrain params — skip expensive recomputation when only visual settings change
  let cachedFieldKey = ''
  let cachedTerrainKey = ''

  // Allow one extraction in flight. A stale reply schedules the newest
  // settings, without ever committing obsolete geometry or clearing the frame.
  let worker: Worker | undefined
  let pending = false
  let failed = false
  function stopWorker() {
    worker?.terminate()
    worker = undefined
    pending = false
  }
  onDispose(p, stopWorker)

  p.setup = () => {
    const s = settingsRef.current
    const [w, h] = resolveCanvasSize(s.canvasPreset, s.customWidth, s.customHeight)
    p.createCanvas(w, h)
    p.pixelDensity(1)
    p.colorMode(p.RGB, 255)
    p.noLoop()
  }

  function terrainId(s: TopoSettings, w: number, h: number) {
    return `${s.seed}|${s.noiseScale}|${s.octaves}|${s.falloff}|${s.contourLevels}|${w}|${h}`
  }

  p.draw = () => {
    const s = settingsRef.current
    const [tw, th] = resolveCanvasSize(s.canvasPreset, s.customWidth, s.customHeight)
    const fieldKey = `${s.seed}|${s.noiseScale}|${s.octaves}|${s.falloff}`
    if (fieldKey !== cachedFieldKey) {
      p.noiseSeed(s.seed)
      generateElevationField()
      cachedFieldKey = fieldKey
    }
    const terrainKey = terrainId(s, tw, th)
    if (terrainKey !== cachedTerrainKey) {
      const terrain = { elevationField, levels: s.contourLevels, width: tw, height: th }
      if (!failed && typeof Worker !== 'undefined' && previewing(p)) {
        if (pending) return
        try {
          worker ??= new Worker(new URL('./contours.worker.ts', import.meta.url), { type: 'module' })
          worker.onmessage = ({ data }: MessageEvent<ContourPath[]>) => {
            pending = false
            const current = settingsRef.current
            const [w, h] = resolveCanvasSize(current.canvasPreset, current.customWidth, current.customHeight)
            if (terrainKey === terrainId(current, w, h)) {
              contours = data
              cachedTerrainKey = terrainKey
            }
            p.redraw()
          }
          worker.onerror = worker.onmessageerror = () => {
            stopWorker()
            failed = true
            p.redraw()
          }
          pending = true
          worker.postMessage(terrain)
          return
        } catch {
          failed = true
        }
      }
      // First paint, worker fallback, or release before the latest reply.
      stopWorker()
      contours = extractContours(terrain)
      cachedTerrainKey = terrainKey
    }

    if (p.width !== tw || p.height !== th) {
      p.resizeCanvas(tw, th, true)
    }
    p.colorMode(p.RGB, 255)
    p.background(s.bgColor)

    const pad = s.margin
    if (pad > 0) {
      ctx().save()
      ctx().beginPath()
      ctx().rect(pad, pad, p.width - pad * 2, p.height - pad * 2)
      ctx().clip()
    }

    // Reset seeds for deterministic texture effects
    p.randomSeed(s.seed)
    p.noiseSeed(s.seed)
    renderContours()

    if (pad > 0) {
      ctx().restore()
    }

    if (s.grain > 0 && !previewEffects(p, ctx(), { grain: s.grain })) {
      applyGrain()
    }
  }

  function generateElevationField() {
    const s = settingsRef.current
    elevationField = []
    const scale = s.noiseScale
    p.noiseDetail(s.octaves, s.falloff)

    for (let y = 0; y <= GRID_SIZE; y++) {
      elevationField[y] = []
      for (let x = 0; x <= GRID_SIZE; x++) {
        const nx = x / GRID_SIZE
        const ny = y / GRID_SIZE
        elevationField[y][x] = p.noise(nx / scale * 0.1, ny / scale * 0.1)
      }
    }
  }

  function renderContours() {
    const s = settingsRef.current
    p.noFill()
    p.strokeCap(p.ROUND)
    p.strokeJoin(p.ROUND)

    const renderedContours: ContourPath[] = []

    for (const contour of contours) {
      const rendered = renderContour(contour, s)
      if (rendered) renderedContours.push(rendered)
    }

    if (geometryRef) {
      geometryRef.current = { contours: renderedContours, width: p.width, height: p.height }
    }
  }

  function renderContour(contour: ContourPath, s: TopoSettings): ContourPath | null {
    if (contour.points.length < 2) return null

    if (s.colorMode === 'single') {
      const rgb = hexToRgb(s.lineColor || '#222222')
      const alpha = s.opacity / 100
      const r = rgb?.r ?? 34
      const g = rgb?.g ?? 34
      const b = rgb?.b ?? 34
      ctx().strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`
    } else {
      const col = getContourColor(contour.level, s)
      p.stroke(col)
    }
    p.strokeWeight(s.strokeWeight)

    let points = contour.points

    if (s.wobble > 0 || s.roughness > 0) {
      points = applyTextureEffects(points, contour.level, s)
    }

    drawPath(points, s.smoothing >= 10 && points.length > 2)
    return { points, level: contour.level }
  }

  function getContourColor(level: number, s: TopoSettings): p5.Color {
    const alpha = s.opacity / 100 * 255

    switch (s.colorMode) {
      case 'elevation': {
        const lowRgb = hexToRgb(s.lineColor) ?? { r: 34, g: 34, b: 34 }
        const highRgb = hexToRgb(s.bgColor) ?? { r: 255, g: 255, b: 255 }
        const lowColor = p.color(lowRgb.r, lowRgb.g, lowRgb.b)
        const highColor = p.color(highRgb.r, highRgb.g, highRgb.b)
        const elevColor = p.lerpColor(lowColor, highColor, level * 0.7)
        elevColor.setAlpha(alpha)
        return elevColor
      }
      case 'palette': {
        const pal = PALETTES[s.palette] || PALETTES.mono
        const palIndex = Math.floor(level * (pal.length - 1))
        const palT = (level * (pal.length - 1)) % 1
        const rgb1 = hexToRgb(pal[Math.min(palIndex, pal.length - 1)]) ?? { r: 0, g: 0, b: 0 }
        const rgb2 = hexToRgb(pal[Math.min(palIndex + 1, pal.length - 1)]) ?? { r: 0, g: 0, b: 0 }
        const c1 = p.color(rgb1.r, rgb1.g, rgb1.b)
        const c2 = p.color(rgb2.r, rgb2.g, rgb2.b)
        const palColor = p.lerpColor(c1, c2, palT)
        palColor.setAlpha(alpha)
        return palColor
      }
      default: {
        const rgb = hexToRgb(s.lineColor) ?? { r: 34, g: 34, b: 34 }
        return p.color(rgb.r, rgb.g, rgb.b, alpha)
      }
    }
  }

  function applyTextureEffects(points: Point[], seed: number, s: TopoSettings): Point[] {
    const result: Point[] = []
    const wobbleAmt = s.wobble * 0.5
    const roughAmt = s.roughness * 0.3

    for (let i = 0; i < points.length; i++) {
      let { x, y } = points[i]

      if (wobbleAmt > 0) {
        const wobbleScale = 0.03
        const wx = p.noise(i * wobbleScale + seed * 100, 0) * wobbleAmt - wobbleAmt / 2
        const wy = p.noise(i * wobbleScale + seed * 100, 100) * wobbleAmt - wobbleAmt / 2
        x += wx
        y += wy
      }

      if (roughAmt > 0) {
        x += p.random(-roughAmt, roughAmt)
        y += p.random(-roughAmt, roughAmt)
      }

      result.push({ x, y })
    }

    return result
  }

  function drawPath(points: Point[], smooth: boolean) {
    if (smooth) {
      ctx().stroke(splinePath(points, true))
      return
    }
    const path = new Path2D()
    path.moveTo(points[0].x, points[0].y)
    for (let i = 1; i < points.length; i++) path.lineTo(points[i].x, points[i].y)
    ctx().stroke(path)
  }

  function applyGrain() {
    const s = settingsRef.current
    const c = ctx()
    const d = p.pixelDensity()
    const w = p.width * d
    const h = p.height * d
    const imageData = c.getImageData(0, 0, w, h)
    const data = imageData.data
    const strength = s.grain

    for (let i = 0; i < data.length; i += 4) {
      const v = ((Math.random() - 0.5) * strength) | 0
      data[i]     = data[i]     + v < 0 ? 0 : data[i]     + v > 255 ? 255 : data[i]     + v
      data[i + 1] = data[i + 1] + v < 0 ? 0 : data[i + 1] + v > 255 ? 255 : data[i + 1] + v
      data[i + 2] = data[i + 2] + v < 0 ? 0 : data[i + 2] + v > 255 ? 255 : data[i + 2] + v
    }
    c.putImageData(imageData, 0, 0)
  }
}
