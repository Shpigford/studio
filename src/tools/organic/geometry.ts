import type { DrawingMath } from '@/lib/drawing-math'
import type { OrganicSettings, PathPoint } from './types'

export function generatePaths(p: DrawingMath, s: OrganicSettings): PathPoint[][] {
  switch (s.pathType) {
    case 'flowField': return generateFlowFieldPaths(s)
    case 'wandering': return generateWanderingPaths(s)
    case 'waves': return generateWavePaths(s)
    default: return generateFlowFieldPaths(s)
  }

  function generateFlowFieldPaths(s: OrganicSettings): PathPoint[][] {
    const paths: PathPoint[][] = []
    const opts = s.flowField
    const w = p.width
    const h = p.height

    for (let i = 0; i < s.pathCount; i++) {
      const path: PathPoint[] = []
      let x = p.random(w)
      let y = p.random(h)

      for (let step = 0; step < opts.steps; step++) {
        path.push({ x, y })

        const angle = p.noise(x * opts.noiseScale, y * opts.noiseScale) * p.TWO_PI * opts.turbulence
        x += Math.cos(angle) * opts.stepLength
        y += Math.sin(angle) * opts.stepLength

        if (x < 0 || x > w || y < 0 || y > h) break
      }

      if (path.length > 2) paths.push(path)
    }

    return paths
  }

  function generateWanderingPaths(s: OrganicSettings): PathPoint[][] {
    const paths: PathPoint[][] = []
    const opts = s.wandering
    const margin = 50
    const w = p.width
    const h = p.height

    for (let i = 0; i < s.pathCount; i++) {
      const path: PathPoint[] = []
      let x = p.random(margin, w - margin)
      let y = p.random(margin, h - margin)
      let angle = p.random(p.TWO_PI)
      let momentum = angle

      for (let step = 0; step < opts.steps; step++) {
        path.push({ x, y })

        const angleChange = (p.random(-1, 1) * opts.angleVar + p.noise(x * 0.01, y * 0.01) * 0.5) * p.PI
        angle += angleChange
        angle = p.lerp(momentum, angle, 1 - opts.momentum)
        momentum = angle

        if (opts.attraction > 0) {
          const toCenter = Math.atan2(h / 2 - y, w / 2 - x)
          angle = p.lerp(angle, toCenter, opts.attraction * 0.1)
        }

        const edgePush = 0.15
        if (x < margin) angle = p.lerp(angle, 0, edgePush)
        if (x > w - margin) angle = p.lerp(angle, p.PI, edgePush)
        if (y < margin) angle = p.lerp(angle, p.HALF_PI, edgePush)
        if (y > h - margin) angle = p.lerp(angle, -p.HALF_PI, edgePush)

        x += Math.cos(angle) * opts.stepLength
        y += Math.sin(angle) * opts.stepLength

        x = p.constrain(x, 0, w)
        y = p.constrain(y, 0, h)
      }

      if (path.length > 2) paths.push(path)
    }

    return paths
  }

  function generateWavePaths(s: OrganicSettings): PathPoint[][] {
    const paths: PathPoint[][] = []
    const opts = s.waves
    const variationAmount = opts.variation / 100
    const w = p.width
    const h = p.height

    for (let wv = 0; wv < opts.count; wv++) {
      const path: PathPoint[] = []
      const baseY = (wv + 1) / (opts.count + 1) * h

      const noiseOffsetX = wv * 173.7 + p.random(500)
      const noiseOffsetY = wv * 289.3 + p.random(500)
      const noiseOffsetAmp = wv * 412.9 + p.random(500)

      const baseFreqMult = 1 + (p.random(-0.5, 0.5) * variationAmount)
      const basePhase = p.random(p.TWO_PI) * variationAmount

      for (let x = -50; x <= w + 50; x += 3) {
        const t = (x + 50) / (w + 100)

        const ampNoise = p.noise(t * 2 + noiseOffsetAmp, wv * 50) * 2 - 1
        const ampMult = 1 + ampNoise * variationAmount * 0.7

        const yDisplacement = (p.noise(t * 3 + noiseOffsetY, wv * 77) * 2 - 1) * 80 * variationAmount
        const phaseShift = p.noise(t * 1.5 + noiseOffsetX, wv * 33) * p.TWO_PI * variationAmount

        let y = baseY + yDisplacement

        for (let hm = 1; hm <= opts.harmonics; hm++) {
          const amp = (opts.amplitude / hm) * ampMult
          const freq = opts.frequency * hm * baseFreqMult
          y += Math.sin(x * freq + basePhase + phaseShift * hm) * amp
        }

        path.push({ x, y })
      }

      paths.push(path)
    }

    return paths
  }
}

export function processPath(p: DrawingMath, path: PathPoint[], pathIndex: number, s: OrganicSettings) {
  const len = path.length
  const hasWobble = s.wobble > 0
  const hasRoughness = s.roughness > 0
  const wobbleAmt = s.wobble * 0.5
  const roughAmt = s.roughness * 0.1
  // Pre-apply organic effects to all points
  // Use flat arrays to avoid object allocation
  const px = new Float32Array(len)
  const py = new Float32Array(len)

  for (let i = 0; i < len; i++) {
    let x = path[i].x
    let y = path[i].y

    if (hasWobble) {
      const ws = 0.02
      x += p.noise(i * ws, pathIndex, 0) * wobbleAmt - wobbleAmt / 2
      y += p.noise(i * ws, pathIndex, 100) * wobbleAmt - wobbleAmt / 2
    }
    if (hasRoughness) {
      x += p.random(-roughAmt, roughAmt)
      y += p.random(-roughAmt, roughAmt)
    }

    px[i] = x
    py[i] = y
  }
  return { px, py }
}
