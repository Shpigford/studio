import { deflateSync } from "node:zlib"

export type RasterFormat = "png" | "webp"

const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])

const table = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0)
  return n >>> 0
})

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 255] ^ (crc >>> 8)
  return ~crc >>> 0
}

function chunk(tag: string, body: Uint8Array) {
  const bytes = new Uint8Array(12 + body.length)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, body.length)
  bytes.set(new TextEncoder().encode(tag), 4)
  bytes.set(body, 8)
  view.setUint32(body.length + 8, crc32(bytes.subarray(4, body.length + 8)))
  return bytes
}

// Consume the renderer's scratch buffer in place. Each RGB row with its
// filter byte fits inside the original RGBA row. Read all three channels
// before writing and set the filter last, since the first pixel overlaps it.
export async function encode(
  rgba: Uint8ClampedArray<ArrayBuffer>, width: number, height: number,
  format: RasterFormat = "png", { sub = false, grain = false, flat = false } = {},
) {
  if (format === "webp") {
    const { webp } = await import("./webp")
    return webp(rgba, width, height, flat)
  }
  const raw = new Uint8Array(rgba.buffer, rgba.byteOffset, (3 * width + 1) * height)
  let j = 0, i = 0
  for (let y = 0; y < height; y++) {
    const filter = j++
    let red = 0, green = 0, blue = 0
    for (let x = 0; x < width; x++, i += 4) {
      const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2]
      raw[j++] = r - red
      raw[j++] = g - green
      raw[j++] = b - blue
      if (sub) {
        red = r
        green = g
        blue = b
      }
    }
    raw[filter] = sub ? 1 : 0
  }
  return encodeRows(raw, width, height, grain)
}

export function encodeRows(raw: Uint8Array<ArrayBuffer>, width: number, height: number, grain = false) {
  // Searching for long repeated sequences costs much more than it saves on noisy artwork.
  const payload = deflateSync(raw, { level: grain ? 4 : 6 })
  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header[8] = 8
  header[9] = 2
  const bytes = new Uint8Array(57 + payload.length)
  bytes.set(signature)
  bytes.set(chunk("IHDR", header), 8)
  bytes.set(chunk("IDAT", payload), 33)
  bytes.set(chunk("IEND", new Uint8Array()), 45 + payload.length)
  return bytes
}
