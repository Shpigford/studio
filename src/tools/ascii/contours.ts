import type p5 from "p5"
import { splinePath } from "@/lib/spline"
import type { AsciiSettings } from "./types"

type Point = { x: number; y: number }
type Contour = { path: Path2D; midPoint: Point; avgStrength: number }

export function createContourCache(
  cachedPixels: ImageData,
  p: Pick<p5, "width" | "height" | "noise">,
  wobblePoint: (x: number, y: number, amount: number, seed: number) => Point,
) {
  let contourColorGrid: Array<{ r: number; g: number; b: number }> | null =
    null
  let contourGridWidth = 0
  let contourGridHeight = 0

  function computeContourGrid(s: AsciiSettings) {
    const resolution = Math.max(
      2,
      Math.floor(6 - s.contourSmoothness / 3),
    )
    const gridW = Math.floor(p.width / resolution)
    const gridH = Math.floor(p.height / resolution)

    if (contourColorGrid && contourGridWidth === gridW && contourGridHeight === gridH) {
      return { grid: contourColorGrid, w: gridW, h: gridH, res: resolution }
    }

    contourColorGrid = new Array(gridW * gridH)
    contourGridWidth = gridW
    contourGridHeight = gridH

    const imgW = cachedPixels.width
    const imgH = cachedPixels.height

    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const ix = Math.min(Math.floor((x / gridW) * imgW), imgW - 1)
        const iy = Math.min(Math.floor((y / gridH) * imgH), imgH - 1)
        const idx = (iy * imgW + ix) * 4
        contourColorGrid[y * gridW + x] = {
          r: cachedPixels.data[idx],
          g: cachedPixels.data[idx + 1],
          b: cachedPixels.data[idx + 2],
        }
      }
    }
    return { grid: contourColorGrid, w: gridW, h: gridH, res: resolution }
  }

  function getContourEdgeStrength(
    x: number,
    y: number,
    w: number,
    h: number,
    grid: Array<{ r: number; g: number; b: number }>,
  ) {
    if (x <= 1 || x >= w - 2 || y <= 1 || y >= h - 2) return 0
    const idx = y * w + x
    const left = grid[idx - 1]
    const right = grid[idx + 1]
    const top = grid[idx - w]
    const bottom = grid[idx + w]
    const topLeft = grid[idx - w - 1]
    const topRight = grid[idx - w + 1]
    const bottomLeft = grid[idx + w - 1]
    const bottomRight = grid[idx + w + 1]

    const gxR =
      topRight.r + 2 * right.r + bottomRight.r - (topLeft.r + 2 * left.r + bottomLeft.r)
    const gxG =
      topRight.g + 2 * right.g + bottomRight.g - (topLeft.g + 2 * left.g + bottomLeft.g)
    const gxB =
      topRight.b + 2 * right.b + bottomRight.b - (topLeft.b + 2 * left.b + bottomLeft.b)
    const gyR =
      bottomLeft.r + 2 * bottom.r + bottomRight.r - (topLeft.r + 2 * top.r + topRight.r)
    const gyG =
      bottomLeft.g + 2 * bottom.g + bottomRight.g - (topLeft.g + 2 * top.g + topRight.g)
    const gyB =
      bottomLeft.b + 2 * bottom.b + bottomRight.b - (topLeft.b + 2 * top.b + topRight.b)

    const magR = Math.sqrt(gxR * gxR + gyR * gyR)
    const magG = Math.sqrt(gxG * gxG + gyG * gyG)
    const magB = Math.sqrt(gxB * gxB + gyB * gyB)
    return Math.max(magR, magG, magB) / 1020
  }

  function getContourGradientAngle(
    x: number,
    y: number,
    w: number,
    h: number,
    grid: Array<{ r: number; g: number; b: number }>,
  ) {
    if (x <= 1 || x >= w - 2 || y <= 1 || y >= h - 2) return 0
    const idx = y * w + x
    const left = grid[idx - 1]
    const right = grid[idx + 1]
    const top = grid[idx - w]
    const bottom = grid[idx + w]

    const leftB = 0.299 * left.r + 0.587 * left.g + 0.114 * left.b
    const rightB = 0.299 * right.r + 0.587 * right.g + 0.114 * right.b
    const topB = 0.299 * top.r + 0.587 * top.g + 0.114 * top.b
    const bottomB = 0.299 * bottom.r + 0.587 * bottom.g + 0.114 * bottom.b

    return Math.atan2(bottomB - topB, rightB - leftB)
  }

  function traceContourLine(
    startX: number,
    startY: number,
    w: number,
    h: number,
    grid: Array<{ r: number; g: number; b: number }>,
    resolution: number,
    s: AsciiSettings,
  ) {
    const points: Array<{ x: number; y: number; strength: number }> = []
    const minStrength = s.contourMinStrength / 100
    const threshold = 0.01 + minStrength * 0.4
    const maxSteps = 1000
    const stepSize = resolution * 2.0

    for (let dir = -1; dir <= 1; dir += 2) {
      let x = startX
      let y = startY
      let lastAngle: number | null = null
      let lowStrengthCount = 0
      let lastGridKey = -1
      let stuckCount = 0

      for (let step = 0; step < maxSteps; step++) {
        const gridX = Math.floor(x / resolution)
        const gridY = Math.floor(y / resolution)
        if (gridX <= 2 || gridX >= w - 3 || gridY <= 2 || gridY >= h - 3) break

        const edgeStrength = getContourEdgeStrength(gridX, gridY, w, h, grid)
        const gridKey = gridY * w + gridX
        if (gridKey === lastGridKey) {
          stuckCount++
          if (stuckCount > 3) break
        } else {
          stuckCount = 0
          lastGridKey = gridKey
        }

        if (edgeStrength < threshold) {
          lowStrengthCount++
          if (lowStrengthCount > 8) break
        } else {
          lowStrengthCount = 0
        }

        let angle: number
        switch (s.contourFlowDirection) {
          case "horizontal":
            angle = 0
            break
          case "vertical":
            angle = Math.PI / 2
            break
          case "angled-right":
            angle = Math.PI / 4
            break
          case "angled-left":
            angle = -Math.PI / 4
            break
          case "radial":
            angle =
              Math.atan2(y - p.height / 2, x - p.width / 2) + Math.PI / 2
            break
          default:
            angle =
              getContourGradientAngle(gridX, gridY, w, h, grid) + Math.PI / 2
            break
        }

        if (lastAngle !== null) {
          let angleDiff = angle - lastAngle
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
          if (Math.abs(angleDiff) > Math.PI / 2.5) {
            angle = lastAngle + Math.sign(angleDiff) * (Math.PI / 2.5)
          }
        }
        lastAngle = angle

        if (dir === -1) {
          points.unshift({ x, y, strength: edgeStrength })
        } else {
          points.push({ x, y, strength: edgeStrength })
        }

        x += Math.cos(angle) * stepSize * dir
        y += Math.sin(angle) * stepSize * dir
      }
    }
    return points
  }

  let previousKey: string | undefined
  let previous: Contour[] = []

  return (s: AsciiSettings, noiseSeed?: number) => {
    const key = [
      p.width, p.height, s.contourSmoothness, s.contourMinStrength,
      s.contourFlowDirection, s.sketchDensity, s.sketchWobble, noiseSeed,
    ].join(",")
    if (key === previousKey) return previous
    const { grid, w, h, res } = computeContourGrid(s)

    const minStrength = s.contourMinStrength / 100
    const seedThreshold = 0.02 + minStrength * 0.5
    const density = s.sketchDensity / 100
    const spacing = Math.max(1, Math.floor(8 - density * 6))
    const visited = new Set<string>()
    const lines: Contour[] = []

    const edgePoints: Array<{
      gx: number
      gy: number
      strength: number
    }> = []
    for (let gy = 3; gy < h - 3; gy += spacing) {
      for (let gx = 3; gx < w - 3; gx += spacing) {
        const edgeStrength = getContourEdgeStrength(gx, gy, w, h, grid)
        if (edgeStrength > seedThreshold) {
          edgePoints.push({ gx, gy, strength: edgeStrength })
        }
      }
    }
    edgePoints.sort((a, b) => b.strength - a.strength)

    const maxLines = Math.floor(50 + density * 200)

    for (const pt of edgePoints) {
      if (lines.length >= maxLines) break
      const visitKey = `${Math.floor(pt.gy / 3)},${Math.floor(pt.gx / 3)}`
      if (visited.has(visitKey)) continue
      visited.add(visitKey)

      const points = traceContourLine(
        pt.gx * res,
        pt.gy * res,
        w,
        h,
        grid,
        res,
        s,
      )
      if (points.length < 8) continue
      const vertices = points.map((pt, i) => {
        const wobble = s.sketchWobble * p.noise(i * 0.1, 0)
        return wobblePoint(pt.x, pt.y, wobble, i * 0.01)
      })
      lines.push({
        path: splinePath(vertices),
        midPoint: points[Math.floor(points.length / 2)],
        avgStrength: points.reduce((sum, pt) => sum + pt.strength, 0) / points.length,
      })
    }

    previousKey = key
    previous = lines
    return lines
  }
}
