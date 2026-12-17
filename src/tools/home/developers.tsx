import { Fragment, useState, type CSSProperties, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { ArrowDown, ArrowUpRight } from "lucide-react"
import { imagePath, links, palettes, sizes, styleNames, styles, type Recipe } from "@/images/recipes"
import { codeTokens, type Language } from "@/lib/code-tokens"
import { toolNames } from "@/images/tools"
import { EditorControls, requestPath, selectTool, useEditorPreview, type Selection } from "./editor-controls"
import { tools } from "@/tools/registry"
import { CopyButton } from "./copy-button"
import { useRecipe } from "."
import { SeedField, usePreviews } from "./previews"

const formats = ["png", "webp", "svg", "json"] as const

// How to add the hosted MCP server in each app. `copy` is what the box under the steps holds.
function setup(mcpUrl: string): Record<string, { steps: ReactNode[]; copy: string }> {
  return {
    Claude: {
      steps: [
        <>Open <a href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer">Connectors in Claude <ArrowUpRight size={15} /></a></>,
        <>Select <b>Add</b>, then <b>Add custom connector</b>.</>,
        <>Paste this address and select <b>Add</b>. There's no account or key.</>,
      ],
      copy: mcpUrl,
    },
    ChatGPT: {
      steps: [
        <>Open <a href="https://chatgpt.com/plugins" target="_blank" rel="noreferrer">Plugins in ChatGPT <ArrowUpRight size={15} /></a></>,
        <>Select the plus button, then <b>Add custom MCP server</b>.</>,
        <>Give it a name, paste this address as the <b>Server URL</b> and choose <b>No authentication</b>.</>,
        <>Accept the warning, select <b>Create as a plugin</b>, then install it.</>,
      ],
      copy: mcpUrl,
    },
    "Claude Code": {
      steps: [<>Run this in your terminal.</>],
      copy: `claude mcp add --transport http random-design ${mcpUrl}`,
    },
    "Grok Build": {
      steps: [<>Add this to the file <code>~/.cursor/mcp.json</code>. The file kept its name from when Grok Build was Cursor.</>],
      copy: JSON.stringify({ mcpServers: { "random-design": { url: mcpUrl } } }),
    },
    Other: {
      steps: [
        <>Find <b>MCP servers</b> or <b>connectors</b> in your app's settings.</>,
        <>Add one by URL and paste this address. There's no account or key.</>,
      ],
      copy: mcpUrl,
    },
  }
}

type SnippetProps = { text: string; language?: Language; children?: ReactNode; large?: boolean; prose?: boolean }

function Snippet({ text, language = "url", children, large, prose }: SnippetProps) {
  return (
    <div className="snippet" data-large={large} data-prose={prose}>
      <code>{children ?? codeTokens(text, language).map(({ text, kind }, i) => {
        if (kind) return <span key={i} className={`syntax-${kind}`}>{text}</span>
        if (text === "&") return <Fragment key={i}><wbr />&amp;</Fragment>
        if (text.endsWith(",")) return <Fragment key={i}>{text}<wbr /></Fragment>
        return text
      })}</code>
      <CopyButton key={text} text={() => text} />
    </div>
  )
}

function Ways({ recipe, selection, origin }: { recipe: Recipe; selection: Selection | null; origin: string }) {
  const cliOrigin = origin === "https://random.design" ? "" : ` --origin ${origin}`
  const apps = setup(origin + "/mcp")
  const [chosenFormat, setFormat] = useState<typeof formats[number]>("png")
  const raster = selection?.tool === "gradients"
  const format = raster && chosenFormat === "svg" ? "png" : chosenFormat
  const [app, setApp] = useState("Claude")
  const { steps, copy } = apps[app]
  const { seed, size, palette } = recipe
  const style = selection?.tool ?? recipe.style
  const settings = selection && JSON.stringify(selection.settings)
  const extra = settings ? ` --settings '${settings}'` : ""
  const path = requestPath(recipe, selection, format)
  const output = format === "json" ? "" : ` --out ${style}-${seed}.${format}`
  return (
    <>
      <section className="way">
        <div><h2>API</h2><p>A URL that returns the image.</p></div>
        <div>
          <Snippet large text={origin + path} />
          <div className="note">
            <div className="seg" role="group" aria-label="Response format">
              {formats.filter(name => !raster || name !== "svg").map(name => (
                <button type="button" key={name} aria-pressed={format === name} onClick={() => setFormat(name)}>{name === "webp" ? "WebP" : name.toUpperCase()}</button>
              ))}
            </div>
            <p>{format === "webp" ? "WebP can shrink gradients and soften fine grain." : "JSON returns the image links and an editor link."} <a href="/docs/requests">Request reference <ArrowUpRight size={15} /></a></p>
          </div>
        </div>
      </section>
      <section className="way">
        <div><h2>MCP</h2><p>Let Claude, ChatGPT or another AI app make images for you. Nothing to install.</p></div>
        <div>
          <div className="seg apps" role="group" aria-label="Your AI app">
            {Object.keys(apps).map(name => (
              <button type="button" key={name} aria-pressed={app === name} onClick={() => setApp(name)}>{name}</button>
            ))}
          </div>
          {steps.length > 1
            ? <ol className="steps">{steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
            : <p>{steps[0]}</p>}
          <Snippet text={copy} language={app === "Claude Code" ? "sh" : app === "Grok Build" ? "json" : "url"} />
          {selection ? <>
            <p className="ask">Ask your agent to call <code>random_image</code> with these arguments.</p>
            <Snippet language="json" text={JSON.stringify({ style, seed, size, palette, settings: selection.settings })} />
          </> : <>
            <p className="ask">Then ask for an image in your own words. Here’s one to try.</p>
            <Snippet prose text={`Use random.design to make a ${size} image in the ${style} style, with the ${palette} palette and seed ${seed}.`}>
              Use random.design to make a <b>{size}</b> image in the <b>{style}</b> style, with the <b>{palette}</b> palette and seed <b>{seed}</b>.
            </Snippet>
          </>}
          <p>Building your own agent? Read the <a href="/docs/agents">MCP guide</a>. The tool is <code>random_image</code>. Leave out the style to get all four on one sheet.</p>
        </div>
      </section>
      <section className="way">
        <div><h2>CLI</h2><p>One file. Needs Node 22 or newer.</p></div>
        <div>
          <Snippet language="sh" text={`node random-design.mjs ${style} --seed ${seed} --palette ${palette} --size ${size}${extra}${cliOrigin}${output}`} />
          <p><a download href="/random-design.mjs">Download random-design.mjs <ArrowDown size={15} /></a> Run it in the same folder. Leave out <code>--out</code> to get JSON.</p>
        </div>
      </section>
    </>
  )
}

export default function Developers({ origin = window.location.origin }: { origin?: string }) {
  const { recipe, update: updateRecipe } = useRecipe()
  const [selection, setSelection] = useState<Selection | null>(null)
  const [continuous, setContinuous] = useState(false)
  const previews = usePreviews(recipe, !selection)

  // Debounce slider drags and typing. Buttons and selects request a frame immediately.
  function select(value: Selection | null, defer = false) {
    setContinuous(defer)
    setSelection(value)
  }
  function update(patch: Partial<Recipe>, defer = false) {
    setContinuous(defer)
    updateRecipe(patch)
  }

  const preset = links(origin, recipe)
  const pngUrl = requestPath(recipe, selection, "png")
  const svgUrl = requestPath(recipe, selection, "svg")
  const preview = useEditorPreview(selection ? pngUrl : null, continuous)
  const tool = selection?.tool ?? preset.tool
  const editUrl = selection ? preview?.editUrl : preset.editUrl
  const src = selection ? preview?.src : previews[recipe.style]
  const editor = tools.find(({ id }) => id === tool)!.name
  return (
    <main className="dev" style={{ "--tint": palettes[recipe.palette as keyof typeof palettes][2] } as CSSProperties}>
      <h1>Seeded images for apps and agents.</h1>
      <div className="seg engines" role="group" aria-label="Image generator">
        <button type="button" aria-pressed={!selection} onClick={() => select(null)}>Presets</button>
        {toolNames.map(name => (
          <button type="button" key={name} aria-pressed={name === selection?.tool}
            onClick={() => select(selectTool(name))}>{name}</button>
        ))}
      </div>
      <div className="play">
        <div className="artwork" aria-busy={preview?.pending}>
          {src ? <img src={src} alt={selection ? `${editor} artwork for seed ${recipe.seed}` : styles[recipe.style]} />
            : <p role="status">{preview?.error ?? "Rendering…"}</p>}
        </div>
        <div className="controls">
          {selection ? <EditorControls selection={selection} onChange={select} /> :
          <fieldset>
            <legend>Style</legend>
            <div className="choices">
              {styleNames.map(style => (
                <button type="button" key={style} aria-pressed={style === recipe.style}
                  title={styles[style]} onClick={() => update({ style })}>
                  <img alt="" src={previews[style]} />
                  {style}
                </button>
              ))}
            </div>
          </fieldset>}
          <fieldset>
            <legend>Palette</legend>
            <div className="swatches">
              {Object.entries(palettes).map(([name, colors]) => (
                <button type="button" key={name} aria-pressed={name === recipe.palette} onClick={() => update({ palette: name })}>
                  <span>{colors.map(color => <i key={color} style={{ backgroundColor: color }} />)}</span>{name}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Size</legend>
            <div className="seg">
              {Object.entries(sizes).map(([name, [w, h]]) => {
                const cell = selection?.tool === "dither" ? Number(selection.settings.cellSize) : 1
                return (
                <button type="button" key={name} aria-pressed={name === recipe.size}
                  onClick={() => update({ size: name as Recipe["size"] })}>
                  {name}<small>{Math.ceil(w / cell) * cell}×{Math.ceil(h / cell) * cell}</small>
                </button>
              )})}
            </div>
          </fieldset>
          <SeedField seed={recipe.seed} onChange={(seed, typing) => update({ seed }, typing)} />
          {selection ? <p><a href={`/docs/${tool}#controls`}>All {editor} controls <ArrowUpRight size={15} /></a></p>
            : <p>Keep the seed to recolor a design. Shuffle for a new composition.</p>}
        </div>
        <div className="actions">
          {editUrl && <>
            <a className="ghost" href={pngUrl} download>PNG <ArrowDown size={16} /></a>
            <a className="ghost" href={requestPath(recipe, selection, "webp")} download>WebP <ArrowDown size={16} /></a>
            {tool !== "gradients" && <a className="ghost" href={svgUrl} download>SVG <ArrowDown size={16} /></a>}
            <a className="primary" href={editUrl}>Edit in {editor} <ArrowUpRight size={17} /></a>
          </>}
        </div>
      </div>
      <Ways recipe={recipe} selection={selection} origin={origin} />
      <section className="way">
        <div><h2>API docs</h2><p><a href="/docs">Start with a working request <ArrowUpRight size={15} /></a></p></div>
        <div>
          <p>Give your agent the <a href="/llms.txt">quick guide</a> or the <a href="/llms-full.txt">full Markdown reference</a> with every editor control and example.</p>
          <p><a href="/docs/recipes">Image recipes</a> · <a href="/docs/requests">Requests and responses</a> · <a href="/docs/agents">MCP and CLI</a> · <a href="/docs/links">Editing and sharing</a> · <a href="/docs/errors">Errors and limits</a></p>
        </div>
      </section>
      <section className="way">
        <div><h2>Options</h2><p>Every part of the URL.</p></div>
        <dl>
          <dt>editor</dt>
          <dd>{toolNames.map(name => <a key={name} href={`/docs/${name}`}><code>{name}</code></a>)}<span>Choose an editor for examples, defaults and ranges. Pass controls in the query string or as a settings object in MCP and the CLI.</span></dd>
          <dt>presets</dt>
          <dd>{styleNames.map(name => <code key={name}>{name}</code>)}<span>Use <a href={imagePath(recipe, "ideas", "png")}>ideas</a> for all four on one sheet.</span></dd>
          <dt>seed</dt>
          <dd>A whole number from 0 to 99999.</dd>
          <dt>s</dt>
          <dd>Use Share → Copy image URL in a supported editor. Add a seed before the extension for a variation. Packed settings already include colors and size.</dd>
          <dt>format</dt>
          <dd>{formats.map(name => <code key={name}>{name}</code>)}<span>PNG is lossless. WebP can reduce download size for Gradients. Both include Blocks print effects. SVG is available for vector artwork.</span></dd>
          <dt>palette</dt>
          <dd>{Object.keys(palettes).map(name => <code key={name}>{name}</code>)}<span>Or four hex colors, darkest first, like <a href={`/v1/${recipe.style}/${recipe.seed}.png?palette=101027,3333dd,ff7540,ffdfb0&size=${recipe.size}`}>101027,3333dd,ff7540,ffdfb0</a>.</span></dd>
          <dt>size</dt>
          <dd>{Object.entries(sizes).map(([name, [w, h]]) => <span key={name}><code>{name}</code> {w}×{h}</span>)}<span>Dither rounds dimensions up to whole cells.</span></dd>
        </dl>
      </section>
      <section className="way">
        <div><h2>Editors</h2><p>Make artwork by hand.</p></div>
        <ul className="mini">
          {tools.map(({ id, name, example }) => (
            <li key={id}><Link to={`/${id}`}><img loading="lazy" src={`/${id}.jpg`} alt={example} />{name}</Link></li>
          ))}
        </ul>
      </section>
    </main>
  )
}
