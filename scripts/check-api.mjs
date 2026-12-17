// Run against the built Worker with "npm run preview" in a second terminal.
import assert from "node:assert/strict"
import { checkSite } from "./check-site.mjs"
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client"

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:4173").origin
async function get(path, status = 200, init) {
  const response = await fetch(new URL(path, origin), init)
  assert.equal(response.status, status, path)
  return response
}
const bytes = async path => Buffer.from(await (await get(path)).arrayBuffer())
const json = async path => (await get(path)).json()

await checkSite(get, origin)

const catalog = await json("/v1")
assert.deepEqual(Object.keys(catalog.styles), ["flare", "cut", "orbit", "tile"])
assert.equal(catalog.mcp, origin + "/mcp")
assert.equal(catalog.docs, origin + "/docs")
const index = await (await get(catalog.agentGuide)).text()
const fullGuide = await (await get(catalog.fullGuide)).text()
assert.match(index, /random_image/)
for (const [, url] of index.matchAll(/\]\(([^)]+\.md)\)/g)) {
  assert.equal(new URL(url).origin, origin)
  const md = await get(url)
  assert.match(md.headers.get("content-type"), /^text\/markdown/)
  const source = await md.text()
  assert.ok(fullGuide.includes(source))
  const route = url.slice(0, -3)
  const page = await get(route, 200, { headers: { Accept: "text/html" } })
  assert.match(page.headers.get("cache-control"), /no-cache/)
  const html = await page.text()
  // The article is visible before React starts, including on the dev server.
  assert.match(html.split("</head>")[0], /<link\b[^>]*\brel="stylesheet"[^>]*>/, route)
  // Highlighting and line breaks must leave copyable code unchanged.
  const examples = [...source.matchAll(/```\w*\n([\s\S]*?)\n```/g)].map(match => match[1])
  const highlighted = [...html.matchAll(/<pre><code [^>]+>([\s\S]*?)<\/code><\/pre>/g)].map(([, snippet]) => {
    assert.match(snippet, /<span class="syntax-/)
    return snippet.replace(/<\/?span[^>]*>|<wbr>/g, "").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&")
  })
  assert.deepEqual(highlighted, examples, route)
  assert.ok(html.includes("<h1>" + source.split("\n")[0].slice(2) + "</h1>"))
  assert.ok(html.includes('href="' + new URL(url).pathname + '"'))
  assert.equal(await (await get(route, 200, { headers: { Accept: "text/markdown" } })).text(), source)
}
await get("/docs/no-such-page", 404)
assert.equal(await (await get("/docs/plotter.md", 200, { method: "HEAD" })).text(), "")
console.log("Server-rendered docs, Markdown links and agent guide passed")
assert.equal(await (await get(catalog.cli)).text(), readFileSync("public/random-design.mjs", "utf8"))
const ideas = await json("/v1/ideas/42.json")
assert.deepEqual(ideas.images.map(image => image.recipe.style), Object.keys(catalog.styles))
for (const { pngUrl, svgUrl, editUrl, width, height } of ideas.images) {
  assert.equal(new URL(editUrl).origin, origin)
  assert.match(editUrl, /\/(blocks|dither)\?draft=1&s=.+/)
  const png = await bytes(pngUrl)
  assert.equal(png.toString("ascii", 1, 4), "PNG")
  assert.equal(png.readUInt32BE(16), width)
  assert.equal(png.readUInt32BE(20), height)
  const head = await get(svgUrl, 200, { method: "HEAD" })
  assert.equal(head.headers.get("link"), `<${editUrl}>; rel="edit"`)
  assert.match(head.headers.get("content-type"), /image\/svg\+xml/)
  assert.match(head.headers.get("cache-control"), /public/)
  assert.equal(await head.text(), "")
}
for (const path of ["/", "/developers", ideas.images[0].editUrl, ideas.images[1].editUrl]) {
  assert.match((await get(path, 200, { headers: { Accept: "text/html" } })).headers.get("content-type"), /text\/html/)
}
for (const [path, status] of [
  ["__proto__/1.png", 404], ["constructor/1.svg", 400], ["ideas/42.svg", 400],
  ["cut/01.png", 404], ["tile/100000.png", 404], ["cut/42.jpg", 404],
  ["cut/0.svg?size=huge", 400], ["orbit/4.svg?palette=%3Cscript%3E", 400],
  ["tile/2.png?seed=1", 400], ["cut/1.png?size=story&size=cover", 400],
  ["orbit/1.json?unknown=1", 400],
]) {
  assert.ok((await (await get("/v1/" + path, status)).json()).error)
}
await get("/v1/flare/0.png", 405, { method: "POST" })
await get("/mcp", 403, { method: "POST", headers: { Origin: "https://example.org" } })
console.log("Browser routes, API, editor links and validation passed")

assert.deepEqual(Object.keys(catalog.tools), ["blocks", "dither", "plotter", "organic", "topo", "gradients"])
const schema = await json(catalog.tools.blocks)
assert.ok(schema.properties.patternType.enum.includes("grid"))
const editor = { style: "blocks", seed: 47, palette: "acid", settings: { patternType: "grid", gridDivisions: 9, grain: 15 } }
const advanced = await json("/v1/blocks/47.json?patternType=grid&gridDivisions=9&grain=15&palette=acid")
assert.equal(advanced.settings.seed, 47)
const s = new URL(advanced.editUrl).searchParams.get("s")
assert.equal(new URL(advanced.pngUrl).searchParams.get("s"), s)
const image = await bytes(advanced.pngUrl)
assert.deepEqual(image, await bytes("/v1/blocks/47.png?palette=acid&gridDivisions=9&patternType=grid&grain=15"))
assert.equal((await json("/v1/blocks/48.json?s=" + s)).settings.seed, 48)
await get("/v1/blocks.png?s=" + s + "&grain=20", 400)
await get("/v1/dither/1.png?sourceType=image", 400)
await get("/v1/plotter/1.png?stamp=%7B%22spacing%22%3A0%7D", 400)
await get("/v1/organic/4.svg?pathCount=300", 400)
await get("/v1/topo/4.svg?noiseScale=0", 400)
console.log("Editor schemas, packed settings, PNG effects and render limits passed")

const gradient = { style: "gradients", seed: 42, palette: "ocean", settings: { noiseScale: 2, flowAngle: 45 } }
const glass = await json("/v1/gradients/42.json?palette=ocean&noiseScale=2&flowAngle=45")
assert.equal(glass.svgUrl, null)
assert.match(glass.editUrl, /\/gradients\?draft=1&s=.+/)
await get("/v1/gradients/42.svg", 400)
const recipe = { style: "cut", seed: 0, size: "story", palette: "101027,3333DD,FF7540,FFDFB0" }
const single = await json(`/v1/cut/0.json?size=story&palette=${recipe.palette}`)
assert.equal(single.recipe.palette, recipe.palette.toLowerCase())
// Reuse the same HTTP output for MCP and CLI so the suite fits a single render quota.
const singlePng = await bytes(single.pngUrl)
const client = new Client({ name: "check", version: "1.0.0" })
try {
  await client.connect(new StreamableHTTPClientTransport(new URL(catalog.mcp)))
  assert.deepEqual((await client.listTools()).tools.map(tool => tool.name), ["random_image"])
  for (const [args, expected, png] of [
    [{}, ideas, await bytes(ideas.previewUrl)],
    [recipe, single, singlePng],
    [editor, advanced, image],
    [gradient, glass, await bytes(glass.pngUrl)],
  ]) {
    const result = await client.callTool({ name: "random_image", arguments: args })
    assert.deepEqual(result.structuredContent, expected)
    const inline = result.content.find(item => item.type === "image")
    assert.equal(inline.mimeType, "image/png")
    assert.deepEqual(Buffer.from(inline.data, "base64"), png)
  }
  const packed = await client.callTool({ name: "random_image", arguments: { style: "blocks", s, preview: false } })
  assert.deepEqual(packed.structuredContent, advanced)
  assert.equal(packed.content.length, 1)
  const invalid = await client.callTool({ name: "random_image", arguments: { style: "dither", settings: { grain: 30 } } })
  assert.equal(invalid.isError, true)
  console.log("MCP previews and structured results match HTTP")
} finally {
  await client.close()
}

const dir = mkdtempSync(join(tmpdir(), "random-design-"))
const cli = (...args) => execFileSync(process.execPath, ["public/random-design.mjs", "--origin", origin, ...args],
  { encoding: "utf8", stdio: "pipe" })
try {
  assert.deepEqual(JSON.parse(cli("gradients", "--seed", "42", "--palette", "ocean", "--settings", JSON.stringify(gradient.settings))), glass)
  assert.deepEqual(JSON.parse(cli("list")), catalog)
  assert.deepEqual(JSON.parse(cli("list", "blocks")), schema)
  assert.deepEqual(JSON.parse(cli("blocks", "--s", s)), advanced)
  assert.deepEqual(JSON.parse(cli("blocks", "--seed", "47", "--palette", "acid", "--settings", JSON.stringify(editor.settings))), advanced)
  assert.deepEqual(JSON.parse(cli("ideas")), ideas)
  for (const ext of ["png", "svg"]) {
    const out = join(dir, "cut." + ext)
    cli("cut", "--seed", "0", "--size", "story", "--palette", recipe.palette, "--out", out)
    assert.deepEqual(readFileSync(out), ext === "png" ? singlePng : await bytes(single.svgUrl))
  }
  assert.throws(() => cli("cut", "-o", join(dir, "cut.png")), /EEXIST/)
  assert.throws(() => cli("cut", "--seed", "-1"))
  assert.throws(() => cli("ideas", "-o", join(dir, "ideas.svg")), /Use PNG or JSON/)
  console.log("CLI JSON, PNG, SVG and file protection passed")
} finally {
  rmSync(dir, { recursive: true, force: true })
}

// Never create snapshots on a remote service as part of a smoke test.
if (["127.0.0.1", "localhost", "[::1]"].includes(new URL(origin).hostname)) {
  const post = { method: "POST", headers: { "Content-Type": "image/png" }, body: image }
  await get("/v1/snapshots", 403, { ...post, headers: { ...post.headers, Origin: "https://example.org" } })
  await get("/v1/snapshots", 400, { ...post, body: image.subarray(0, 90) })
  const { pngUrl, deleteToken } = await (await get("/v1/snapshots", 201, post)).json()
  try {
    assert.deepEqual(await bytes(pngUrl), image)
    const head = await get(pngUrl, 200, { method: "HEAD" })
    assert.equal(head.headers.get("cache-control"), "no-store")
    assert.equal(head.headers.get("content-type"), "image/png")
    await get(pngUrl, 403, { method: "DELETE", headers: { Authorization: "Bearer " + crypto.randomUUID() } })
  } finally {
    await get(pngUrl, 204, { method: "DELETE", headers: { Authorization: "Bearer " + deleteToken } })
  }
  await get(pngUrl, 404)
  console.log("Local PNG upload, public read, protected deletion and revocation passed")
}
