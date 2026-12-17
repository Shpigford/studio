import { z } from "zod"
import {
  defaults, imagePath, links, palettes, sizes, styleNames, styles, type Options,
} from "@/images/recipes"
import { renderSheet, renderSvg } from "@/images/render"
import { logUsage } from "./usage"
import { png, type Drawing } from "./png"
import { isImageTool, toolNames } from "@/images/tools"
import { controls, paletteNames, sizeNames, recipeOptions } from "./schema"
import { resolveDesign, fieldValue, reason } from "./design"

const styleName = z.enum(styleNames)
const cache = "public, max-age=86400, s-maxage=604800"
const cors = { "Access-Control-Allow-Origin": "*" }

export function error(message: string, status = 400) {
  return Response.json({ error: message, help: "/docs/errors" }, {
    status, headers: { ...cors, "Cache-Control": "no-store" },
  })
}

export function ideas(origin: string, input: Options) {
  return {
    previewUrl: origin + imagePath(input, "ideas", "png"),
    order: "Top left, top right, bottom left, bottom right",
    images: styleNames.map(style => links(origin, { ...input, style })),
  }
}

export async function images(url: URL, head: boolean) {
  const { origin, pathname, searchParams } = url
  if (pathname === "/v1" || pathname === "/v1/") {
    return Response.json({
      usage: "/v1/{style}/{seed}.{png|svg|json}?palette=solar&size=cover",
      seed: "Integer from 0 to 99999. Change it for a variation.",
      palette: recipeOptions.shape.palette.description,
      formats: "PNG returns the image. SVG is available for vector editors. Gradients supports PNG and JSON. JSON includes image URLs and an editable draft.",
      preview: "Use ideas with PNG for a 2×2 sheet or JSON for its links.",
      tools: Object.fromEntries(toolNames.map(tool => [tool, origin + "/v1/" + tool])),
      controls: "GET a tool URL for its JSON Schema. Pass controls by name, encoding arrays and groups as JSON.",
      packed: "/v1/{tool}.png?s={editor settings} or /v1/{tool}/{seed}.png?s={editor settings} for a variation.",
      styles, palettes, sizes, defaults, example: origin + imagePath(defaults, "ideas", "png"),
      docs: origin + "/docs", playground: origin + "/developers",
      agentGuide: origin + "/llms.txt", fullGuide: origin + "/llms-full.txt", mcp: origin + "/mcp", cli: origin + "/random-design.mjs",
    }, { headers: cors })
  }

  const tool = pathname.split("/")[2]
  if (isImageTool(tool) && pathname === "/v1/" + tool) {
    return Response.json(z.toJSONSchema(controls[tool]), { headers: cors })
  }
  const match = /^\/v1\/([a-z]+)(?:\/(0|[1-9]\d{0,4}))?\.(svg|png|json)$/.exec(pathname)
  if (!match) return error("Expected /v1/{style}/{0-99999}.{png|svg|json}", 404)
  const [, name, seed, format] = match
  const headers = new Headers({ ...cors, "Cache-Control": cache, "X-Content-Type-Options": "nosniff" })
  function imageLinks(result: unknown) {
    const response = Response.json(result, { headers })
    if (!head) logUsage("api", name, "json")
    return response
  }
  if (isImageTool(name)) {
    try {
      if (url.search.length > 8192 || searchParams.size !== new Set(searchParams.keys()).size || searchParams.has("seed")) {
        return error("Use each field once and put seed in the path. Maximum query length is 8192.")
      }
      const { s, size, palette, ...fields } = Object.fromEntries(searchParams)
      const settings = Object.keys(fields).length
        ? Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fieldValue(v)]))
        : undefined
      const job = resolveDesign(origin, name, { s, seed: seed === undefined ? undefined : Number(seed), size, palette, settings })
      if (format === "json") return imageLinks(job.result)
      headers.set("Link", `<${job.result.editUrl}>; rel="edit"`)
      return imageResponse(headers, name, format, head, job)
    } catch (e) {
      return error(reason(e))
    }
  }
  if (seed === undefined) return error("A shortcut needs a seed.", 404)
  const style = styleName.safeParse(name)
  if (!style.success && name !== "ideas") return error("Choose ideas or " + [...styleNames, ...toolNames].join(", "))
  if (!style.success && format === "svg") return error("Use PNG or JSON for ideas")
  const query = Object.fromEntries(searchParams)
  if (Object.keys(query).length !== searchParams.size || "seed" in query) {
    return error("Only palette and size are allowed, once each")
  }
  const parsed = recipeOptions.safeParse({ ...query, seed: Number(seed) })
  if (!parsed.success) return error(`Use size=${sizeNames.join("|")} and palette=${paletteNames.join("|")} or four comma-separated hex colors without #`)

  const input = parsed.data
  const recipe = style.success ? { ...input, style: style.data } : null
  if (format === "json") {
    return imageLinks(recipe ? links(origin, recipe) : ideas(origin, input))
  }
  if (recipe) headers.set("Link", `<${links(origin, recipe).editUrl}>; rel="edit"`)
  return imageResponse(headers, name, format, head, { svg: () => recipe ? renderSvg(recipe) : renderSheet(input) })
}

async function imageResponse(headers: Headers, name: string, format: string, head: boolean, drawing: Drawing) {
  if (format === "svg" && !drawing.svg) return error("Use PNG or JSON for gradients.")
  headers.set("Content-Type", format === "png" ? "image/png" : "image/svg+xml")
  headers.set("Content-Security-Policy", "default-src 'none'; sandbox")
  if (head) return new Response(null, { headers })
  const body = format === "svg" && drawing.svg ? drawing.svg() : await png(drawing)
  logUsage("api", name, format)
  return new Response(body, { headers })
}
