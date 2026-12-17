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

// Opaque RGB. The PNG Sub filter keeps smooth color ramps compact.
export async function encode(rgba: Uint8ClampedArray, width: number, height: number, sub = false) {
  const raw = new Uint8Array((3 * width + 1) * height)
  let j = 0, i = 0
  for (let y = 0; y < height; y++) {
    raw[j++] = sub ? 1 : 0
    for (let x = 0; x < width; x++, i += 4) {
      const delta = sub && x > 0
      raw[j++] = rgba[i] - (delta ? rgba[i - 4] : 0)
      raw[j++] = rgba[i + 1] - (delta ? rgba[i - 3] : 0)
      raw[j++] = rgba[i + 2] - (delta ? rgba[i - 2] : 0)
    }
  }
  const stream = new Response(raw).body!.pipeThrough(new CompressionStream("deflate"))
  const payload = new Uint8Array(await new Response(stream).arrayBuffer())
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

export const maxBytes = 16 * 1024 * 1024

// Only accept noninterlaced 8-bit RGB/RGBA exports. Bound decoded size, verify
// scanlines, and discard metadata so the object only contains image data.
export async function snapshotPng(bytes: Uint8Array<ArrayBuffer>) {
  if (bytes.length < 57 || bytes.length > maxBytes || !signature.every((v, i) => bytes[i] === v)) return
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const width = view.getUint32(16), height = view.getUint32(20)
  const channels = bytes[25] === 2 ? 3 : bytes[25] === 6 ? 4 : 0
  if (!width || !height || width > 4096 || height > 4096 || !channels ||
      bytes[24] !== 8 || bytes[26] || bytes[27] || bytes[28]) return

  const compressed: Uint8Array<ArrayBuffer>[] = []
  const chunks = [bytes.subarray(0, 8)]
  let offset = 8, end = false, count = 0
  while (offset + 12 <= bytes.length && ++count <= 8192) {
    const length = view.getUint32(offset)
    const next = offset + length + 12
    if (next > bytes.length || crc32(bytes.subarray(offset + 4, next - 4)) !== view.getUint32(next - 4)) return
    const tag = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
    if (offset === 8) {
      if (tag !== "IHDR" || length !== 13) return
    } else if (tag === "IDAT") {
      compressed.push(bytes.subarray(offset + 8, next - 4))
    } else if (tag === "IEND") {
      if (length !== 0 || next !== bytes.length) return
      end = true
    } else if (/^[a-z]/.test(tag) && tag !== "acTL" && tag !== "tRNS") {
      offset = next
      continue
    } else return
    chunks.push(bytes.subarray(offset, next))
    offset = next
  }
  if (!end || !compressed.length) return
  const stride = 1 + width * channels
  const reader = new Blob(compressed).stream().pipeThrough(new DecompressionStream("deflate")).getReader()
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (size + value.length > height * stride) return
      for (let i = (stride - size % stride) % stride; i < value.length; i += stride) {
        if (value[i] > 4) return
      }
      size += value.length
    }
  } catch {
    return
  } finally {
    await reader.cancel().catch(() => {})
  }
  if (size === height * stride) return new Blob(chunks, { type: "image/png" })
}
