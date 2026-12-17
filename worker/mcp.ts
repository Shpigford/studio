import { createMcpHandler, McpServer } from "@modelcontextprotocol/server"
import { z } from "zod"
import { links, styleNames, styles } from "@/images/recipes"
import { isImageTool, toolNames } from "@/images/tools"
import { renderSheet, renderSvg } from "@/images/render"
import { ideas } from "./api"
import { controls, options, packedSettings, recipeOptions } from "./schema"
import { reason, resolveDesign } from "./design"
import { logUsage } from "./usage"
import { png } from "./png"

function base64(bytes: Uint8Array) {
  let data = ""
  for (let i = 0; i < bytes.length; i += 8192) {
    data += String.fromCharCode(...bytes.subarray(i, i + 8192))
  }
  return btoa(data)
}

const inputSchema = z.strictObject({
  style: z.enum([...styleNames, ...toolNames]).optional(),
  seed: options.seed.removeDefault().optional().describe(options.seed.description!),
  size: options.size.removeDefault().optional().describe(options.size.description!),
  palette: options.palette.removeDefault().optional().describe(options.palette.description!),
  settings: z.union([
    controls.blocks.describe("blocks"), controls.dither.describe("dither"), controls.plotter.describe("plotter"),
    controls.organic.describe("organic"), controls.topo.describe("topo"), controls.gradients.describe("gradients"),
  ])
    .optional().describe("Controls for the chosen editor only. Example for blocks: {\"patternType\":\"grid\",\"gridDivisions\":9}"),
  s: packedSettings.optional().describe("Packed editor link. Use alone or supply a seed for a variation."),
  preview: z.boolean().optional().describe("Set false to return links and settings without an inline image."),
})

function generate(origin: string, { style, settings, s, seed, size, palette }: z.infer<typeof inputSchema>) {
  if (style && isImageTool(style)) return resolveDesign(origin, style, { settings, s, seed, size, palette })
  if (settings || s) throw new RangeError("Choose an editor style to use settings.")
  const input = recipeOptions.parse({ seed, size, palette })
  const recipe = style ? { ...input, style } : null
  return {
    result: recipe ? links(origin, recipe) : ideas(origin, input),
    svg: () => recipe ? renderSvg(recipe) : renderSheet(input),
    effects: undefined,
  }
}

export function mcp(request: Request, origin: string) {
  const handler = createMcpHandler(() => {
    const server = new McpServer({ name: "random-design", version: "1.0.0" })
    server.registerTool("random_image", {
      description: "Create public PNG, editor and optional SVG links. Use gradients for flowing glass, lighting and grain (PNG only). Use blocks for geometric art, dither for patterned gradients, " +
        "plotter for pen strokes, organic for flowing paths or topo for contours. Put editor controls in settings. Set preview=false for links only. Use pngUrl for the image and editUrl for its draft. " +
        "Omit style to compare the four shortcuts. " +
        styleNames.map(name => `${name} — ${styles[name]}`).join(". "),
      inputSchema,
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    }, async input => {
      try {
        const drawing = generate(origin, input)
        const { result } = drawing
        const preview = input.preview === false ? null : await png(drawing)
        logUsage("mcp", input.style ?? "ideas", preview ? "png" : "json")
        return {
          structuredContent: result,
          content: [
            { type: "text", text: JSON.stringify(result) },
            ...(preview && preview.length <= 1024 * 1024
              ? [{ type: "image" as const, mimeType: "image/png", data: base64(preview) }] : []),
          ],
        }
      } catch (e) {
        return { isError: true, content: [{ type: "text", text: reason(e) }] }
      }
    })
    return server
  }, { maxRequestBodySize: 16384, maxSubscriptions: 0 })
  return handler.fetch(request)
}
