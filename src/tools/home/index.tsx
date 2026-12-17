import { useState } from "react"
import { SiteMark } from "@/site/mark"
import { Link, NavLink, Outlet, useLocation, useOutletContext } from "react-router-dom"
import { ArrowRight, ArrowUpRight } from "lucide-react"
import { defaults, type Recipe } from "@/images/recipes"
import { tools, type Editor } from "@/tools/registry"
import { useFavicon } from "@/hooks/use-favicon"

type Shared = { recipe: Recipe; update: (patch: Partial<Recipe>) => void }
export const useRecipe = () => useOutletContext<Shared>()

// The logo: two pills and a dot cut from artwork that changes on every page load, then the name in plain type.
function Wordmark() {
  return (
    <Link className="brand" to="/">
      <SiteMark />
      random.design
    </Link>
  )
}

export function Site() {
  const { pathname } = useLocation()
  const [recipe, setRecipe] = useState(defaults)
  const update = (patch: Partial<Recipe>) => setRecipe(current => ({ ...current, ...patch }))
  useFavicon("home")

  return (
    <div className="rd">
      <header>
        <Wordmark />
        <nav className="seg" aria-label="Ways to create">
          <NavLink to="/" end>Editors</NavLink>
          <NavLink to="/developers">API, MCP and CLI</NavLink>
        </nav>
        <div className="site-links">
          <a className="repo" href="/docs" aria-current={pathname.startsWith("/docs") ? "page" : undefined}>API docs</a>
          <a className="repo" href="https://github.com/Shpigford/studio">GitHub <ArrowUpRight size={16} /></a>
        </div>
      </header>
      <Outlet context={{ recipe, update } satisfies Shared} />
    </div>
  )
}

const remember = (id: string) => localStorage.setItem("studio:last-tool", id)

export function Home({ sample }: { sample: React.ReactNode }) {
  const [active, setActive] = useState<Editor>(() => tools.find(tool => tool.id === "marble")!)
  return (
    <main className="home">
      <h1>Nine editors for generative art.</h1>
      <ul className="strips">
        {tools.map(tool => (
          <li key={tool.id} data-active={active.id === tool.id}>
            <Link to={`/${tool.id}`}
              onPointerEnter={event => { if (event.pointerType === "mouse") setActive(tool) }}
              onFocus={() => setActive(tool)}
              onClick={() => remember(tool.id)}>
              <span className="name">{tool.name} <ArrowUpRight size={18} /></span>
              <img src={`/${tool.id}.jpg`} alt={tool.example} />
              <span className="about">{tool.caption}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="caption">
        <p><strong>{active.name}</strong> {active.caption}</p>
        <Link className="primary" to={`/${active.id}`} onClick={() => remember(active.id)}>
          Open {active.name} <ArrowUpRight size={17} />
        </Link>
      </div>
      <section className="byurl">
        <div>
          <h2>Get an image from a URL.</h2>
          <p>Generate an image with the API, MCP server or CLI. Start with four presets or control six editors. No API key required.</p>
          <Link className="ghost" to="/developers">See the API, MCP and CLI <ArrowRight size={16} /></Link>
        </div>
        {sample}
      </section>
      <footer className="mt-12 flex flex-wrap gap-5 border-t border-white/15 pt-5 text-[15px] text-[var(--dim)]">
        <Link to="/about">About random.design</Link>
        <a href="/docs">API quickstart</a>
        <a href="/docs/agents">MCP and CLI guide</a>
        <a href="/llms.txt">For agents</a>
      </footer>
    </main>
  )
}
