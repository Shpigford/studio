import { describe, expect, it } from "vitest"
import { isImageTool, toolNames } from "@/images/tools"
import { links } from "@/images/recipes"
import { resolveDesign, fieldValue } from "../design"
import { pages } from "@/site/pages"
import { tools } from "@/tools/registry"
import { guide, path, topics } from "./guide"
import { example } from "./editors"
import { controls } from "../schema"
import { z } from "zod"

const origin = "https://example.test"

it("lists each editor and guide once and keeps drafts out of the sitemap", () => {
  const paths = ["/", "/developers", "/about", ...tools.map(t => "/" + t.id), ...topics.map(path)]
  expect(pages.map(page => page.path).sort()).toEqual(paths.sort())
  for (const editor of tools) {
    expect(tools.some(other => other.id === editor.related)).toBe(true)
    if (isImageTool(editor.id)) {
      expect(guide(editor.id, origin)).toContain(`(${origin}/${editor.id})`)
    }
  }
})

it("the editable poster recipe matches the MCP arguments and HTTP endpoint", () => {
  const text = guide("recipes", origin)
  const url = new URL(text.match(/curl -fsS '([^']+)'/)![1])
  const mcp = JSON.parse(text.match(/```json\n([^`]+)```/)![1])
  const { size, palette, ...fields } = Object.fromEntries(url.searchParams)
  const settings = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fieldValue(v)]))
  expect(url.pathname).toBe(`/v1/${mcp.style}/${mcp.seed}.json`)
  expect(mcp).toMatchObject({ size, palette, settings, preview: false })
  const { result } = resolveDesign(origin, "blocks", { size, palette, settings, seed: mcp.seed })
  expect(result.width).toBe(1080)
  expect(result.height).toBe(1080)
})

it("connects every guide to the agent index and resolves links without JavaScript", () => {
  const index = guide("index", origin)
  for (const topic of topics) {
    expect(index).toContain(`(${origin}${path(topic)}.md)`)
    const page = guide(topic, origin)
    expect(page).not.toMatch(/undefined|\{\{|\!\[/)
    for (const [, link] of page.matchAll(/\]\(([^)]+)\)/g)) {
      expect(new URL(link!).origin).toBe(origin)
      if (link!.startsWith(origin + "/docs")) {
        expect(topics.map(t => origin + path(t) + ".md")).toContain(link)
      }
    }
  }
})

it("shows the actual preset response apart from the abbreviated draft string", () => {
  const response = links(origin, { style: "cut", palette: "ocean", seed: 42, size: "cover" })
  const json = guide("requests", origin).match(/```json\n([^`]+)```/)![1]
  expect(JSON.parse(json)).toEqual({ ...response, editUrl: response.editUrl.split("&s=")[0] + "&s=…" })
})

describe.each(toolNames)("%s guide", tool => {
  const page = guide(tool, origin)
  it("uses the same valid settings in the URL and tool arguments", () => {
    const { png, json, cli, mcp } = example(tool, origin)
    for (const snippet of [png, json, cli, mcp]) expect(page).toContain(snippet)
    expect(png.replace(".png?", ".json?")).toBe(json)
    const { searchParams, pathname } = new URL(json)
    const { palette, ...fields } = Object.fromEntries(searchParams)
    const settings = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, fieldValue(value)]))
    const input = { settings, palette, seed: Number(pathname.split("/")[3].split(".")[0]) }
    expect(JSON.parse(mcp)).toEqual({ style: tool, ...input, preview: false })
    const { result } = resolveDesign(origin, tool, input)
    const { ramp, ...fieldsInEditor } = settings
    expect(result.settings).toMatchObject(ramp ? { ...fieldsInEditor, palette: ramp } : fieldsInEditor)
    expect(result.pngUrl).toContain("/v1/" + tool + ".png?s=")
  })

  it("documents each supported field, including nested paths and default values", () => {
    const { settings } = resolveDesign(origin, tool, {}).result
    type Schema = { properties?: Record<string, Schema>; description?: string }
    function check(schema: Schema, defaults: Record<string, unknown>, prefix = "") {
      for (const [name, field] of Object.entries(schema.properties!)) {
        const value = defaults[name === "ramp" ? "palette" : name]
        if (field.properties) {
          check(field, value as Record<string, unknown>, name + ".")
          continue
        }
        const row = page.split("\n").find(line => line.startsWith("| `" + prefix + name + "` |"))
        expect(field.description).toBeTruthy()
        expect(row).toContain(field.description)
        if (!Array.isArray(value) && !row?.includes("Seeded when active")) expect(row).toContain("| `" + value + "` |")
      }
    }
    check(z.toJSONSchema(controls[tool]) as Schema, settings)
  })
})
