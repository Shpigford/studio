import { rendererFor } from "./resvg"
import { fillPaper } from "@/lib/paper"
import { applyBlockEffects } from "@/tools/blocks/effects"
import type { BlocksSettings } from "@/tools/blocks/types"
import { encode } from "./encode"

export type Drawing =
  | { svg: () => string; effects?: BlocksSettings }
  | { svg: null; png: () => Promise<Uint8Array<ArrayBuffer>> }

export async function png(drawing: Drawing) {
  if (!drawing.svg) return drawing.png()
  const { svg, effects } = drawing
  const renderer = await rendererFor(svg())
  try {
    const image = renderer.render()
    try {
      if (!effects) return new Uint8Array(image.asPng())
      const { width, height } = image
      const pixels = new Uint8ClampedArray(image.pixels)
      const w = Math.ceil(width / 2), h = Math.ceil(height / 2)
      const paper = effects.texture ? new Float32Array(w * h) : null
      if (paper) fillPaper(w, h, 0.08, paper, 2)
      applyBlockEffects(pixels, width, height, effects, paper, w)
      return encode(pixels, width, height)
    } finally {
      image.free()
    }
  } finally {
    renderer.free()
  }
}
