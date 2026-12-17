import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Shuffle } from "lucide-react"
import { renderSvg } from "@/images/render"
import { imagePath, palettes, styleNames, type Recipe, type Style } from "@/images/recipes"
import { useRecipe } from "."

// Render the exact same SVG locally so exploring seeds never uses API quota.
export function usePreviews({ seed, palette, size }: Recipe) {
  return useMemo(() => Object.fromEntries(styleNames.map(style => {
    if (import.meta.env.SSR) return [style, `/samples/${style}.svg`]
    const svg = renderSvg({ style, seed, palette, size })
    return [style, "data:image/svg+xml;base64," + btoa(svg)]
  })) as Record<Style, string>, [seed, palette, size])
}

// Logo artwork: a new Blocks design on every page load. It skips the darkest palette color so the shape stays whole on black.
// The CSS zooms in so the color fields stay bold at logo size.
const logoSeed = Math.floor(Math.random() * 100000)
const [, ...logoColors] = Object.values(palettes)[logoSeed % 4].map(color => color.slice(1))
// Each block gets an outline in its own color, which hides the hairline seams between blocks.
const logo = import.meta.env.SSR ? "" : "data:image/svg+xml;base64," + btoa(renderSvg({
  style: logoSeed % 2 ? "cut" : "tile", seed: logoSeed, palette: [logoColors[0], ...logoColors].join(","), size: "square",
}).replace(/fill="(#\w+)" stroke="none"/g, 'fill="$1" stroke="$1" stroke-width="4"'))

export function Mark() {
  return <span className="mark"><img src={logo} alt="" /></span>
}

export function SeedField({ seed, onChange }: { seed: number; onChange: (seed: number) => void }) {
  const [text, setText] = useState(String(seed))
  function change(value: string) {
    if (!/^\d{0,5}$/.test(value)) return
    setText(value)
    if (value) onChange(Number(value))
  }
  return (
    <div className="seed">
      <label>Seed
        <input type="text" inputMode="numeric" value={text}
          onChange={e => change(e.target.value)} onBlur={() => setText(String(seed))} />
      </label>
      <button type="button" className="ghost" onClick={() => change(String(Math.floor(Math.random() * 100000)))}>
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
