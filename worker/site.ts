import { pageAt, pages, site } from "@/site/pages"
import { defaults, styleNames, type Style } from "@/images/recipes"
import { renderSvg } from "@/images/render"
import type { Env } from "./index"

// Only the four default previews. Keep their SVGs out of HTML and off the render quota.
const samples = new Map<Style, string>()

export async function website(request: Request, url: URL, assets: Env["ASSETS"]) {
  const { origin, pathname } = url
  const head = request.method === "HEAD"
  const send = (content: string, type: string, status = 200) => new Response(head ? null : content, {
    status, headers: { "Content-Type": type + "; charset=utf-8", "Cache-Control": "no-cache" },
  })
  if (pathname === "/robots.txt") {
    return send(`User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`, "text/plain")
  }
  if (pathname === "/sitemap.xml") {
    const entries = pages.map(page => `  <url><loc>${site}${page.path}</loc></url>`).join("\n")
    return send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>\n`, "application/xml")
  }
  if (pathname.startsWith("/samples/")) {
    const style = styleNames.find(key => pathname === `/samples/${key}.svg`)
    if (style) {
      if (!samples.has(style)) samples.set(style, renderSvg({ ...defaults, style }))
      return new Response(head ? null : samples.get(style), {
        headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" },
      })
    }
  }
  const path = pathname === "/" ? "/" : pathname.replace(/\/$/, "")
  if (pathname !== path && pageAt(path)) return Response.redirect(origin + path + url.search, 308)
  if (path === "/docs" || path === "/docs.md" || path.startsWith("/docs/")
    || path === "/llms.txt" || path === "/llms-full.txt") {
    const { documentation } = await import("./docs")
    return documentation(request, url, assets)
  }
  if (!pageAt(path)) return send("Page not found. Visit / for editors or /docs for API documentation.", "text/plain", 404)
  if (head) return send("", "text/html")
  const { htmlPage } = await import("./pages")
  return send(await htmlPage(assets, origin, path), "text/html")
}
