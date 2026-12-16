import { tools } from '@/tools/registry'
import { getSourceImage } from '@/lib/source-image'

export type SavedDesign = {
  id: string
  toolId: string
  name: string
  settings: Record<string, unknown>
  thumbnail: string
  sourceKey?: string
  createdAt: number
}

// Cheap candidate filter only. Always compare the full images before declaring a duplicate.
function sourceKey(image: string) {
  let hash = 0
  for (let i = 0; i < image.length; i += 257) hash = Math.imul(hash, 31) + image.charCodeAt(i) | 0
  return image.length + '-' + hash
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('studio-saved-designs', 2)
    req.onupgradeneeded = () => {
      const db = req.result
      const images = db.createObjectStore('images')
      const existing = db.objectStoreNames.contains('designs')
      const designs = existing
        ? req.transaction!.objectStore('designs')
        : db.createObjectStore('designs', { keyPath: 'id' })
      designs.createIndex('toolId', 'toolId')
      if (!existing) return

      // Migrate one original at a time, atomically with the version upgrade.
      const request = designs.openCursor()
      request.onsuccess = () => {
        const cursor = request.result
        if (!cursor) return
        const { sourceImage, ...design } = cursor.value
        if (sourceImage) {
          images.put(sourceImage, design.id)
          cursor.update({ ...design, sourceKey: sourceKey(sourceImage) })
        }
        cursor.continue()
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function read<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function transaction<T>(
  mode: IDBTransactionMode,
  run: (designs: IDBObjectStore, images: IDBObjectStore) => Promise<T>,
): Promise<T> {
  const db = await openDB()
  const tx = db.transaction(['designs', 'images'], mode)
  db.close()
  const done = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
  const [result] = await Promise.all([run(tx.objectStore('designs'), tx.objectStore('images')), done])
  return result
}

export async function getSavedDesigns(): Promise<SavedDesign[]> {
  const all = await transaction('readonly', designs => read<SavedDesign[]>(designs.getAll()))
  return all.sort((a, b) => b.createdAt - a.createdAt)
}

export function getDesignImage(id: string) {
  return transaction('readonly', (_, images) => read<string | undefined>(images.get(id)))
}

function generateThumbnail(canvas: HTMLCanvasElement): string {
  const size = 120
  const offscreen = document.createElement('canvas')
  offscreen.width = size
  offscreen.height = size
  const ctx = offscreen.getContext('2d')!
  ctx.drawImage(canvas, 0, 0, size, size)
  return offscreen.toDataURL('image/jpeg', 0.6)
}

export async function saveDesign(
  toolId: string,
  settings: Record<string, unknown>,
  canvas: HTMLCanvasElement,
): Promise<SavedDesign | 'empty' | null> {
  if (!canvas.width || !canvas.height) return 'empty'

  const image = getSourceImage(toolId)
  const key = image ? sourceKey(image) : undefined
  const settingsJSON = JSON.stringify(settings)
  const thumbnail = generateThumbnail(canvas)
  return transaction('readwrite', async (designs, images) => {
    const all = await read<SavedDesign[]>(designs.index('toolId').getAll(toolId))
    for (const d of all) {
      if (d.sourceKey !== key || JSON.stringify(d.settings) !== settingsJSON) continue
      if (!image || await read(images.get(d.id)) === image) return null
    }

    const toolName = tools.find(t => t.id === toolId)?.name ?? toolId
    const design = {
      id: crypto.randomUUID(), toolId, name: `${toolName} #${all.length + 1}`,
      settings: { ...settings }, thumbnail, sourceKey: key, createdAt: Date.now(),
    }
    designs.put(design)
    if (image) images.put(image, design.id)
    return design
  })
}

export async function deleteDesign(id: string) {
  await transaction('readwrite', async (designs, images) => {
    designs.delete(id)
    images.delete(id)
  })
}

export async function renameDesign(id: string, name: string) {
  await transaction('readwrite', async designs => {
    const design = await read(designs.get(id))
    if (design) designs.put({ ...design, name })
  })
}
