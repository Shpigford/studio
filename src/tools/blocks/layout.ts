import { seededRandom } from '@/lib/math'
import type { BlocksGeometry, BlocksSettings, PolyBlock, RectBlock } from './types'

export function pickColor(rng: () => number, colorDensity: number, colors: string[]): string {
  if (rng() < colorDensity) {
    return colors[Math.floor(rng() * 3) % colors.length]
  }
  return colors[Math.floor(rng() * 2 + 3) % colors.length]
}

export function layout(s: BlocksSettings, width: number, height: number): BlocksGeometry {
  const rng = seededRandom(s.seed)
  const geometry: BlocksGeometry = { width, height, rects: [], polys: [] }
  switch (s.patternType) {
    case 'mondrian': geometry.rects = generateMondrian(rng, s); break
    case 'grid': geometry.rects = generateGrid(rng, s); break
    case 'horizontal': geometry.rects = generateHorizontal(rng, s); break
    case 'diagonal': geometry.polys = generateDiagonal(rng, s); break
  }
  return geometry

  function generateMondrian(rng: () => number, s: BlocksSettings): RectBlock[] {
    const blocks: RectBlock[] = []
    const asymmetry = s.asymmetry / 100

    function subdivide(x: number, y: number, w: number, h: number, depth: number) {
      if (depth <= 0 || w < 50 || h < 50) {
        blocks.push({ x, y, w, h })
        return
      }

      const splitVertical = w > h
        ? rng() < 0.5 + asymmetry * 0.3
        : rng() < 0.5 - asymmetry * 0.3

      if (splitVertical && w > 80) {
        const minSplit = 0.2 + (1 - asymmetry) * 0.15
        const maxSplit = 0.8 - (1 - asymmetry) * 0.15
        const split = rng() * (maxSplit - minSplit) + minSplit
        const w1 = w * split
        subdivide(x, y, w1, h, depth - 1)
        subdivide(x + w1, y, w - w1, h, depth - 1)
      } else if (h > 80) {
        const minSplit = 0.2 + (1 - asymmetry) * 0.15
        const maxSplit = 0.8 - (1 - asymmetry) * 0.15
        const split = rng() * (maxSplit - minSplit) + minSplit
        const h1 = h * split
        subdivide(x, y, w, h1, depth - 1)
        subdivide(x, y + h1, w, h - h1, depth - 1)
      } else {
        blocks.push({ x, y, w, h })
      }
    }

    subdivide(0, 0, width, height, s.complexity + 2)
    return blocks
  }

  function generateGrid(rng: () => number, s: BlocksSettings): RectBlock[] {
    const divisions = s.gridDivisions
    const cellW = width / divisions
    const cellH = height / divisions
    const occupied: boolean[][] = Array.from({ length: divisions }, () =>
      Array(divisions).fill(false) as boolean[],
    )
    const blocks: RectBlock[] = []

    // Place larger blocks
    const numLarge = s.blockCount
    for (let i = 0; i < numLarge; i++) {
      const col = Math.floor(rng() * divisions)
      const row = Math.floor(rng() * divisions)
      if (occupied[row][col]) continue

      let spanW = 1
      let spanH = 1
      if (rng() > 0.4) spanW = Math.min(Math.floor(rng() * 2 + 2), divisions - col)
      if (rng() > 0.4) spanH = Math.min(Math.floor(rng() * 2 + 2), divisions - row)

      let canPlace = true
      for (let r = row; r < row + spanH && canPlace; r++) {
        for (let c = col; c < col + spanW && canPlace; c++) {
          if (occupied[r]?.[c]) canPlace = false
        }
      }

      if (canPlace) {
        for (let r = row; r < row + spanH; r++) {
          for (let c = col; c < col + spanW; c++) {
            occupied[r][c] = true
          }
        }
        blocks.push({ x: col * cellW, y: row * cellH, w: spanW * cellW, h: spanH * cellH })
      }
    }

    // Fill remaining cells
    for (let row = 0; row < divisions; row++) {
      for (let col = 0; col < divisions; col++) {
        if (!occupied[row][col]) {
          blocks.push({ x: col * cellW, y: row * cellH, w: cellW, h: cellH })
        }
      }
    }

    return blocks
  }

  function generateHorizontal(rng: () => number, s: BlocksSettings): RectBlock[] {
    const numBands = s.blockCount + 2
    const asymmetry = s.asymmetry / 100
    const blocks: RectBlock[] = []
    let y = 0

    for (let i = 0; i < numBands; i++) {
      const minH = height / numBands * 0.3
      const maxH = height / numBands * (1 + asymmetry)
      const h = Math.min(rng() * (maxH - minH) + minH, height - y)
      if (h <= 0) break

      let x = 0
      const numCols = Math.floor(rng() * s.complexity) + 1
      for (let j = 0; j < numCols; j++) {
        const w = j === numCols - 1
          ? width - x
          : rng() * (width / numCols) + (width / numCols * 0.5)
        blocks.push({ x, y, w: Math.min(w, width - x), h })
        x += w
        if (x >= width) break
      }

      y += h
      if (y >= height) break
    }

    return blocks
  }

  function generateDiagonal(rng: () => number, s: BlocksSettings): PolyBlock[] {
    const blocks: PolyBlock[] = []
    const numStrips = s.complexity + 3
    const stripWidth = (width + height) / numStrips

    for (let i = 0; i < numStrips; i++) {
      const numSections = Math.floor(rng() * s.complexity) + 1
      const sectionHeight = height / numSections

      for (let j = 0; j < numSections; j++) {
        const x1 = i * stripWidth - height + j * sectionHeight
        const y1 = j * sectionHeight
        const x2 = x1 + stripWidth
        const y2 = y1 + sectionHeight

        blocks.push({
          points: [
            { x: x1, y: y1 },
            { x: x2, y: y1 },
            { x: x2 + sectionHeight, y: y2 },
            { x: x1 + sectionHeight, y: y2 },
          ],
        })
      }
    }

    return blocks
  }
}
