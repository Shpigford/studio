// Same 2D, four-octave noise as p5.noiseSeed(42). The paper layers sample
// every second pixel, so both axes can share interpolation tables.
let seed = 42
const values = Float64Array.from({ length: 4096 }, () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
})

function layer(size: number, frequency: number, offset: number) {
  return Array.from({ length: 4 }, (_, octave) => {
    const index = new Uint32Array(size)
    const fade = new Float64Array(size)
    const scale = 1 << octave
    for (let i = 0; i < size; i++) {
      const pos = (2 * i * frequency + offset) * scale
      index[i] = pos
      fade[i] = 0.5 * (1 - Math.cos((pos - index[i]) * Math.PI))
    }
    return { index, fade, amplitude: 0.5 / scale }
  })
}

export function fillPaper(
  width: number, height: number, medium: number,
  target: Float32Array | Float64Array, scale: number,
) {
  const size = Math.max(width, height)
  const layers = [layer(size, medium, 100), layer(size, 0.02, 200)]
  const weights = [0.35, 0.25]
  const row = new Float64Array(width)
  const sum = new Float64Array(width)
  for (let y = 0; y < height; y++) {
    // At frequency 0.5 every sample is on a lattice point, so all four
    // interpolation weights are zero and we only need one lookup per octave.
    for (let x = 0; x < width; x++) {
      const j = y * 16 + x
      const fine = values[j & 4095] * 0.5 + values[(j * 2) & 4095] * 0.25 +
        values[(j * 4) & 4095] * 0.125 + values[(j * 8) & 4095] * 0.0625
      sum[x] = (fine - 0.5) * 0.4
    }
    for (let i = 0; i < layers.length; i++) {
      row.fill(0)
      for (const { index, fade, amplitude } of layers[i]) {
        const base = index[y] * 16, sy = fade[y]
        for (let x = 0; x < width; x++) {
          const j = base + index[x], sx = fade[x]
          const a = values[j & 4095], b = values[(j + 16) & 4095]
          const top = a + sx * (values[(j + 1) & 4095] - a)
          const bottom = b + sx * (values[(j + 17) & 4095] - b)
          row[x] += (top + sy * (bottom - top)) * amplitude
        }
      }
      for (let x = 0; x < width; x++) sum[x] += (row[x] - 0.5) * weights[i]
    }
    for (let x = 0; x < width; x++) target[y * width + x] = sum[x] * scale
  }
}
