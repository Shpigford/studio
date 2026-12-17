import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Shuffle } from "lucide-react"
import { renderDesign, renderSvg } from "@/images/render"
import { design, imagePath, palettes, styleNames, type Recipe, type Style } from "@/images/recipes"
import { useRecipe } from "."

// Render the exact same SVG locally so exploring seeds never uses API quota.
export function usePreviews({ seed, palette, size }: Recipe, enabled = true) {
  return useMemo(() => Object.fromEntries(styleNames.map(style => {
    if (!enabled || import.meta.env.SSR) return [style, `/samples/${style}.svg`]
    const svg = renderSvg({ style, seed, palette, size })
    return [style, "data:image/svg+xml;base64," + btoa(svg)]
  })) as Record<Style, string>, [seed, palette, size, enabled])
}

function pick<T>(items: T[]) {
  return items[Math.floor(Math.random() * items.length)]
}

function renderMark() {
  // Skip the darkest color so the silhouette stays visible on black.
  const [, ...colors] = pick(Object.values(palettes)).map(color => color.slice(1))
  const artwork = design({
    style: pick(styleNames), seed: Math.floor(Math.random() * 100000),
    palette: [colors[0], ...colors].join(","), size: "square",
  })
  if (artwork.tool === "dither") {
    // Keep pixels and dots several screen pixels wide even in the 25px header.
    artwork.settings.cellSize = pick([72, 90, 108])
    return renderDesign(artwork)
  }
  // Matching outlines hide hairline seams between blocks.
  return renderDesign(artwork).replace(/fill="(#\w+)" stroke="none"/g, 'fill="$1" stroke="$1" stroke-width="4"')
}

// One design per page load, shared across routes.
const logo = import.meta.env.SSR ? "" : "data:image/svg+xml;base64," + btoa(renderMark())

export function Mark() {
  return <span className="mark"><img src={logo} alt="" /></span>
}

export function SeedField({ seed, onChange }: { seed: number; onChange: (seed: number, typing: boolean) => void }) {
  const [text, setText] = useState(String(seed))
  function change(value: string, typing: boolean) {
    if (!/^\d{0,5}$/.test(value)) return
    setText(value)
    if (value) onChange(Number(value), typing)
  }
  return (
    <div className="seed">
      <label>Seed
        <input type="text" inputMode="numeric" value={text}
          onChange={e => change(e.target.value, true)} onBlur={() => setText(String(seed))} />
      </label>
      <button type="button" className="ghost" onClick={() => change(String(Math.floor(Math.random() * 100000)), false)}>
        <Shuffle size={15} /> Shuffle
      </button>
    </div>
  )
}

// Home page sample: the four styles for the current seed. Each one opens in the playground.
export default function Teaser() {
  const { recipe, update } = useRecipe()
  const previews = usePreviews(recipe)
  return (
    <div className="sample">
      <SeedField seed={recipe.seed} onChange={seed => update({ seed })} />
      <div className="quad">
        {styleNames.map(style => (
          <Link key={style} to="/developers" onClick={() => update({ style })}>
            <img src={previews[style]} alt={`${style} artwork for seed ${recipe.seed}`} />
            <code>{imagePath(recipe, style, "png").split("?")[0]}</code>
          </Link>
        ))}
      </div>
    </div>
  )
}
