import { useEffect, useRef, useState } from "react"
import { SiteMark } from "@/site/mark"
import { Link, NavLink, useLocation } from "react-router-dom"
import { Bookmark, ChevronDown, CircleHelp } from "lucide-react"
import { tools, pages } from "@/tools/registry"
import { useMobile } from "@/hooks/use-mobile"
import { getSavedDesigns } from "@/lib/saved-designs"
import { SavedDesignsPanel } from "@/components/saved-designs-panel"

const remember = (id: string) => localStorage.setItem("studio:last-tool", id)

function Brand({ name }: { name?: boolean }) {
  return (
    <Link
      to="/"
      aria-label="random.design home"
      className="flex h-11 items-center gap-2.5 text-[17px] leading-none font-[620] tracking-[-0.02em] whitespace-nowrap text-white [&_.mark]:h-[25px] [&_.mark]:w-5"
    >
      <SiteMark />
      {name && <span className="max-xl:hidden">random.design</span>}
    </Link>
  )
}

// Opens the saved designs. The count goes bright for a moment when a design is saved, to show where it went.
function SavedButton({ className }: { className: string }) {
  const [open, setOpen] = useState(false)
  const [count, setCount] = useState(0)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    getSavedDesigns().then(designs => setCount(designs.length), () => {})
  }, [open, added])

  useEffect(() => {
    let timer = 0
    const handler = () => {
      setAdded(true)
      clearTimeout(timer)
      timer = window.setTimeout(() => setAdded(false), 1200)
    }
    window.addEventListener("studio:designs-changed", handler)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("studio:designs-changed", handler)
    }
  }, [])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${className} ${added ? "text-white" : "text-text-secondary hover:text-white"}`}
      >
        <Bookmark size={15} fill={added ? "currentColor" : "none"} />
        Saved
        {count > 0 && <span className="font-mono text-xs tabular-nums">{count}</span>}
      </button>
      {!import.meta.env.SSR && <SavedDesignsPanel open={open} onOpenChange={setOpen} />}
    </>
  )
}

const tab = (isActive: boolean) =>
  `flex shrink-0 items-center justify-center rounded-[3px] font-medium ${
    isActive ? "bg-surface-raised text-white" : "text-text-secondary hover:text-white"
  }`

const link = ({ isActive }: { isActive: boolean }) =>
  `flex h-11 items-center whitespace-nowrap ${isActive ? "text-white" : "text-text-secondary hover:text-white"}`

export function ToolSwitcher() {
  const isMobile = useMobile()
  const [open, setOpen] = useState(false)
  const tabs = useRef<HTMLElement>(null)
  const currentId = useLocation().pathname.slice(1)
  const current = [...tools, ...pages].find((t) => t.id === currentId)

  const guide = current && current.id !== "about" && (
    <button type="button" popoverTarget="editor-guide" className="flex h-11 cursor-pointer items-center px-1 text-text-secondary hover:text-white"
      aria-label={current.name + " guide"} title={current.name + " guide"}>
      <CircleHelp size={17} />
    </button>
  )

  // The tab row scrolls sideways on narrow windows. Keep the open editor in view.
  useEffect(() => {
    tabs.current?.querySelector("[aria-current=page]")?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [currentId, isMobile])

  if (isMobile) {
    return (
      <header className="relative z-40 flex h-12 shrink-0 items-center gap-1 border-b border-border-control bg-sidebar px-3 select-none">
        <Brand />
        <button
          type="button"
          aria-expanded={open}
          aria-controls="editor-menu"
          onClick={() => setOpen(!open)}
          className="flex h-11 items-center gap-1 px-2 text-base font-medium text-white"
        >
          {current?.name ?? "Editors"}
          <ChevronDown size={16} className={`text-text-secondary ${open ? "rotate-180" : ""}`} />
        </button>
        <div className="ml-auto flex items-center gap-2">
          {guide}
          <SavedButton className="flex h-11 items-center gap-1.5 text-[15px]" />
        </div>

        {open && (
          <>
            <div className="fixed inset-0 top-12 bg-black/70" onClick={() => setOpen(false)} />
            <nav id="editor-menu" aria-label="Editors" className="absolute inset-x-0 top-full border-b border-border-control bg-sidebar p-3">
              <div className="grid grid-cols-3 gap-0.5 rounded-md border border-border-control bg-canvas p-[3px]">
                {tools.map((tool) => (
                  <NavLink
                    key={tool.id}
                    to={`/${tool.id}`}
                    onClick={() => { remember(tool.id); setOpen(false) }}
                    className={({ isActive }) => `${tab(isActive)} h-11 text-[15px]`}
                  >
                    {tool.name}
                  </NavLink>
                ))}
              </div>
              <div className="flex justify-between px-1 pt-2 text-[15px]">
                <NavLink to="/" className={link}>All editors</NavLink>
                <NavLink to="/developers" className={link}>API, MCP and CLI</NavLink>
                <NavLink to="/about" className={link} onClick={() => setOpen(false)}>About</NavLink>
              </div>
            </nav>
          </>
        )}
      </header>
    )
  }

  return (
    <header className="grid h-header shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-border-control bg-sidebar px-4 select-none lg:gap-4 xl:grid-cols-[1fr_minmax(0,auto)_1fr]">
      <div className="flex justify-self-start"><Brand name /></div>
      <nav
        ref={tabs}
        aria-label="Editors"
        className="scrollbar-none flex max-w-full gap-0.5 justify-self-center overflow-x-auto rounded-md border border-border-control bg-canvas p-[3px]"
      >
        {tools.map((tool) => (
          <NavLink
            key={tool.id}
            to={`/${tool.id}`}
            onClick={() => remember(tool.id)}
            className={({ isActive }) => `${tab(isActive)} h-[30px] px-2 text-[13px] lg:px-3 lg:text-[14px]`}
          >
            {tool.name}
          </NavLink>
        ))}
      </nav>
      <div className="flex items-center gap-3 justify-self-end text-[14px] lg:gap-5">
        {guide}
        <SavedButton className="flex h-11 items-center gap-1.5" />
        <NavLink to="/developers" className={link} aria-label="API, MCP and CLI">
          API<span className="max-lg:hidden">, MCP and CLI</span>
        </NavLink>
        <NavLink to="/about" className={link}>About</NavLink>
      </div>
    </header>
  )
}
