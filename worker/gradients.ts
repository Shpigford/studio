import { hexToRgb } from "@/lib/color"
import { gradientTime } from "@/tools/gradients/config"
import type { GradientsSettings } from "@/tools/gradients/types"
import { encode, type RasterFormat } from "./encode"

// CPU version of the Gradients fragment shader. The 289 possible simplex
// gradients and permutations are constant across frames and resolutions.
const permute = new Uint16Array(578)
const gradX = new Float64Array(289)
const gradY = new Float64Array(289)
for (let i = 0; i < 289; i++) {
  permute[i] = permute[i + 289] = ((i * 34 + 1) * i) % 289
  const x = 2 * (i % 41) / 41 - 1
  const h = Math.abs(x) - 0.5
  const a = x - Math.floor(x + 0.5)
  const norm = 130 * (1.79284291400159 - 0.85373472095314 * (a * a + h * h))
  gradX[i] = a * norm
  gradY[i] = h * norm
}

function corner(x: number, y: number, index: number) {
  const m = Math.max(.5 - x * x - y * y, 0)
  return m * m * m * m * (x * gradX[index] + y * gradY[index])
}

function noise(x: number, y: number) {
  const skew = (x + y) * .366025403784439
  const i = Math.floor(x + skew), j = Math.floor(y + skew)
  const unskew = (i + j) * .211324865405187
  const a = x - i + unskew, b = y - j + unskew
  const u = i - Math.floor(i / 289) * 289, v = j - Math.floor(j / 289) * 289
  const dx = a > b ? 1 : 0, dy = 1 - dx
  return corner(a, b, permute[permute[v] + u])
    + corner(a - dx + .211324865405187, b - dy + .211324865405187, permute[permute[v + dy] + u + dx])
    + corner(a - .577350269189626, b - .577350269189626, permute[permute[v + 1] + u + 1])
}

function fbm(x: number, y: number, octaves = 2) {
  if (octaves === 2) return (noise(x, y) + noise(x * 1.8, y * 1.8) * .55) / 1.55
  let value = 0, weight = 1, total = 0
  for (let i = 0; i < octaves; i++) {
    value += noise(x, y) * weight
    total += weight
    weight *= .55
    x *= 1.8
    y *= 1.8
  }
  return value / total
}

function wave(x: number, y: number, scale: number, phase: number) {
  return (Math.sin(x * scale + phase + fbm(x * .5, y * .5) * 3)
    + Math.sin(y * scale * .7 + phase * .8 + fbm(x * .6 + 3.3, y * .6 + 7.1) * 2.5)
    + Math.sin((x + y) * scale * .5 + phase * .6) * .5) / 2.5
}

function sample(values: Float32Array, stride: number, i: number, x: number, y: number) {
  const a = values[i] + (values[i + 1] - values[i]) * x
  const b = values[i + stride] + (values[i + stride + 1] - values[i + stride]) * x
  return a + (b - a) * y
}

function smooth(t: number) {
  return t * t * (3 - 2 * t)
}

function gradientFields(s: GradientsSettings) {
  const time = gradientTime(s.seed, s.frameTime)
  const scale = s.noiseScale * .4
  const angle = s.flowAngle * 3.14159 / 180
  const cos = Math.cos(angle), sin = Math.sin(angle)
  const fold = s.foldScale * .03
  const depth = s.depthIntensity / 100, highlights = s.highlightStrength / 100
  const distortion = s.curveDistortion / 100
  const slope = Math.abs(cos) + Math.abs(sin)
  const start = (1 - slope) * .5 * scale

  // Sample in rotated surface coordinates. A .01 normal offset is exactly
  // one or two grid cells, so adjacent samples share the expensive height work.
  const delta = s.noiseOctaves > 3 || s.noiseScale < 2.5 ? 2 : 1
  const density = 100 * delta
  const n = Math.ceil(scale * slope * density) + 2
  const stride = n + delta
  // Only the rotated canvas is visible inside its bounding square. Include
  // one cell for interpolation plus the normal offsets used by lighting.
  const center = scale * slope * density / 2
  const limit = scale * density / 2 + (1 + delta) * slope
  function outside(i: number, j: number) {
    const x = i - center, y = j - center
    return Math.abs(x * cos + y * sin) > limit || Math.abs(y * cos - x * sin) > limit
  }
  const heights = new Float32Array(stride * stride)
  const tones = new Float32Array(n * n)
  const shades = new Float32Array(n * n)
  const shine = new Float32Array(n * n)
  for (let j = 0; j < stride; j++) {
    const y = start + j / density
    for (let i = 0; i < stride; i++) {
      if (outside(i, j)) continue
      const x = start + i / density
      heights[j * stride + i] = wave(x, y, fold * .8, time * .015) * .5
        + fbm(x * .7 + time * .01, y * .7 + time * .01) * .3
        + wave(x * 1.3 + 2.2, y * 1.3 + 3.3, fold * 1.5, time * .012) * .2
    }
  }

  const lightLength = Math.sqrt(.5 ** 2 + .6 ** 2 + .8 ** 2)
  const halfLength = Math.sqrt(.5 ** 2 + .6 ** 2 + (.8 + lightLength) ** 2)
  for (let j = 0; j < n; j++) {
    const y = start + j / density
    for (let i = 0; i < n; i++) {
      if (outside(i, j)) continue
      const x = start + i / density
      const index = j * stride + i, h = heights[index]
      const nx = (h - heights[index + delta]) * 2
      const ny = (h - heights[index + delta * stride]) * 2
      const norm = Math.sqrt(nx * nx + ny * ny + .09)
      const light = nx * .5 + ny * .6 + .3 * .8
      const diffuse = Math.max(light / (norm * lightLength), 0)
      const spec = Math.pow(Math.max((light + .3 * lightLength) / (norm * halfLength), 0), 24)
      const fresnel = Math.pow(1 - .3 / norm, 2.5)
      const lighting = diffuse * .7 + spec * .4 + fresnel * .2 - .5

      const u = x + distortion * 2 * fbm(x * .4 + time * .02, y * .4 + time * .02)
      const v = y + distortion * 2 * fbm(x * .4 + 5.2 + time * .018, y * .4 + 1.3 + time * .018)
      const wx = u + distortion * (fbm(u * .6 + 1.7 + time * .015, v * .6 + 9.2 + time * .015) + h * .8)
      const wy = v + distortion * (fbm(u * .6 + 8.3 + time * .012, v * .6 + 2.8 + time * .012) + h * .48)

      const k = j * n + i
      tones[k] = x / scale + fbm(wx * .5, wy * .5, s.noiseOctaves) * s.noiseIntensity * .008
        + h * depth * .5 + lighting * depth * .4 + fresnel * highlights * .2
      shades[k] = 1 + lighting * highlights * .3 + h * s.shadowStrength * .0015
      shine[k] = spec * highlights * .15
    }
  }

  return { n, tones, shades, shine, time, cos, sin, density, scale, start }
}

export function gradientPixels(s: GradientsSettings, width: number, height: number) {
  const { n, tones, shades, shine, time, cos, sin, density, scale, start } = gradientFields(s)
  // Interpolate the smooth fields, then resolve color stops and grain at the
  // requested pixel resolution so closely spaced stops retain their sharp edges.
  const stops = [...s.colorStops].sort((a, b) => a.position - b.position)
    .map(stop => {
      const { r, g, b } = hexToRgb(stop.color)!
      return { r, g, b, t: stop.position / 100 }
    })
  const grainScale = 1 / (s.grainSize * 3)
  const contrast = s.contrast / 100, saturation = s.saturation / 100
  const pixels = new Uint8ClampedArray(width * height * 4)
  const grain = s.grainIntensity
  const brightness = s.brightness / 100
  let out = 0
  for (let row = 0; row < height; row++) {
    const v = (row + .5) / height - .5
    const grainY = ((row + .5) * grainScale + time * .3) * 78.233
    for (let col = 0; col < width; col++) {
      const u = (col + .5) / width - .5
      const x = ((u * cos - v * sin + .5) * scale - start) * density
      const y = ((u * sin + v * cos + .5) * scale - start) * density
      const i = Math.floor(x), j = Math.floor(y), pos = j * n + i
      const dx = x - i, dy = y - j
      const t = Math.min(1, Math.max(0, sample(tones, n, pos, dx, dy)))
      const shade = sample(shades, n, pos, dx, dy)
      let offset = sample(shine, n, pos, dx, dy)
      if (grain) {
        const hash = Math.sin(((col + .5) * grainScale + time * .3) * 12.9898 + grainY) * 43758.5453
        offset += (hash - Math.floor(hash) - .5) * grain * .003
      }
      let a = stops[0], b = a
      for (let k = 1; k < stops.length; k++) {
        if (t >= stops[k - 1].t && t <= stops[k].t) {
          a = stops[k - 1]
          b = stops[k]
          break
        }
      }
      const mix = b.t > a.t ? smooth(smooth((t - a.t) / (b.t - a.t))) : 0
      const r = a.r + (b.r - a.r) * mix
      const g = a.g + (b.g - a.g) * mix
      const bChannel = a.b + (b.b - a.b) * mix
      const luma = r * .299 + g * .587 + bChannel * .114
      const bias = 255 * ((offset - .5) * contrast + .5 + brightness)
      pixels[out++] = (luma + (r - luma) * saturation) * shade * contrast + bias
      pixels[out++] = (luma + (g - luma) * saturation) * shade * contrast + bias
      pixels[out++] = (luma + (bChannel - luma) * saturation) * shade * contrast + bias
      pixels[out++] = 255
    }
  }
  return pixels
}

export function gradientImage(s: GradientsSettings, width: number, height: number, format: RasterFormat) {
  return encode(gradientPixels(s, width, height), width, height, format, { sub: true, grain: !!s.grainIntensity })
}
