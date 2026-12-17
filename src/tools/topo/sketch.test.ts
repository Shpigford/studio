import type p5 from 'p5'
import { afterEach, expect, it, vi } from 'vitest'
import { beginPreview, finishPreview, disposePreview } from '@/lib/preview'
import { createTopoSketch } from './sketch'
import type { TopoGeometry, TopoSettings } from './types'

afterEach(() => {
  finishPreview()
  vi.unstubAllGlobals()
})

function mountSketch() {
  const curve = vi.fn()
  vi.stubGlobal('Path2D', class {
    moveTo() {}
    lineTo() {}
    bezierCurveTo = curve
  })
  const noop = () => {}
  let samples = 0
  const p = {
    width: 400, height: 400, drawingContext: { stroke: noop },
    resizeCanvas(w: number, h: number) { Object.assign(p, { width: w, height: h }) },
    background: noop, noiseDetail: noop, noiseSeed: noop, randomSeed: noop,
    colorMode: noop, noFill: noop, strokeCap: noop, strokeJoin: noop, strokeWeight: noop,
    noise(x: number) { samples++; return x },
    lerp: (a: number, b: number, t: number) => a + (b - a) * t,
  } as unknown as p5
  const current = {
    canvasPreset: 'custom', customWidth: 400, customHeight: 400,
    noiseScale: 0.1, contourLevels: 3, colorMode: 'single', smoothing: 0, seed: 1,
  } as TopoSettings
  const geometry = { current: null as TopoGeometry | null }
  createTopoSketch(p, { current }, geometry)
  p.redraw = async () => p.draw()
  p.draw()
  return { p, current, curve, geometry, samples: () => samples }
}

it('keeps exact threshold ties in order and reuses elevation for level and style edits', () => {
  const { p, current, curve, geometry, samples } = mountSketch()
  expect(geometry.current!.contours.map(c => c.points[0].x)).toEqual([100, 200, 300])
  expect(samples()).toBeGreaterThan(0)
  const initial = samples()

  current.contourLevels = 1
  p.draw()
  expect(geometry.current!.contours).toHaveLength(1)
  expect(curve).not.toHaveBeenCalled()
  current.smoothing = 50
  p.draw()
  expect(curve).toHaveBeenCalled()
  expect(samples()).toBe(initial)
  current.seed++
  p.draw()
  expect(samples()).toBe(2 * initial)
})

it('resamples terrain at equal scale on both axes when the canvas changes shape', () => {
  const { p, current, geometry } = mountSketch()
  // Contours of x + y should keep a slope of -1 in canvas pixels.
  p.noise = (x: number, y = 0) => x + y
  for (const [width, height] of [[1200, 630], [1080, 1920]]) {
    current.customWidth = width
    current.customHeight = height
    p.draw()
    const { points } = geometry.current!.contours[0]
    const first = points[0]
    const last = points[points.length - 1]
    expect(first.x + first.y).toBeCloseTo(last.x + last.y)
  }
})

it('coalesces terrain changes, ignores stale replies and resolves pending work on release', () => {
  vi.stubGlobal('window', new EventTarget())
  const post = vi.fn()
  const terminate = vi.fn()
  let reply: () => void
  vi.stubGlobal('Worker', class {
    onmessage!: (event: { data: never[] }) => void
    terminate = terminate
    postMessage = post
    constructor() {
      reply = () => this.onmessage({ data: [] })
    }
  })
  const { p, current, geometry } = mountSketch()
  beginPreview()
  current.contourLevels = 5
  p.draw()
  current.contourLevels = 7
  p.draw()
  expect(post).toHaveBeenCalledOnce()
  reply!()
  expect(geometry.current!.contours).toHaveLength(3)
  expect(post).toHaveBeenCalledTimes(2)
  expect(post.mock.calls[1][0].levels).toBe(7)
  finishPreview()
  expect(terminate).toHaveBeenCalledOnce()
  expect(geometry.current!.contours).toHaveLength(7)
  disposePreview(p)
})
