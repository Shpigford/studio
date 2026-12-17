import { renderToStaticMarkup } from "react-dom/server"
import { Route, Routes, StaticRouter } from "react-router-dom"
import { AppShell } from "@/components/app-shell"
import { ToolLoading } from "@/components/tool-loading"
import { PageHead } from "@/site/head"
import About from "@/tools/about"
import { Home, Site } from "@/tools/home"
import Teaser from "@/tools/home/previews"
import Developers from "@/tools/home/developers"
import type { Env } from "./index"

// Only public page content runs here. Canvas, saved designs and user settings
// load in the browser, which mounts the interactive view over this markup.
export async function htmlPage(assets: Env["ASSETS"], origin: string, path: string, article?: string) {
  const template = await assets.fetch(origin + "/", { headers: { Accept: "text/html" } })
  const head = renderToStaticMarkup(<PageHead path={path} />)
    .replace(/<(title|link|meta|script)\b/g, "<$1 data-initial")
  const body = renderToStaticMarkup(
    <StaticRouter location={path}>
      <Routes>
        <Route element={<Site />}>
          <Route path="/" element={<Home sample={<Teaser />} />} />
          {article && <Route path="/docs/*" element={
            <div className="docs docs-initial" dangerouslySetInnerHTML={{ __html: article }} />
          } />}
          <Route path="/developers" element={<Developers origin={origin} />} />
        </Route>
        <Route element={<AppShell />}>
          <Route path="/about" element={<About />} />
          <Route path="*" element={<ToolLoading />} />
        </Route>
      </Routes>
    </StaticRouter>
  )
  return (await template.text())
    .replace("<title>random.design</title>", () => head)
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`)
}
