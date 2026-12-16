// Keep one unfiltered frame per sketch. Only read pixels when an effect
// needs them. Changing the artwork evicts the frame, even during a preview.
export function createArtworkCache() {
  let key = ''
  let pixels: ImageData | undefined
  return {
    lookup(ctx: CanvasRenderingContext2D, settings: { textureAmount: number; grainAmount: number }) {
      const { textureAmount, grainAmount, ...artwork } = settings
      const { width, height } = ctx.canvas
      const next = JSON.stringify([width, height, artwork])
      if (next !== key) {
        pixels = undefined
        key = next
      }
      return pixels
    },
    capture(ctx: CanvasRenderingContext2D) {
      return pixels ??= ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
    },
  }
}
