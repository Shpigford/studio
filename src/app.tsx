import { lazy, useState, useEffect, useLayoutEffect, type ComponentType } from "react"
import { createPortal } from "react-dom"
import { Routes, Route, Navigate, useLocation } from "react-router-dom"
import { AppShell } from "@/components/app-shell"
import { tools, type Editor } from "@/tools/registry"
import About from "@/tools/about"
import { PageHead } from "@/site/head"

import { Docs } from "@/tools/home/docs"
import { Site, Home } from "@/tools/home"
import { ToolLoading } from "@/components/tool-loading"

const loaders = {
  ascii: () => import("@/tools/ascii"),
  blocks: () => import("@/tools/blocks"),
  dither: () => import("@/tools/dither"),
  gradients: () => import("@/tools/gradients"),
  marble: () => import("@/tools/marble"),
  lines: () => import("@/tools/lines"),
  organic: () => import("@/tools/organic"),
  plotter: () => import("@/tools/plotter"),
  topo: () => import("@/tools/topo"),
}

const Developers = lazy(() => import("@/tools/home/developers"))
const Teaser = lazy(() => import("@/tools/home/previews"))

// Mount on import completion without waiting for Suspense's fallback throttle.
const loaded = new Map<string, ComponentType>()

function ToolRoute({ tool }: { tool: Editor }) {
  const [Component, setComponent] = useState(() => loaded.get(tool.id))
  const [error, setError] = useState<unknown>()
  useEffect(() => {
    if (Component) return
    let active = true
    loaders[tool.id]().then(({ default: View }) => {
      loaded.set(tool.id, View)
      if (active) setComponent(() => View)
    }, (reason) => {
      if (active) setError(reason)
    })
    return () => { active = false }
  }, [tool, Component])

  if (error) throw error
  return Component ? <Component /> : <ToolLoading />
}

export default function App() {
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    // The router owns metadata after the first client render.
    document.head.querySelectorAll("[data-initial]").forEach(node => node.remove())
  }, [])
  return <>
    {createPortal(<PageHead path={pathname} />, document.head)}
    <Routes>
      <Route element={<Site />}>
        <Route path="/" element={<Home sample={<Teaser />} />} />
        <Route path="/docs/*" element={<Docs />} />
        <Route path="/developers" element={<Developers />} />
      </Route>
      <Route element={<AppShell />}>
        <Route path="/about" element={<About />} />
        {tools.map((tool) => (
          <Route
            key={tool.id}
            path={tool.id}
            element={<ToolRoute key={tool.id} tool={tool} />}
          />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  </>
}
