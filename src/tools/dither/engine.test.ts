import { afterEach, expect, it, vi } from "vitest"
import { forEachCell, generateGradientGrid, processImageToGrid, readImagePixels, renderDither, type EngineSettings } from "./engine"
import { generateDitherSvg } from "./svg"

const settings: EngineSettings = {
  shape: "square", style: "threshold", pattern: "bayer2", mode: "image",
  cellSize: 3, angle: 0, scale: 100, offsetX: 0, offsetY: 0,
  palette: ["#123456", "#abcdef"], percentages: [50, 50],
}

afterEach(() => vi.unstubAllGlobals())

it("uploads one RGBA pixel per cell and scales to the same rounded dimensions as SVG", () => {
  const { cols, rows } = generateGradientGrid("linear", 7, 3, 5, 0)
  const grid = [[0.5, 0.5, 0.5], [0.5, 0.5, 0.5]]
  const data = new Uint8ClampedArray(24)
  const putImageData = vi.fn()
  vi.stubGlobal("OffscreenCanvas", class {
    getContext() {
      return { createImageData: () => ({ data }), putImageData }
    }
  })
  const ctx = { drawImage: vi.fn(), imageSmoothingEnabled: true }
  renderDither(ctx as unknown as CanvasRenderingContext2D, grid, cols, rows, settings)
  const a = [18, 52, 86, 255], b = [171, 205, 239, 255]
  expect([...data]).toEqual([...a, ...b, ...a, ...b, ...a, ...b])
  expect(putImageData).toHaveBeenCalledOnce()
  expect(ctx.imageSmoothingEnabled).toBe(false)
  expect(ctx.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 9, 6)
  const svg = generateDitherSvg(grid, cols, rows, settings)
  expect(svg).toContain('viewBox="0 0 9 6"')
  expect(svg.match(/<rect x="\d+" y="\d+"/g)).toEqual([
    '<rect x="0" y="0"', '<rect x="6" y="0"', '<rect x="3" y="3"',
  ])
})

it("includes palette boundaries and preserves fractional sizes in scaled mode", () => {
  const cells: number[][] = []
  forEachCell([[0.25, 0.5, 1]], 3, 1, {
    ...settings, style: "scaled", percentages: [25, 75],
  }, (_x, _y, color, size) => cells.push([color, size]))
  expect(cells).toEqual([[0, 0.75], [1, 0.5], [1, 0]])
})

it("uses the last color when every palette weight is zero", () => {
  const visit = vi.fn()
  forEachCell([[0]], 1, 1, { ...settings, percentages: [NaN, NaN] }, visit)
  expect(visit).toHaveBeenCalledWith(0, 0, 1, 1)
})

it("keeps non-Bayer patterns and radial offsets in the streamed path", () => {
  const colors: number[] = []
  forEachCell([[0.6, 0.6]], 2, 1, {
    ...settings, pattern: "lines", mode: "radial", offsetX: -50, offsetY: -50,
    percentages: [40, 60],
  }, (_x, _y, color) => colors.push(color))
  expect(colors).toEqual([0, 1])
})

it.each([2, 4, 8])("tiles Bayer %i runs without losing the last partial period or mixing rows", period => {
  const cols = 35
  const s = { ...settings, pattern: "bayer" + period, palette: ["red", "green", "blue"], percentages: [33, 34, 33] }
  const grid = [new Float64Array(cols).fill(0.5), new Float64Array(cols).fill(1)]
  grid[1][cols - 1] = 0
  const expected: string[] = []
  forEachCell(grid, cols, 2, s, (_x, _y, color) => expected.push(s.palette[color]))
  const svg = generateDitherSvg(grid, cols, 2, s)
  const tiles = [...svg.matchAll(/<pattern [^>]+>(.*?)<\/pattern>/g)].map(m =>
    [...m[1].matchAll(/fill="(\w+)"/g)].map(color => color[1]))
  const actual: string[] = []
  for (const match of svg.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="3" fill="url\(#p(\d+)\)"/g)) {
    const [, x, y, width, id] = match.map(Number)
    expect(x / 3 + cols * y / 3).toBe(actual.length)
    for (let i = 0; i < width / 3; i++) actual.push(tiles[id][i % period])
  }
  expect(actual).toEqual(expected)
})

it.each(["circle", "diamond"])("copies the %s stamp and background without bleeding across cells", shape => {
  const pen = {
    fillRect: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(),
    closePath: vi.fn(), fill: vi.fn(),
    getImageData: () => ({ data: new Uint32Array([1, 2, 3, 4, 5, 5, 5, 5]) }),
  }
  vi.stubGlobal("OffscreenCanvas", class { getContext() { return pen } })
  const pixels = new Uint32Array(256 * 256)
  const ctx = { createImageData: () => ({ data: pixels }), putImageData: vi.fn() }
  const grid = Array.from({ length: 128 }, () => new Float64Array(128).fill(1))
  grid[0][0] = grid[127][127] = 0
  renderDither(ctx as unknown as CanvasRenderingContext2D, grid, 128, 128,
    { ...settings, shape, cellSize: 2 })
  expect(pen.fill).toHaveBeenCalledOnce()
  expect([...pixels.slice(0, 4)]).toEqual([1, 2, 5, 5])
  expect([...pixels.slice(256, 260)]).toEqual([3, 4, 5, 5])
  expect([...pixels.slice(-4)]).toEqual([5, 5, 3, 4])
  expect(ctx.putImageData).toHaveBeenCalledOnce()
  const svg = generateDitherSvg(grid, 128, 128, { ...settings, shape, cellSize: 2 })
  expect(svg).toContain('<pattern id="p0"')
  expect(svg).toContain('<rect width="4" height="2" fill="#abcdef"/>')
  expect(svg).toContain(shape === "circle" ? '<circle cx="1" cy="1" r="1"/>' : '<polygon points="1,0 2,1 1,2 0,1"/>')
})

it("reuses one image readback for cell-size changes, including partial edge cells", () => {
  const data = new Uint8ClampedArray([
    255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255,
    0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 255,
  ])
  const getImageData = vi.fn(() => ({ width: 3, height: 2, data }))
  const ctx = { drawImage: vi.fn(), getImageData }
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => ctx }) })
  const pixels = readImagePixels({ width: 3, height: 2 } as HTMLImageElement)
  const { grid, rows, cols } = processImageToGrid(pixels, 2)
  expect([cols, rows]).toEqual([2, 1])
  expect(grid[0][0]).toBeCloseTo((0.299 + 0.587 + 1) / 4)
  expect(grid[0][1]).toBeCloseTo(0.114 / 2)
  expect(processImageToGrid(pixels, 1).grid[0][2]).toBeCloseTo(0.114)
  expect(getImageData).toHaveBeenCalledOnce()
})
