import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { ArrowUpRight, Check, ChevronDown, ChevronRight, CloudUpload, Copy, Images, ImagePlus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { isImageTool, packedPath } from "@/images/tools"
import { canvasToBlob } from "@/lib/share"
import { shortcutActions } from "@/lib/shortcut-actions"
import { settingsToBase64Url } from "@/lib/url-settings"

type Snapshot = { path: string; deleteToken: string; created: number }
const key = "random.design:hosted"
const iconButton = "size-8 shrink-0 p-0 hover:bg-white/10 active:bg-white/15 max-md:size-10"

function hosted(): Snapshot[] {
  const items = JSON.parse(localStorage.getItem(key) ?? "[]") as Snapshot[]
  return items.filter(item => /^\/v1\/snapshots\/[a-f0-9-]{36}\.png$/.test(item.path))
}

async function failure(response: Response) {
  const data = await response.json().catch(() => null)
  return new Error(data?.error ?? (response.status === 429 ? "Please wait a minute and try again." : "Request failed."))
}

export function ImageLinks({ tool, itemClass }: { tool: string; itemClass: string }) {
  const [items, setItems] = useState(() => {
    try { return hosted() } catch { return [] }
  })
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [url, setUrl] = useState("")
  const [copied, setCopied] = useState(false)
  const hostButton = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<Element | null>(null)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied, url])

  // Disabling the fieldset or removing a button can drop keyboard focus onto the page.
  useLayoutEffect(() => {
    if (busy || !returnFocus.current) return
    const trigger = returnFocus.current
    returnFocus.current = null
    if (document.activeElement !== document.body) return
    if (trigger instanceof HTMLButtonElement && trigger.isConnected) trigger.focus()
    else hostButton.current?.focus()
  }, [busy, confirm])

  async function perform(action: () => Promise<void>) {
    returnFocus.current = document.activeElement
    setBusy(true)
    setMessage("")
    setUrl("")
    try { await action() }
    catch (e) { setMessage(e instanceof Error ? e.message : "Couldn’t share this image.") }
    finally { setBusy(false) }
  }

  async function copy(link: string) {
    setConfirm(false)
    setUrl(link)
    setMessage("")
    setCopied(false)
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch { setMessage("Select the URL to copy it.") }
  }

  async function copyDesign() {
    const settings = shortcutActions.getSettings?.()
    if (!settings || !isImageTool(tool)) throw new Error("No artwork yet.")
    if (tool === "gradients" && settings.isAnimating) throw new Error("Pause the gradient to copy a frame.")
    if (settings.sourceType === "image") throw new Error("Photos stay local. Use Host PNG to share this export.")
    const path = packedPath(tool, "json", settingsToBase64Url(settings))
    const result = await fetch(path)
    if (!result.ok) throw await failure(result)
    await copy((await result.json()).pngUrl)
  }

  async function upload() {
    const canvas = document.querySelector<HTMLCanvasElement>("[data-artwork] canvas")
    if (!canvas?.width || !canvas.height) throw new Error("No artwork yet.")
    const body = await canvasToBlob(canvas)
    if (!body) throw new Error("Couldn’t export this canvas.")
    // Verify local storage before publishing. Only this browser retains the delete key.
    localStorage.setItem(key, JSON.stringify(hosted()))
    const response = await fetch("/v1/snapshots", { method: "POST", body })
    if (!response.ok) throw await failure(response)
    const { pngUrl, deleteToken } = await response.json()
    const path = new URL(pngUrl).pathname
    const item = { path, deleteToken, created: Date.now() }
    try {
      const next = [item, ...hosted()]
      localStorage.setItem(key, JSON.stringify(next))
      setItems(next)
    } catch {
      await fetch(path, { method: "DELETE", headers: { Authorization: "Bearer " + deleteToken } })
      throw new Error("Allow browser storage to manage hosted images.")
    }
    await copy(pngUrl)
  }

  async function remove(item: Snapshot) {
    const response = await fetch(item.path, { method: "DELETE", headers: { Authorization: "Bearer " + item.deleteToken } })
    if (!response.ok && response.status !== 404) throw await failure(response)
    const next = hosted().filter(i => i.path !== item.path)
    localStorage.setItem(key, JSON.stringify(next))
    setItems(next)
    setMessage("PNG deleted")
  }

  return (
    <fieldset disabled={busy} className="mt-1 min-w-0 border-t border-border-control pt-1 text-xs text-text-secondary">
      {isImageTool(tool) && (
        <button type="button" className={itemClass} onClick={() => perform(copyDesign)}>
          <ImagePlus size={16} /> Copy image URL
        </button>
      )}
      {confirm ? (
        <div role="group" aria-labelledby="host-heading" aria-describedby="host-warning" className="space-y-3 px-2.5 py-2">
          <div className="space-y-1">
            <p id="host-heading" className="text-sm font-semibold text-text-primary">Host this PNG?</p>
            <p id="host-warning" className="leading-relaxed">Anyone with the link can view it until you delete it. The delete key stays in this browser.</p>
          </div>
          <div className="grid grid-cols-2 gap-2 max-md:*:h-10">
            <Button type="button" autoFocus variant="secondary" className="hover:bg-white/10 active:bg-white/15"
              onClick={event => { returnFocus.current = event.currentTarget; setConfirm(false); setMessage("") }}>
              Cancel
            </Button>
            <Button type="button" className="gap-1.5 active:bg-white/75" onClick={() => perform(upload)}>
              <CloudUpload size={15} /> Host PNG
            </Button>
          </div>
        </div>
      ) : (
        <button ref={hostButton} type="button" className={itemClass} onClick={() => { setConfirm(true); setMessage(""); setUrl("") }}>
          <CloudUpload size={16} /> Host PNG <ChevronRight size={15} className="ml-auto text-text-secondary" />
        </button>
      )}
      {(message || busy) && <p role="status" className="px-2.5 py-1.5">{busy ? "Working…" : message}</p>}
      {url && (
        <div className="flex items-center gap-1.5 px-1.5 py-1">
          <input className="h-8 min-w-0 flex-1 rounded-md border border-border-edge bg-sidebar px-2 text-ellipsis text-text-primary hover:border-border-hover max-md:h-10"
            aria-label="Image URL" readOnly value={url} onFocus={e => e.target.select()} />
          <Button type="button" variant="secondary" className="w-20 gap-1.5 px-0 text-xs hover:bg-white/10 active:bg-white/15 max-md:h-10"
            aria-label="Copy displayed URL" onClick={() => copy(url)}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            <span role="status">{copied ? "Copied" : "Copy"}</span>
          </Button>
        </div>
      )}
      {items.length > 0 && (
        <details className="group mt-1 border-t border-border-control pt-1">
          <summary className={itemClass + " list-none [&::-webkit-details-marker]:hidden"}>
            <Images size={16} /> Hosted PNGs
            <span className="ml-auto font-mono text-xs text-text-secondary">{items.length}</span>
            <ChevronDown size={15} className="text-text-secondary group-open:rotate-180" />
          </summary>
          <div className="scrollbar-thin max-h-40 overflow-y-auto px-1.5 py-1">
            {items.map(item => (
              <div className="flex items-center gap-1.5 py-1" key={item.path}>
                <a href={item.path} target="_blank" rel="noreferrer" title="Open PNG in a new tab"
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-md p-1 text-text-primary hover:bg-white/10 hover:underline active:bg-white/15">
                  <img className="size-8 shrink-0 rounded object-cover" alt="Open PNG" loading="lazy" src={item.path} />
                  <span className="truncate">{new Date(item.created).toLocaleDateString()}</span>
                  <ArrowUpRight size={14} className="shrink-0 text-text-secondary" />
                </a>
                <Button type="button" variant="secondary" className={iconButton} aria-label="Copy hosted URL" title="Copy image URL"
                  onClick={() => copy(location.origin + item.path)}>
                  {copied && url === location.origin + item.path ? <Check size={15} /> : <Copy size={15} />}
                </Button>
                <Button type="button" variant="secondary" className={iconButton + " hover:text-red-300"} aria-label="Delete hosted PNG" title="Delete hosted PNG"
                  onClick={() => {
                    if (window.confirm("Delete this PNG? Its public link will stop working.")) perform(() => remove(item))
                  }}>
                  <Trash2 size={15} />
                </Button>
              </div>
            ))}
          </div>
        </details>
      )}
    </fieldset>
  )
}
