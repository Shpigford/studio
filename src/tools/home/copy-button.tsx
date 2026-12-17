import { useEffect, useState } from "react"
import { Check, Copy } from "lucide-react"

export function CopyButton({ text, label = "Copy" }: { text: () => string | Promise<string>; label?: string }) {
  const [status, setStatus] = useState(label)
  useEffect(() => {
    if (status === label) return
    const timeout = window.setTimeout(() => setStatus(label), 2200)
    return () => clearTimeout(timeout)
  }, [status, label])
  async function copy() {
    try {
      const content = text()
      await navigator.clipboard.writeText(typeof content === "string" ? content : await content)
      setStatus("Copied")
    } catch {
      setStatus("Select text to copy")
    }
  }
  return (
    <button type="button" className="ghost" onClick={copy} aria-live="polite">
      {status === "Copied" ? <Check size={15} /> : <Copy size={15} />}{status}
    </button>
  )
}
