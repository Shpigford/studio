import { previewEffects } from "@/lib/preview-effects"
import type p5 from 'p5'
import type { RefObject } from 'react'
import type { PlotterGeometry, PlotterSettings } from './types'
import { resolveCanvasSize } from '@/lib/canvas-size'
import { plotterGeometry } from './geometry'

export const PALETTES: Record<string, string[]> = {
  purplePink: ['#1a1a3e', '#d4a5c9', '#8b6b8a'],
  darkRed: ['#2d3436', '#d63031', '#e17055'],
  blues: ['#0c2461', '#1e3799', '#4a69bd'],
  coralGold: ['#1e272e', '#ff6b81', '#ffc048'],
  forest: ['#2c3e50', '#27ae60', '#f39c12'],
  navyRed: ['#1a1a2e', '#16213e', '#e94560'],
  grayscale: ['#000000', '#333333', '#666666'],
  sepia: ['#704214', '#a0522d', '#deb887'],
  ocean: ['#1c3d5a', '#3a7ca5', '#81d4fa'],
  teals: ['#004d4d', '#008080', '#20b2aa'],
  neon: ['#ff073a', '#39ff14', '#ff61f6'],
  pastels: ['#b39ddb', '#ce93d8', '#f8bbd9'],
}

export function createPlotterSketch(
  p: p5,
  settingsRef: RefObject<PlotterSettings>,
  geometryRef?: RefObject<PlotterGeometry | null>,
) {
  const ctx = () => p.drawingContext as CanvasRenderingContext2D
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

    const [tw, th] = resolveCanvasSize(s.canvasPreset, s.customWidth, s.customHeight)
    if (p.width !== tw || p.height !== th) {
      p.resizeCanvas(tw, th, true)
      p.colorMode(p.RGB, 255)
    }

    p.randomSeed(s.seed)
    p.noiseSeed(s.seed)
    p.background(s.bgColor)

    const geometry = plotterGeometry(p, s, p)
    if (s.textureAmount > 0) drawTexture(s)
    if (geometryRef) geometryRef.current = geometry
  }

  // ── Texture ──

  function drawTexture(s: PlotterSettings) {
    const intensity = s.textureAmount / 100
    if (intensity <= 0) return

    p.randomSeed(s.seed + 9999)
    drawPaperFibers(s, intensity)
    if (!previewEffects(p, ctx(), { grain: intensity * 255 })) drawGrain(intensity)
    p.randomSeed(s.seed)
  }

  function drawPaperFibers(s: PlotterSettings, intensity: number) {
    const c = ctx()

    // Detect light vs dark bg by parsing hex to luminance
    const hex = s.bgColor.replace('#', '')
    const br = parseInt(hex.substring(0, 2), 16)
    const bg = parseInt(hex.substring(2, 4), 16)
    const bb = parseInt(hex.substring(4, 6), 16)
    const isLight = (br * 0.299 + bg * 0.587 + bb * 0.114) > 128
    const base = isLight ? 0 : 255

    const sizeScale = s.textureSize
    const fiberCount = Math.floor((p.width * p.height / 5000) * intensity)
    const scratchCount = Math.floor((p.width * p.height / 15000) * intensity)

    // Fibers — subtle curved lines
    for (let i = 0; i < fiberCount; i++) {
      const x = Math.random() * p.width
      const y = Math.random() * p.height
      const len = (Math.random() * 30 + 10) * sizeScale
      const alpha = (Math.random() * 30 + 20) * intensity / 255

      c.strokeStyle = `rgba(${base},${base},${base},${alpha})`
      c.lineWidth = (Math.random() * 0.7 + 0.5) * sizeScale

      const angle = (Math.random() - 0.5) * 0.4
      const curve = (Math.random() - 0.5) * 8

      const x2 = x + Math.cos(angle) * len
      const y2 = y + Math.sin(angle) * len
      const cx = (x + x2) / 2
      const cy = (y + y2) / 2 + curve

      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo(cx, cy, x2, y2)
      c.stroke()
    }

    // Scratches — longer random-angle lines
    for (let i = 0; i < scratchCount; i++) {
      const x = Math.random() * p.width
      const y = Math.random() * p.height
      const len = (Math.random() * 60 + 20) * sizeScale
      const alpha = (Math.random() * 20 + 15) * intensity / 255

      c.strokeStyle = `rgba(${base},${base},${base},${alpha})`
      c.lineWidth = (Math.random() * 0.4 + 0.3) * sizeScale

      const angle = Math.random() * Math.PI * 2
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len)
      c.stroke()
    }
  }

  function drawGrain(intensity: number) {
    const c = ctx()
    const d = p.pixelDensity()
    const w = p.width * d
    const h = p.height * d
    const imageData = c.getImageData(0, 0, w, h)
    const data = imageData.data
    const grainIntensity = intensity * 255

    for (let idx = 0, len = w * h; idx < len; idx++) {
      const i = idx * 4
      const v = (Math.random() - 0.5) * grainIntensity
      data[i] = Math.max(0, Math.min(255, data[i] + v))
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + v))
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + v))
    }

    c.putImageData(imageData, 0, 0)
  }
}
