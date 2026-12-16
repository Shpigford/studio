import { useState, useEffect, type ComponentType } from "react"
import { Routes, Route, Navigate } from "react-router-dom"
import { AppShell } from "@/components/app-shell"
import { tools, pages } from "@/tools/registry"

import Home from "@/tools/home"
import type { ToolDefinition } from "@/types/tools"

// Mount on import completion without waiting for Suspense's fallback throttle.
const loaded = new Map<string, ComponentType>()

function ToolRoute({ tool }: { tool: ToolDefinition }) {
  const [Component, setComponent] = useState(() => loaded.get(tool.id))
  const [error, setError] = useState<unknown>()
  useEffect(() => {
    if (Component) return
    let active = true
    tool.load().then(({ default: View }) => {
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

function ToolLoading() {
  return (
    <>
      <div className="hidden w-sidebar shrink-0 flex-col border-r border-border-control bg-sidebar md:flex" />
      <div className="flex flex-1 items-center justify-center bg-canvas">
        <div className="flex flex-col items-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-text-muted border-t-transparent" />
          <span className="text-xs text-text-muted">Loading</span>
        </div>
      </div>
    </>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route element={<AppShell />}>
        {[...tools, ...pages].map((tool) => (
          <Route
            key={tool.id}
            path={tool.id}
            element={<ToolRoute key={tool.id} tool={tool} />}
          />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
