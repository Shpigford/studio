#!/usr/bin/env node
import { parseArgs } from "node:util"
import { writeFile } from "node:fs/promises"

const help = `Random Design
  node random-design.mjs list
  node random-design.mjs list plotter
  node random-design.mjs blocks --seed 47 --settings '{"patternType":"grid","gridDivisions":9}'
  node random-design.mjs ideas --seed 42 --out options.png
  node random-design.mjs cut --seed 42 --palette ocean --size cover --out cover.svg

Editors: blocks, dither, plotter, organic, topo, gradients (PNG, WebP and JSON).
Shortcuts: flare, cut, orbit, tile. Use ideas for a four-image preview.
--settings   JSON object of editor controls. Use list <editor> for its schema.
--s          Packed editor settings. Omit --seed to reproduce the original.
--seed       0 to 99999 (default 42)
--palette    solar, ocean, ink, acid or four comma-separated hex colors without #
--size       cover, square or story
--out, -o    Save a new .png, .webp or .svg file. Omit to print JSON with image and edit URLs.
--origin     API origin (default https://random.design)

Guide: /docs on the API origin. Agents can read /llms.txt or /llms-full.txt.`

async function run() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      seed: { type: "string" },
      settings: { type: "string" },
      s: { type: "string" },
      palette: { type: "string" },
      size: { type: "string" },
      out: { type: "string", short: "o" },
      origin: { type: "string", default: "https://random.design" },
      help: { type: "boolean", short: "h" },
    },
  })
  if (values.help || !positionals.length) return console.log(help)
  const [style, tool] = positionals
  const { out, palette, size, s, settings } = values
  const seed = values.seed ?? (s === undefined ? "42" : undefined)
  const list = style === "list"
  if (!/^[a-z]+$/.test(style) || positionals.length > (list ? 2 : 1) || (tool && !/^[a-z]+$/.test(tool))) {
    throw Error("Expected one style. Use list for options.")
  }
  if (seed !== undefined && !/^(0|[1-9]\d{0,4})$/.test(seed)) throw Error("Seed must be an integer from 0 to 99999.")
  if (out !== undefined && (list || !/\.(png|webp|svg)$/i.test(out))) throw Error("Choose a .png, .webp or .svg output file for an image.")
  const format = out ? out.split(".").at(-1).toLowerCase() : "json"
  const path = list ? "/v1" + (tool ? "/" + tool : "") : `/v1/${style}${seed === undefined ? "" : "/" + seed}.${format}`
  const url = new URL(path, values.origin)
  if (s !== undefined) url.searchParams.set("s", s)
  if (settings !== undefined) {
    const fields = JSON.parse(settings)
    if (!fields || typeof fields !== "object" || Array.isArray(fields) || list || s !== undefined) {
      throw Error("Use --settings with an editor and a JSON object.")
    }
    for (const [key, value] of Object.entries(fields)) {
      if (["size", "seed", "palette", "s"].includes(key)) throw Error("Use --" + key + " separately.")
      url.searchParams.set(key, typeof value === "string" ? value : JSON.stringify(value))
    }
  }
  if (palette !== undefined) url.searchParams.set("palette", palette)
  if (size !== undefined) url.searchParams.set("size", size)
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) })
  if (!response.ok) {
    const info = await response.json().catch(() => null)
    throw Error(info?.error ?? `Request failed (${response.status})`)
  }
  const mime = { json: "application/json", png: "image/png", webp: "image/webp", svg: "image/svg+xml" }[format]
  if (response.headers.get("content-type")?.split(";")[0] !== mime) throw Error("Unexpected response. Check --origin.")
  if (!out) return console.log(JSON.stringify(await response.json(), null, 2))
  await writeFile(out, new Uint8Array(await response.arrayBuffer()), { flag: "wx" })
  console.log(out)
}

run().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
