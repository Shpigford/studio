type Point = { x: number; y: number }
type Region = { cells: Point[]; boundary?: Point[] }

export function createBlockCache(cachedPixels: ImageData) {
  let previousLevels: number | undefined
  let regions: Region[] = []
  const imgW = cachedPixels.width
  const imgH = cachedPixels.height
  const baseRes = Math.max(2, Math.floor(Math.min(imgW, imgH) / 150))
  const w = Math.ceil(imgW / baseRes)
  const h = Math.ceil(imgH / baseRes)

  function getPixelLevel(r: number, g: number, b: number, levels: number) {
    const brightness = (r * 0.299 + g * 0.587 + b * 0.114) / 255
    return Math.min(Math.floor(brightness * levels), levels - 1)
  }

  function findBlockRegions(grid: Int32Array) {
    const visited = new Uint8Array(w * h)
    const regions: Region[] = []

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x
        if (visited[idx]) continue
        const level = grid[idx]
        const region: Region = { cells: [] }
        const stack = [{ x, y }]
        while (stack.length > 0) {
          const { x: cx, y: cy } = stack.pop()!
          const cIdx = cy * w + cx
          if (cx < 0 || cx >= w || cy < 0 || cy >= h) continue
          if (visited[cIdx] || grid[cIdx] !== level) continue
          visited[cIdx] = 1
          region.cells.push({ x: cx, y: cy })
          stack.push({ x: cx + 1, y: cy })
          stack.push({ x: cx - 1, y: cy })
          stack.push({ x: cx, y: cy + 1 })
          stack.push({ x: cx, y: cy - 1 })
        }
        regions.push(region)
      }
    }
    return regions
  }

  return (levels: number) => {
    if (previousLevels === levels) return { regions, res: baseRes }
    const grid = new Int32Array(w * h)
    for (let gy = 0; gy < h; gy++) {
      for (let gx = 0; gx < w; gx++) {
        const px = Math.min(gx * baseRes, imgW - 1)
        const py = Math.min(gy * baseRes, imgH - 1)
        const idx = (py * imgW + px) * 4
        grid[gy * w + gx] = getPixelLevel(
          cachedPixels.data[idx],
          cachedPixels.data[idx + 1],
          cachedPixels.data[idx + 2],
          levels,
        )
      }
    }
    regions = findBlockRegions(grid)
    previousLevels = levels
    return { regions, res: baseRes }
  }
}

export function regionBoundary(region: Region, res: number) {
  return region.boundary ??= traceRegionBoundary(region, res)
}

function traceRegionBoundary(region: Region, res: number) {
  if (region.cells.length === 0) return []
  const cellSet = new Set(region.cells.map((c) => `${c.x},${c.y}`))
  const isInRegion = (x: number, y: number) => cellSet.has(`${x},${y}`)
  const edges = new Map<string, { x: number; y: number }>()

  for (const cell of region.cells) {
    const cx = cell.x
    const cy = cell.y
    if (!isInRegion(cx, cy - 1))
      edges.set(`${cx},${cy}`, { x: cx + 1, y: cy })
    if (!isInRegion(cx + 1, cy))
      edges.set(`${cx + 1},${cy}`, { x: cx + 1, y: cy + 1 })
    if (!isInRegion(cx, cy + 1))
      edges.set(`${cx + 1},${cy + 1}`, { x: cx, y: cy + 1 })
    if (!isInRegion(cx - 1, cy))
      edges.set(`${cx},${cy + 1}`, { x: cx, y: cy })
  }

  if (edges.size === 0) return []

  const points: Array<{ x: number; y: number }> = []
  const usedEdges = new Set<string>()
  const [startKey] = edges.keys()
  let currentKey = startKey
  const maxIter = edges.size + 10
  let iter = 0

  while (iter < maxIter) {
    if (usedEdges.has(currentKey)) break
    usedEdges.add(currentKey)
    const [sx, sy] = currentKey.split(",").map(Number)
    points.push({ x: sx * res, y: sy * res })
    const next = edges.get(currentKey)
    if (!next) break
    currentKey = `${next.x},${next.y}`
    iter++
  }
  return points
}
