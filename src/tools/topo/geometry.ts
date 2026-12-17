import type { DrawingMath } from '@/lib/drawing-math'
import type { TopoSettings, Point } from './types'
import { GRID_SIZE } from './contours'

export function generateElevationField(p: DrawingMath, s: TopoSettings, width: number, height: number) {
  const elevationField: number[][] = []
  // Match the canvas aspect ratio while keeping the sampled terrain area constant.
  const aspectScale = Math.sqrt(width / height)
  const scale = s.noiseScale
  p.noiseDetail(s.octaves, s.falloff)

  for (let y = 0; y <= GRID_SIZE; y++) {
    elevationField[y] = []
    for (let x = 0; x <= GRID_SIZE; x++) {
      const nx = x / GRID_SIZE * aspectScale
      const ny = y / GRID_SIZE / aspectScale
      elevationField[y][x] = p.noise(nx / scale * 0.1, ny / scale * 0.1)
    }
  }
  return elevationField
}

export function applyTextureEffects(p: DrawingMath, points: Point[], seed: number, s: TopoSettings): Point[] {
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
