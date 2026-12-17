import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { ChevronDown } from "lucide-react"
import { CopyButton } from "./copy-button"

// The Worker sends the complete guide. Move it into the shared site shell
// and enhance the existing code blocks without fetching or parsing it again.
const article = document.getElementById("reference")
const snippets = Array.from(article?.querySelectorAll("pre") ?? [])
const actions = article?.querySelector(".doc-actions")
const markdown = actions?.querySelector<HTMLAnchorElement>("[data-markdown]")

export function Docs() {
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    if (location.hash === "#controls") document.getElementById("controls")?.scrollIntoView()
  }, [])
  if (!article) return <a href="/docs">Open API docs</a>
  return (
    <div className="docs" data-expanded={expanded}>
      <button type="button" className="contents ghost" aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}>Contents <ChevronDown size={16} /></button>
      <div ref={node => { if (node) node.append(article) }} />
      {actions && markdown && createPortal(<CopyButton label="Copy Markdown" text={async () => {
        const response = await fetch(markdown.href)
        if (!response.ok) throw new Error("Guide unavailable")
        return response.text()
      }} />, actions)}
      {snippets.map((pre, i) => createPortal(
        <CopyButton text={() => pre.querySelector("code")!.textContent!.trim()} />, pre, String(i)
      ))}
    </div>
  )
}
