import { forEachCell, type EngineSettings } from "./engine"

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function svgShape(
  shape: string,
  cx: number,
  cy: number,
  cellSize: number,
  sizeFactor: number,
): string {
  const half = round2((cellSize / 2) * sizeFactor)
  cx = round2(cx)
  cy = round2(cy)

  switch (shape) {
    case "circle":
      return `<circle cx="${cx}" cy="${cy}" r="${half}"/>`
    case "square": {
      const x = round2(cx - half)
      const y = round2(cy - half)
      const s = round2(half * 2)
      return `<rect x="${x}" y="${y}" width="${s}" height="${s}"/>`
    }
    case "diamond": {
      const pts = [
        `${cx},${round2(cy - half)}`,
        `${round2(cx + half)},${cy}`,
        `${cx},${round2(cy + half)}`,
        `${round2(cx - half)},${cy}`,
      ].join(" ")
      return `<polygon points="${pts}"/>`
    }
    default:
      return ""
  }
}

export function generateDitherSvg(
  luminanceGrid: ArrayLike<number>[],
  cols: number,
  rows: number,
  settings: EngineSettings,
): string {
  const cellSize = settings.cellSize
  const width = cols * cellSize
  const height = rows * cellSize

  const edges = settings.shape === "square" && settings.style === "threshold" ? ' shape-rendering="crispEdges"' : ''
  const header = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"${edges}>`
  if (settings.style === "threshold" &&
      settings.palette.length <= 16 && cols >= 32 && settings.pattern.startsWith("bayer")) {
    const tiles = tiledShapes(luminanceGrid, cols, rows, settings)
    if (tiles) return header + tiles + "</svg>"
  }

  // Stream directly into color groups instead of retaining a second grid.
  const groups = settings.palette.map(() => "")
  forEachCell(luminanceGrid, cols, rows, settings, (x, y, color, sizeFactor) => {
    if (color === groups.length - 1 || sizeFactor < 0.01) return
    groups[color] += svgShape(settings.shape, (x + 0.5) * cellSize, (y + 0.5) * cellSize, cellSize, sizeFactor)
  })
  let svg = header + `<rect width="100%" height="100%" fill="${settings.palette[settings.palette.length - 1]}"/>`
  groups.forEach((body, i) => {
    if (body) svg += `<g fill="${settings.palette[i]}" id="color-${i}">${body}</g>`
  })
  return svg + "</svg>"
}

// Pack one Bayer period into an integer (up to 8 palette indices, 4 bits each).
// Runs always start at a period boundary, including a clipped final tile.
function tiledShapes(grid: ArrayLike<number>[], cols: number, rows: number, s: EngineSettings) {
  const period = Number(s.pattern.slice(5))
  const size = s.cellSize
  const ids = new Map<number, number>()
  let defs = "", body = ""
  let start = 0, code = 0, previous: number | undefined
  function flush(end: number, y: number) {
    if (previous === undefined) return
    let id = ids.get(previous)
    if (id === undefined) {
      id = ids.size
      ids.set(previous, id)
      defs += `<pattern id="p${id}" patternUnits="userSpaceOnUse" width="${period * size}" height="${size}">`
      if (s.shape !== "square") {
        defs += `<rect width="${period * size}" height="${size}" fill="${s.palette[s.palette.length - 1]}"/>`
      }
      for (let i = 0; i < period; i++) {
        const index = (previous >>> (4 * i)) & 15
        const color = s.palette[index]
        if (s.shape === "square") {
          defs += `<rect x="${size * i}" width="${size}" height="${size}" fill="${color}"/>`
        } else if (index !== s.palette.length - 1) {
          defs += `<g fill="${color}">${svgShape(s.shape, size * (i + 0.5), size / 2, size, 1)}</g>`
        }
      }
      defs += "</pattern>"
    }
    body += `<rect x="${start * size}" y="${y * size}" width="${(end - start) * size}" height="${size}" fill="url(#p${id})"/>`
  }
  forEachCell(grid, cols, rows, s, (x, y, color) => {
    // High-entropy images can cost more to tile than to draw directly.
    if (ids.size > 512) return
    const offset = x % period
    code |= color << (4 * offset)
    if (offset !== period - 1 && x !== cols - 1) return
    if (code !== previous) {
      flush(x - offset, y)
      start = x - offset
      previous = code
    }
    code = 0
    if (x === cols - 1) {
      flush(cols, y)
      previous = undefined
    }
  })
  return ids.size > 512 ? null : `<defs>${defs}</defs>${body}`
}
