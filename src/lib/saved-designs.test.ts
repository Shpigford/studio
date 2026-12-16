import { expect, it } from 'vitest'
import { saveDesign } from './saved-designs'

it.each([[0, 2048], [2048, 0]])('skips thumbnail creation and storage for a %i × %i canvas', async (width, height) => {
  const canvas = { width, height } as HTMLCanvasElement
  await expect(saveDesign('dither', { sourceType: 'image' }, canvas)).resolves.toBe('empty')
})
