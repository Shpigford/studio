import { lazy, Suspense } from "react"

const Artwork = import.meta.env.SSR ? null : lazy(() => import("@/tools/home/previews").then(module => ({ default: module.Mark })))

// The browser picks fresh artwork. Keep the same silhouette until it's ready.
export function SiteMark() {
  const placeholder = <span className="mark" />
  return Artwork ? <Suspense fallback={placeholder}><Artwork /></Suspense> : placeholder
}
