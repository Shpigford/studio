import { afterEach, expect, it, vi } from 'vitest'
import { beginPreview, disposePreview, finishPreview, onDispose, previewing, previewSize } from './preview'

afterEach(() => {
  finishPreview()
  vi.unstubAllGlobals()
})

it.each(['pointerup', 'pointercancel', 'blur', 'keydown'])('renders once at full quality on %s', event => {
  vi.stubGlobal('window', new EventTarget())
  const owner = { redraw: vi.fn(() => expect(previewing(owner)).toBe(false)) }
  expect(previewing(owner)).toBe(false)
  beginPreview()
  beginPreview()
  expect(previewing(owner)).toBe(true)
  expect(previewing(owner)).toBe(true)
  window.dispatchEvent(new Event(event))
  finishPreview()
  expect(owner.redraw).toHaveBeenCalledOnce()
})

it('releases resources without redrawing a disposed sketch', () => {
  vi.stubGlobal('window', new EventTarget())
  const owner = { redraw: vi.fn() }
  const release = vi.fn()
  beginPreview()
  previewing(owner)
  onDispose(owner, release)
  disposePreview(owner)
  disposePreview(owner)
  finishPreview()
  expect(release).toHaveBeenCalledOnce()
  expect(owner.redraw).not.toHaveBeenCalled()
})

it('keeps aspect ratio and does not shrink the displayed canvas', () => {
  expect(previewSize(3840, 2160)).toEqual([1024, 576])
  expect(previewSize(512, 512)).toEqual([512, 512])
  const viewport = { clientWidth: 900, clientHeight: 1600 } as HTMLElement
  expect(previewSize(2160, 3840, viewport)).toEqual([900, 1600])
})
