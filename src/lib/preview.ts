// Only a pointer interaction can opt a render into preview quality. Keep the
// selection out of settings, undo history, saved designs and recording.
let active = false
type Sketch = { redraw: () => void }
const finalFrames = new Set<Sketch>()
const disposers = new WeakMap<object, Set<() => void>>()

export function beginPreview() {
  if (active) return
  active = true
  window.addEventListener('pointerup', finishPreview, true)
  window.addEventListener('pointercancel', finishPreview, true)
  window.addEventListener('blur', finishPreview)
  window.addEventListener('keydown', finishPreview, true)
}

export function finishPreview() {
  if (!active) return
  active = false
  window.removeEventListener('pointerup', finishPreview, true)
  window.removeEventListener('pointercancel', finishPreview, true)
  window.removeEventListener('blur', finishPreview)
  window.removeEventListener('keydown', finishPreview, true)
  for (const owner of finalFrames) owner.redraw()
  finalFrames.clear()
}

export function previewing(owner: Sketch) {
  if (active) finalFrames.add(owner)
  return active
}

export function previewSize(width: number, height: number, viewport?: HTMLElement | null): [number, number] {
  const fit = viewport ? Math.min(viewport.clientWidth / width, viewport.clientHeight / height) : 0
  const factor = Math.min(1, Math.max(fit, 1024 / Math.max(width, height)))
  return [Math.max(1, Math.round(width * factor)), Math.max(1, Math.round(height * factor))]
}

export function onDispose(owner: object, release: () => void) {
  if (!disposers.has(owner)) disposers.set(owner, new Set())
  disposers.get(owner)!.add(release)
}

export function disposePreview(owner: Sketch) {
  finalFrames.delete(owner)
  for (const release of disposers.get(owner) ?? []) release()
  disposers.delete(owner)
}
