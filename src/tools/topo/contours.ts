import type { ContourPath, Point } from './types'

export const GRID_SIZE = 200

interface Segment {
  p1: Point
  p2: Point
  level: number
}

export type Terrain = { elevationField: number[][]; width: number; height: number; levels: number }

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

export function extractContours({ elevationField, width, height, levels }: Terrain, segmentLimit = Infinity) {
  const contours: ContourPath[] = []

  const buckets = Array.from({ length: levels }, (): Segment[] => [])
  const cellWidth = width / GRID_SIZE
  const cellHeight = height / GRID_SIZE

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tl = elevationField[y][x]
      const tr = elevationField[y][x + 1]
      const br = elevationField[y + 1][x + 1]
      const bl = elevationField[y + 1][x]

      // Only thresholds in (min, max] cross the cell. Start one early
      // for floating point ties and retain row-major order within each level.
      const first = Math.max(0, Math.floor(Math.min(tl, tr, br, bl) * (levels + 1)) - 1)
      const max = Math.max(tl, tr, br, bl)
      for (let level = first; level < levels; level++) {
        const threshold = (level + 1) / (levels + 1)
        if (threshold > max) break
        let caseIndex = 0
        if (tl >= threshold) caseIndex |= 8
        if (tr >= threshold) caseIndex |= 4
        if (br >= threshold) caseIndex |= 2
        if (bl >= threshold) caseIndex |= 1

        if (caseIndex === 15) continue

        const cellX = x * cellWidth
        const cellY = y * cellHeight

        const top = lerp(cellX, cellX + cellWidth, (threshold - tl) / (tr - tl))
        const right = lerp(cellY, cellY + cellHeight, (threshold - tr) / (br - tr))
        const bottom = lerp(cellX, cellX + cellWidth, (threshold - bl) / (br - bl))
        const left = lerp(cellY, cellY + cellHeight, (threshold - tl) / (bl - tl))

        const pts = getMarchingSquaresPoints(caseIndex, cellX, cellY, cellWidth, cellHeight, top, right, bottom, left)

        for (const seg of pts) {
          if (--segmentLimit < 0) throw new RangeError("Too many segments. Reduce contourLevels.")
          buckets[level].push({ p1: seg.p1, p2: seg.p2, level: level / levels })
        }
      }
    }
  }

  for (const segments of buckets) contours.push(...connectSegments(segments, height))
  return contours
}

function getMarchingSquaresPoints(
  caseIndex: number, cx: number, cy: number, cw: number, ch: number,
  top: number, right: number, bottom: number, left: number,
): { p1: Point; p2: Point }[] {
  const segments: { p1: Point; p2: Point }[] = []
  const topPt: Point = { x: top, y: cy }
  const rightPt: Point = { x: cx + cw, y: right }
  const bottomPt: Point = { x: bottom, y: cy + ch }
  const leftPt: Point = { x: cx, y: left }

  switch (caseIndex) {
    case 1: segments.push({ p1: leftPt, p2: bottomPt }); break
    case 2: segments.push({ p1: bottomPt, p2: rightPt }); break
    case 3: segments.push({ p1: leftPt, p2: rightPt }); break
    case 4: segments.push({ p1: topPt, p2: rightPt }); break
    case 5:
      segments.push({ p1: leftPt, p2: topPt })
      segments.push({ p1: bottomPt, p2: rightPt })
      break
    case 6: segments.push({ p1: topPt, p2: bottomPt }); break
    case 7: segments.push({ p1: leftPt, p2: topPt }); break
    case 8: segments.push({ p1: topPt, p2: leftPt }); break
    case 9: segments.push({ p1: topPt, p2: bottomPt }); break
    case 10:
      segments.push({ p1: topPt, p2: rightPt })
      segments.push({ p1: leftPt, p2: bottomPt })
      break
    case 11: segments.push({ p1: topPt, p2: rightPt }); break
    case 12: segments.push({ p1: leftPt, p2: rightPt }); break
    case 13: segments.push({ p1: bottomPt, p2: rightPt }); break
    case 14: segments.push({ p1: leftPt, p2: bottomPt }); break
  }

  return segments
}

function connectSegments(segments: Segment[], height: number): ContourPath[] {
  if (segments.length === 0) return []

  // Pack the half-pixel coordinates without allocating strings per lookup.
  const stride = Math.ceil(height * 2) + 1
  function pointKey(pt: Point) {
    return Math.round(pt.x * 2) * stride + Math.round(pt.y * 2)
  }

  // Build adjacency: map from point key → list of {segIndex, whichEnd}
  const adj = new Map<number, { idx: number; end: 1 | 2 }[]>()
  function addToAdj(key: number, idx: number, end: 1 | 2) {
    let list = adj.get(key)
    if (!list) { list = []; adj.set(key, list) }
    list.push({ idx, end })
  }
  for (let i = 0; i < segments.length; i++) {
    addToAdj(pointKey(segments[i].p1), i, 1)
    addToAdj(pointKey(segments[i].p2), i, 2)
  }

  const used = new Uint8Array(segments.length)
  const paths: ContourPath[] = []

  for (let i = 0; i < segments.length; i++) {
    if (used[i]) continue
    used[i] = 1

    const points: Point[] = [segments[i].p1, segments[i].p2]
    const level = segments[i].level

    // Extend forward from the end
    let searching = true
    while (searching) {
      searching = false
      const endKey = pointKey(points[points.length - 1])
      const candidates = adj.get(endKey)
      if (candidates) {
        for (const c of candidates) {
          if (used[c.idx]) continue
          used[c.idx] = 1
          const seg = segments[c.idx]
          points.push(c.end === 1 ? seg.p2 : seg.p1)
          searching = true
          break
        }
      }
    }

    // Extend backward from the start
    searching = true
    while (searching) {
      searching = false
      const startKey = pointKey(points[0])
      const candidates = adj.get(startKey)
      if (candidates) {
        for (const c of candidates) {
          if (used[c.idx]) continue
          used[c.idx] = 1
          const seg = segments[c.idx]
          points.unshift(c.end === 2 ? seg.p1 : seg.p2)
          searching = true
          break
        }
      }
    }

    if (points.length >= 2) {
      paths.push({ points, level })
    }
  }

  return paths
}
