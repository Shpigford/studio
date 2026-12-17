import { z } from "zod"
import {
  defaults, design, imagePath, links, palettes, sizes, styleNames, styles, type Options, type Style,
} from "@/images/recipes"
import { logUsage } from "./usage"
import { raster, sheet, type Drawing } from "./raster"
import type { RasterFormat } from "./encode"
import { isImageTool, toolNames } from "@/images/tools"
import { controls, paletteNames, sizeNames, recipeOptions } from "./schema"
import { drawDesign, resolveDesign, fieldValue, reason } from "./design"

const styleName = z.enum(styleNames)
const cache = "public, max-age=86400, s-maxage=604800"
const cors = { "Access-Control-Allow-Origin": "*" }

export function error(message: string, status = 400) {
  return Response.json({ error: message, help: "/docs/errors" }, {
    status, headers: { ...cors, "Cache-Control": "no-store" },
  })
}

export function preset(origin: string, input: Options, style?: Style) {
  if (style) {
    const recipe = { ...input, style }
    return { result: links(origin, recipe), ...drawDesign(design(recipe)) }
  }
  const result = {
    previewUrl: origin + imagePath(input, "ideas", "png"),
    webpUrl: origin + imagePath(input, "ideas", "webp"),
    order: "Top left, top right, bottom left, bottom right",
    images: styleNames.map(style => links(origin, { ...input, style })),
  }
  return { result, svg: null, raster: (format: RasterFormat) => sheet(input, format) }
}

export async function images(url: URL, head: boolean) {
  const { origin, pathname, searchParams } = url
  if (pathname === "/v1" || pathname === "/v1/") {
    return Response.json({
      usage: "/v1/{style}/{seed}.{png|webp|svg|json}?palette=solar&size=cover",
      seed: "Integer from 0 to 99999. Change it for a variation.",
      palette: recipeOptions.shape.palette.description,
      formats: "PNG is lossless. WebP can reduce gradient size with some loss of fine detail. SVG is available for vector editors. JSON includes image URLs and an editable draft.",
      preview: "Use ideas with PNG or WebP for a 2×2 sheet or JSON for its links.",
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
  const match = /^\/v1\/([a-z]+)(?:\/(0|[1-9]\d{0,4}))?\.(svg|png|webp|json)$/.exec(pathname)
  if (!match) return error("Expected /v1/{style}/{0-99999}.{png|webp|svg|json}", 404)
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
  if (!style.success && format === "svg") return error("Use PNG, WebP or JSON for ideas")
  const query = Object.fromEntries(searchParams)
  if (Object.keys(query).length !== searchParams.size || "seed" in query) {
    return error("Only palette and size are allowed, once each")
  }
  const parsed = recipeOptions.safeParse({ ...query, seed: Number(seed) })
  if (!parsed.success) return error(`Use size=${sizeNames.join("|")} and palette=${paletteNames.join("|")} or four comma-separated hex colors without #`)

  const job = preset(origin, parsed.data, style.data)
  if (format === "json") return imageLinks(job.result)
  if ("editUrl" in job.result) headers.set("Link", `<${job.result.editUrl}>; rel="edit"`)
  return imageResponse(headers, name, format, head, job)
}

async function imageResponse(headers: Headers, name: string, format: string, head: boolean, drawing: Drawing) {
  if (format === "svg" && !drawing.svg) return error("Use PNG, WebP or JSON for gradients.")
  headers.set("Content-Type", format === "svg" ? "image/svg+xml" : "image/" + format)
  headers.set("Content-Security-Policy", "default-src 'none'; sandbox")
  if (head) return new Response(null, { headers })
  const body = format === "svg" && drawing.svg
    ? drawing.svg()
    : await raster(drawing, format === "webp" ? "webp" : "png")
  logUsage("api", name, format)
  return new Response(body, { headers })
}
