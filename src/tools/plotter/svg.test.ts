import { expect, it } from 'vitest'
import { renderSvg } from '@/lib/svg-job'
import type { PlotterGeometry } from './types'

it('preserves packed path precision, order and paint through repeated worker copies', () => {
  const path = {
    type: 'path' as const, color: '#123456', strokeWeight: 1.5,
    points: new Float64Array([1234.5049999, -2.126, 25, 4, 7.5, 6]),
    closed: false, filled: false,
  }
  const geometry: PlotterGeometry = {
    width: 2048, height: 2048, margin: 0, bgColor: '#fff',
    elements: [path, { ...path, closed: true, filled: true }, { ...path, points: path.points.slice(0, 2) }],
  }
  const render = () => renderSvg({ tool: 'plotter', args: [structuredClone(geometry)] })
  const svg = render()
  expect(svg).toContain('<polyline points="1234.5,-2.13 25,4 7.5,6" fill="none" stroke="#123456"')
  expect(svg).toContain('<polygon points="1234.5,-2.13 25,4 7.5,6" fill="#123456"')
  expect(svg?.match(/<poly/g)).toHaveLength(2)
  expect(render()).toEqual(svg)
})
