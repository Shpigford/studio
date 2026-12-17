import createEncoder from "@jsquash/webp/codec/enc/webp_enc_simd.js"
import wasm from "@jsquash/webp/codec/enc/webp_enc_simd.wasm"
import type { WebPModule } from "@jsquash/webp/codec/enc/webp_enc.js"
import { defaultOptions } from "@jsquash/webp/meta.js"
import { initEmscriptenModule } from "@jsquash/webp/utils.js"

// Use the Worker's precompiled module directly. Load it only for WebP requests.
const ready = initEmscriptenModule<WebPModule>(createEncoder, wasm)

export async function webp(pixels: Uint8ClampedArray<ArrayBuffer>, width: number, height: number, flat: boolean) {
  const encoder = await ready
  // Artwork is opaque. Some renderers reuse the alpha byte for stroke coverage.
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255
  // For flat colors, lossless mode preserves edges and avoids encoding ringing around them.
  const bytes = encoder.encode(pixels, width, height, {
    ...defaultOptions, method: 0, lossless: flat ? 1 : 0, quality: flat ? 25 : 90,
  })
  if (!bytes) throw new Error("WebP encoding failed")
  return new Uint8Array(bytes)
}
