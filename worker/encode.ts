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
