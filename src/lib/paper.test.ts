import { expect, it } from 'vitest'
import { fillPaper } from './paper'

// Scalar reference for the original three p5.noise calls at each sample.
function noise(x: number, y: number) {
  let seed = 42
  const table = Array.from({ length: 4096 }, () => {
    seed = (1664525 * seed + 1013904223) % 4294967296
    return seed / 4294967296
  })
  const fade = (v: number) => 0.5 - Math.cos((v % 1) * Math.PI) * 0.5
  let total = 0
  for (let scale = 1; scale <= 8; scale *= 2) {
    const i = Math.floor(x) + Math.floor(y) * 16
    const sample = (k: number) => table[k % table.length]
    const row = (k: number) => sample(k) + fade(x) * (sample(k + 1) - sample(k))
    total += (row(i) + fade(y) * (row(i + 16) - row(i))) / (scale * 2)
    x *= 2
    y *= 2
  }
  return total
}

it.each([0.08, 0.1])('matches seeded paper samples including table wrap at %f', medium => {
  const w = 133, h = 275
  const blocks = medium === 0.08
  const samples = blocks ? new Float32Array(w * h) : new Float64Array(w * h)
  fillPaper(w, h, medium, samples, blocks ? 2 : 1)
  for (const [x, y] of [[0, 0], [7, 13], [125, 128], [132, 274]]) {
    const fine = noise(x, y) - 0.5
    const mid = noise(x * 2 * medium + 100, y * 2 * medium + 100) - 0.5
    const coarse = noise(x * 2 * 0.02 + 200, y * 2 * 0.02 + 200) - 0.5
    const v = fine * 0.4 + mid * 0.35 + coarse * 0.25
    expect(samples[y * w + x]).toBe(blocks ? Math.fround(v * 2) : v)
  }
})
