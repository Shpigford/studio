type Point = { x: number; y: number }

// Convert p5's Catmull-Rom spline to cubic Béziers. Topo explicitly repeats
// both endpoints, while ASCII passes each vertex once.
export function splinePath(points: Point[], repeatEnds = false) {
  const path = new Path2D()
  path.moveTo(points[0].x, points[0].y)
  const extra = repeatEnds ? 1 : 0
  const last = points.length - 1
  const point = (i: number) => points[Math.max(0, Math.min(last, i))]
  for (let i = -extra; i < last + extra; i++) {
    const a = point(i - 1), b = point(i), c = point(i + 1), d = point(i + 2)
    path.bezierCurveTo(
      b.x + (c.x - a.x) / 6, b.y + (c.y - a.y) / 6,
      c.x + (b.x - d.x) / 6, c.y + (b.y - d.y) / 6,
      c.x, c.y,
    )
  }
  return path
}
