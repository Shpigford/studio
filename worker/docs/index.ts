import { Marked } from "marked"
import { codeTokens } from "@/lib/code-tokens"
import { site } from "@/site/pages"
import { tools } from "@/tools/registry"
import type { Env } from "../index"
import { guide, path, title, topics, guideNames, type Topic } from "./guide"
import { toolNames } from "@/images/tools"

const markdown = new Marked({
  renderer: {
    code({ text, lang }) {
      const language = lang || (/^(https?:\/\/|GET )/.test(text) ? "url" : "")
      if (language !== "js" && language !== "json" && language !== "sh" && language !== "url") return false
      const code = codeTokens(text, language).map(({ text, kind }) => {
        const value = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        if (text === "&") return "<wbr>&amp;"
        if (text.endsWith(",")) return value + "<wbr>"
        return kind ? `<span class="syntax-${kind}">${value}</span>` : value
      }).join("")
      return `<pre><code class="language-${language}">${code}</code></pre>\n`
    },
  },
})

function navigation(current: Topic) {
  const link = (topic: Topic) => `<a href="${path(topic)}"${current === topic ? ' aria-current="page"' : ""}>${title(topic)}</a>`
  return `<nav aria-label="API documentation">
    <strong>API docs</strong>
    ${guideNames.map(link).join("")}
    <strong>Editors</strong>
    ${toolNames.map(link).join("")}
    <strong>For agents</strong>
    <a href="/llms.txt">Quick guide</a>
    <a href="/llms-full.txt">Full Markdown</a>
  </nav>`
}

export async function documentation(request: Request, url: URL, assets: Env["ASSETS"]) {
  const { origin, pathname } = url
  // The origin is the only request-derived value inserted into trusted Markdown and shell commands.
  if (!/^https?:\/\/[a-z0-9.:\[\]-]+$/i.test(origin)) return new Response("Invalid origin", { status: 400 })
  const headers = new Headers({
    "Access-Control-Allow-Origin": "*", "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff", "Vary": "Accept",
  })
  function send(text: string, mime: string) {
    headers.set("Content-Type", mime + "; charset=utf-8")
    return new Response(request.method === "HEAD" ? null : text, { headers })
  }

  if (pathname === "/llms.txt") return send(guide("index", origin), "text/plain")
  if (pathname === "/llms-full.txt") {
    const pages = topics.map(topic => guide(topic, origin))
    const browser = tools.map(t => `- [${t.name}](${origin}/${t.id}) — ${t.description} ${t.tip}`).join("\n")
    return send(`# random.design API\n\n${pages.join("\n---\n\n")}\n## Browser editors\n\n${browser}\n`, "text/plain")
  }
  const route = pathname.replace(/(\.md|\/)$/, "")
  const topic = topics.find(key => path(key) === route)
  if (!topic) return new Response("Unknown guide. Start at /docs or /llms.txt.", { status: 404 })
  if (pathname.endsWith(".md") || request.headers.get("Accept")?.includes("text/markdown")) {
    headers.set("Link", `<${site}${route}>; rel="canonical"`)
    return send(guide(topic, origin), "text/markdown")
  }

  // Render the entire article in the initial HTML, even for readers without JavaScript.
  // Use Vite's entry point for the same fonts, styles and navigation as the playground.
  const { htmlPage } = await import("../pages")
  const article = markdown.parse(guide(topic, origin, false), { async: false })
    .replace(/<h2>(\w+ controls)<\/h2>/, '<h2 id="controls">$1</h2>')
  const html = `<main class="reference" id="reference">
    ${navigation(topic)}
    <article>
      <div class="doc-actions">
        <a href="/developers">← Playground</a>
        <a href="${route}.md" data-markdown>Markdown</a>
      </div>
      ${article}
    </article>
  </main>`
  return send(await htmlPage(assets, origin, route, html), "text/html")
}
