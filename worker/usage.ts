import { tools } from "@/tools/registry"

export function logUsage(source: "api" | "mcp" | "browser", style: string, format: string) {
  const event = source === "browser" ? "export_started" : format === "json" ? "image_links" : "image_render"
  console.log({ event, source, style, format })
}

export function recordExport(request: Request, origin: string) {
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } })
  if (request.headers.get("Origin") !== origin) return new Response(null, { status: 403 })

  const editor = request.headers.get("X-Editor")
  const format = request.headers.get("X-Format")
  if (!editor || !tools.some(tool => tool.id === editor)) return new Response(null, { status: 400 })
  const valid = format === "png"
    || (format === "svg" && ["blocks", "dither", "organic", "plotter", "topo"].includes(editor))
    || (format === "mp4" && ["gradients", "lines", "marble"].includes(editor))
  if (!valid) return new Response(null, { status: 400 })

  logUsage("browser", editor, format)
  return new Response(null, { status: 204 })
}
