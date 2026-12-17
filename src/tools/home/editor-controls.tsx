import { useEffect, useState } from "react"
import { ChevronDown } from "lucide-react"
import { type ImageTool } from "@/images/tools"
import type { Recipe } from "@/images/recipes"

export type Settings = Record<string, string | number>
export type Selection = { tool: ImageTool; settings: Settings }
type Field = { name: string; label: string; values: string[] | [number, number, number]; initial: number | string }

function choice(name: string, label: string, values: string[], initial = values[0]): Field {
  return { name, label, values, initial }
}

function slider(name: string, label: string, initial: number, min = 0, max = 100, step = 1): Field {
  return { name, label, initial, values: [min, max, step] }
}

// Hand-picked starting points keep the playground small. The complete schemas live at /v1/{tool}.
function fields(tool: ImageTool, s: Settings): Field[] {
  switch (tool) {
    case "blocks": return [
      choice("patternType", "Pattern", ["grid", "horizontal", "diagonal", "mondrian"]),
      slider("rotation", "Rotation", 0, 0, 360),
      (!s.patternType || s.patternType === "grid") ? slider("gridDivisions", "Divisions", 9, 2, 10) : slider("complexity", "Complexity", 5, 0, 8),
      slider("lineWeight", "Outline", 3, 0, 10),
      slider("texture", "Texture", 0), slider("grain", "Grain", 0), slider("halftone", "Halftone", 0),
      slider("edgeWobble", "Wobble", 0),
    ]
    case "dither": return [
      choice("gradientType", "Gradient", ["conic", "linear", "radial", "noise"]),
      choice("shapeType", "Shape", ["diamond", "circle", "square"]),
      choice("ditherStyle", "Style", ["threshold", "scaled"]),
      ...(s.ditherStyle === "scaled" ? [] : [
        choice("pattern", "Pattern", ["crosses", "scales", "halftone", "lines", "dots", "grid", "bayer2", "bayer4", "bayer8"]),
      ]),
      choice("ditherMode", "Mode", ["image", "linear", "radial"]),
      slider("cellSize", "Cell size", 15, 6, 32),
    ]
    case "plotter": {
      const grid = s.patternType === "dotGrid" || s.patternType === "geometric"
      return [
        choice("patternType", "Pattern", ["concentric", "dotGrid", "waves", "hatching", "flowField", "geometric"]),
        grid ? choice("shapeType", "Shape", ["diamond", "circle", "square", "line", "cross", "ring"])
          : choice("brushType", "Brush", ["normal", "stippled", "stamp", "calligraphic", "multiStroke"]),
        slider("noiseIntensity", "Noise", 2.4, .1, 5, .1),
        ...(grid && !["ring", "line", "cross"].includes(String(s.shapeType)) ? [slider("rotation", "Rotation", 0, 0, 360)]
          : [slider("strokeWeight", "Stroke", 5, 1, 10)]),
        slider("margin", "Margin", 0), ...(s.patternType === "dotGrid" ? [slider("maxSize", "Size", 40, 4, 80)] : []),
      ]
    }
    case "organic": return [
      choice("pathType", "Path", ["waves", "flowField", "wandering"]),
      choice("gradientType", "Gradient", ["pathAlong", "horizontal", "vertical", "radial", "angular"]),
      ...(s.pathType === "waves" || !s.pathType ? [] : [slider("pathCount", "Paths", 12, 1, 36)]),
      slider("lineWeight", "Stroke", 6, 1, 40), slider("wobble", "Wobble", 0, 0, 20),
      slider("taper", "Taper", 0), slider("roughness", "Roughness", 0, 0, 20),
    ]
    case "gradients": return [
      slider("flowAngle", "Angle", 45, 0, 360), slider("noiseScale", "Scale", 2, .5, 5, .1),
      slider("noiseIntensity", "Noise", 55), slider("curveDistortion", "Distortion", 70),
      slider("foldScale", "Folds", 60, 10), slider("depthIntensity", "Depth", 60),
      slider("highlightStrength", "Highlights", 50), slider("grainIntensity", "Grain", 8, 0, 30),
    ]
    case "topo": return [
      choice("colorMode", "Color by", ["elevation", "single", "palette"]),
      ...(s.colorMode === "palette" ? [choice("ramp", "Ramp", ["topo", "earth", "sunset", "ocean", "forest", "heat", "mono"])] : []),
      slider("noiseScale", "Scale", .027, .007, .08, .001), slider("contourLevels", "Levels", 23, 2, 32),
      slider("strokeWeight", "Stroke", 5, 1, 10), slider("margin", "Margin", 0), slider("wobble", "Wobble", 0, 0, 12),
    ]
  }
}

export function selectTool(tool: ImageTool, current: Settings = {}) {
  const settings = Object.fromEntries(fields(tool, current).map(f => [f.name, current[f.name] ?? f.initial]))
  return { tool, settings }
}

export function EditorControls({ selection: { tool, settings }, onChange }: {
  selection: Selection; onChange: (selection: Selection, continuous: boolean) => void
}) {
  function change(name: string, value: string | number) {
    onChange(selectTool(tool, { ...settings, [name]: value }), typeof value === "number")
  }

  return (
    <div className="editor-fields">
      {fields(tool, settings).map(({ name, label, values }) => (
        <label key={name}>{label}
          {typeof values[0] === "number" ? <>
            <output>{settings[name]}</output>
            <input type="range" min={values[0]} max={values[1]} step={values[2]}
              aria-label={label} value={settings[name]} onChange={e => change(name, e.target.valueAsNumber)} />
          </> : <>
            <select value={settings[name]} onChange={e => change(name, e.target.value)}>
              {values.map(v => <option key={v} value={v}>{String(v).replace(/([A-Z])/g, " $1")}</option>)}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </>}
        </label>
      ))}
    </div>
  )
}

export function requestPath(recipe: Recipe, selection: Selection | null, format: string) {
  const { seed, palette, size, style } = recipe
  const query = new URLSearchParams({ palette, size })
  for (const [key, value] of Object.entries(selection?.settings ?? {})) query.set(key, String(value))
  return `/v1/${selection?.tool ?? style}/${seed}.${format}?${query}`
}

type Preview = { path: string; src?: string; editUrl?: string; error?: string }

export function useEditorPreview(path: string | null, continuous: boolean): (Omit<Preview, "path"> & { pending: boolean }) | undefined {
  const [preview, setPreview] = useState<Preview>()
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(path, { signal: controller.signal })
        if (!response.ok) {
          const info = await response.json().catch(() => null)
          throw new Error(info?.error ?? (response.status === 429 ? "Please wait a minute before rendering again." : "Preview failed."))
        }
        const editUrl = response.headers.get("Link")?.match(/^<(.+)>/)?.[1]
        const blob = await response.blob()
        if (controller.signal.aborted) return
        setPreview({ path, src: URL.createObjectURL(blob), editUrl })
      } catch (e) {
        if (!controller.signal.aborted) setPreview({ path, error: e instanceof Error ? e.message : "Preview failed." })
      }
    }, continuous ? 220 : 0)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [path, continuous])
  useEffect(() => {
    const src = preview?.src
    if (src) return () => URL.revokeObjectURL(src)
  }, [preview])

  // While adjusting a control, keep the previous frame but withhold its edit link.
  if (preview && path && preview.path.split("/")[2] === path.split("/")[2] && preview.path !== path) {
    return { src: preview.src, pending: true }
  }
  return preview?.path === path ? { ...preview, pending: false } : undefined
}
