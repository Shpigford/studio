import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Check, Copy, ImagePlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { isImageTool, packedPath } from "@/images/tools"
import { shortcutActions } from "@/lib/shortcut-actions"
import { settingsToBase64Url } from "@/lib/url-settings"

async function failure(response: Response) {
  const data = await response.json().catch(() => null)
  return new Error(data?.error ?? (response.status === 429 ? "Please wait a minute and try again." : "Request failed."))
}

export function ImageLinks({ tool, itemClass }: { tool: string; itemClass: string }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [url, setUrl] = useState("")
  const [copied, setCopied] = useState(false)
  const returnFocus = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied, url])

  useLayoutEffect(() => {
    if (busy || !returnFocus.current) return
    if (document.activeElement === document.body) returnFocus.current.focus()
    returnFocus.current = null
  }, [busy])

  if (!isImageTool(tool)) return null

  const copyDesign = async (trigger: HTMLButtonElement) => {
    returnFocus.current = trigger
    setBusy(true)
    setMessage("")
    setUrl("")
    try {
      const settings = shortcutActions.getSettings?.()
      if (!settings) throw new Error("No artwork yet.")
      if (tool === "gradients" && settings.isAnimating) throw new Error("Pause the gradient to copy a frame.")
      if (settings.sourceType === "image") throw new Error("Photos stay local. Download the PNG to share it.")
      const path = packedPath(tool, "json", settingsToBase64Url(settings))
      const result = await fetch(path)
      if (!result.ok) throw await failure(result)
      await copy((await result.json()).pngUrl)
    } catch (e) { setMessage(e instanceof Error ? e.message : "Couldn’t share this image.") }
    finally { setBusy(false) }
  }

  async function copy(link: string) {
    setUrl(link)
    setMessage("")
    setCopied(false)
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch { setMessage("Select the URL to copy it.") }
  }

  return (
    <fieldset disabled={busy} className="mt-1 min-w-0 border-t border-border-control pt-1 text-xs text-text-secondary">
      <button type="button" className={itemClass} onClick={event => copyDesign(event.currentTarget)}>
        <ImagePlus size={16} /> Copy image URL
      </button>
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
    </fieldset>
  )
}
