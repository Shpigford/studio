import type { TopoSettings, TopoGeometry, Point } from './types'
import { lerpColor } from '@/lib/color'
import { PALETTES } from './config'

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export function getContourColorHex(level: number, s: TopoSettings): string {
  switch (s.colorMode) {
    case 'elevation': {
      const col = lerpColor(s.lineColor || '#222222', s.bgColor, level * 0.7)
      return col
    }
    case 'palette': {
      const pal = PALETTES[s.palette] || PALETTES.mono
      const palIndex = Math.floor(level * (pal.length - 1))
      const palT = (level * (pal.length - 1)) % 1
      const c1 = pal[Math.min(palIndex, pal.length - 1)]
      const c2 = pal[Math.min(palIndex + 1, pal.length - 1)]
      return lerpColor(c1, c2, palT)
    }
    default:
      return s.lineColor || '#222222'
  }
}

/** Convert Catmull-Rom spline points to SVG cubic bezier path data. */
function catmullRomToSvgPath(points: Point[]): string {
  if (points.length < 2) return ''
  if (points.length === 2) {
    return `M${round2(points[0].x)},${round2(points[0].y)} L${round2(points[1].x)},${round2(points[1].y)}`
  }

  let d = `M${round2(points[0].x)},${round2(points[0].y)}`
  forEachCurve(points, (x1, y1, x2, y2, x, y) => {
    d += ` C${x1},${y1} ${x2},${y2} ${x},${y}`
  })
  return d
}

export function forEachCurve(points: Point[], curve: (x1: number, y1: number, x2: number, y2: number, x: number, y: number) => void) {
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i], p2 = points[i + 1]
    const p0 = points[i - 1] ?? p1, p3 = points[i + 2] ?? p2
    curve(
      round2(p1.x + (p2.x - p0.x) / 6), round2(p1.y + (p2.y - p0.y) / 6),
      round2(p2.x - (p3.x - p1.x) / 6), round2(p2.y - (p3.y - p1.y) / 6),
      round2(p2.x), round2(p2.y),
    )
  }
}

function pointsToSvgPath(points: Point[]): string {
  if (points.length < 2) return ''
  let d = `M${round2(points[0].x)},${round2(points[0].y)}`
  for (let i = 1; i < points.length; i++) {
    d += ` L${round2(points[i].x)},${round2(points[i].y)}`
  }
  return d
}

export function generateTopoSvg(
  geometry: TopoGeometry,
  settings: TopoSettings,
): string {
  const { contours, width, height } = geometry
  const useSmoothing = settings.smoothing > 0

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n`
  svg += `  <rect width="100%" height="100%" fill="${settings.bgColor}"/>\n`

  const pad = settings.margin
  const hasClip = pad > 0

  if (hasClip) {
    svg += `  <defs>\n`
    svg += `    <clipPath id="margin">\n`
    svg += `      <rect x="${pad}" y="${pad}" width="${width - pad * 2}" height="${height - pad * 2}"/>\n`
    svg += `    </clipPath>\n`
    svg += `  </defs>\n`
  }

  const groupAttrs = hasClip ? ` clip-path="url(#margin)"` : ''
  svg += `  <g fill="none" stroke-linecap="round" stroke-linejoin="round"${groupAttrs}>\n`

  for (const contour of contours) {
    if (contour.points.length < 2) continue

    const color = getContourColorHex(contour.level, settings)
    const opacity = settings.opacity / 100
    const d = useSmoothing && contour.points.length > 2
      ? catmullRomToSvgPath(contour.points)
      : pointsToSvgPath(contour.points)

    svg += `    <path d="${d}" stroke="${color}" stroke-width="${settings.strokeWeight}" stroke-opacity="${round2(opacity)}"/>\n`
  }

  svg += `  </g>\n`
  svg += `</svg>`
  return svg
}
