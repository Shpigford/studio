import assert from "node:assert/strict"

// Check the first HTML response without running the client. Keep local previews offline.
export async function checkSite(get, origin) {
  const site = "https://random.design"
  if (origin === site) {
    const shared = "/blocks?s=eyJzZWVkIjo0Mn0&draft=1"
    for (const host of ["studio.neato.fun", "studio-4ty.pages.dev"]) {
      for (const scheme of ["http", "https"]) {
        const from = `${scheme}://${host}${shared}`
        const response = await get(from, 301, { redirect: "manual" })
        assert.equal(response.headers.get("location"), site + shared, from)
      }
    }
    console.log("Legacy Studio links redirect directly to random.design with their settings")
  }
  const robots = await get("/robots.txt")
  assert.match(robots.headers.get("content-type"), /^text\/plain/)
  assert.ok((await robots.text()).includes("Sitemap: " + site + "/sitemap.xml"))
  const sitemap = await get("/sitemap.xml")
  assert.match(sitemap.headers.get("content-type"), /^application\/xml/)
  const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1])
  const routes = new Set(urls.map(url => new URL(url).pathname))
  assert.equal(routes.size, urls.length)
  assert.ok(routes.has("/") && routes.has("/developers") && routes.has("/about") && routes.has("/docs/recipes"))
  assert.equal(routes.size, 24)
  const titles = new Set()
  const descriptions = new Set()
  const images = new Set()

  // Follow only real anchors, starting from the homepage. Every sitemap page must be reachable.
  const found = new Set(["/"])
  for (const path of found) {
    const html = await (await get(path)).text()
    const [head, body] = html.split("</head>")
    const canonical = site + path
    assert.ok(urls.includes(canonical), path)
    assert.ok(head.includes(`rel="canonical" href="${canonical}"`), path)
    assert.ok(head.includes(`property="og:url" content="${canonical}"`), path)
    assert.match(head, /rel="stylesheet"/)
    assert.match(head, /href="\/llms.txt"/)
    assert.equal(body.match(/<h1\b/g)?.length, 1, path)
    const title = head.match(/<title[^>]*>([^<]+)<\/title>/)?.[1]
    const description = head.match(/name="description" content="([^"]+)"/)?.[1]
    const image = head.match(/property="og:image" content="([^"]+)"/)?.[1]
    assert.ok(title?.includes("random.design") && description && image?.startsWith(site + "/"), path)
    assert.ok(head.includes(`name="twitter:image" content="${image}"`), path)
    titles.add(title)
    descriptions.add(description)
    images.add(image)
    const schema = JSON.parse(head.match(/<script[^>]*type="application\/ld\+json">([^<]*)<\/script>/)[1])
    assert.equal(schema.url, canonical)
    if (path !== "/") assert.equal(schema.breadcrumb.itemListElement.at(-1).item, canonical)
    if (path.startsWith("/docs")) {
      assert.equal(schema.mainEntity["@type"], "TechArticle")
      assert.ok(head.includes(`type="text/markdown" href="${path}.md"`))
    } else if (!["/", "/developers", "/about"].includes(path)) {
      assert.equal(schema.mainEntity["@type"], "WebApplication")
      assert.ok(body.includes('id="editor-guide"') && body.includes('src="' + path + '.jpg"'), path)
    }
    for (const [, href] of body.matchAll(/<a\b[^>]*href="([^"]+)"/g)) {
      const link = new URL(href, origin + path)
      if (link.origin === origin && routes.has(link.pathname) && !link.search) found.add(link.pathname)
    }
  }
  assert.deepEqual(found, routes)
  for (const values of [titles, descriptions, images]) assert.equal(values.size, routes.size)
  const draft = await (await get("/blocks?draft=1&s=private-draft-data")).text()
  assert.ok(!draft.includes("private-draft-data"))
  assert.ok(draft.includes(`rel="canonical" href="${site}/blocks"`))
  const redirect = await get("/blocks/?draft=1&s=a", 308, { redirect: "manual" })
  assert.equal(redirect.headers.get("location"), origin + "/blocks?draft=1&s=a")
  await get("/no-such-editor", 404)
  for (const name of ["flare", "orbit", "tile", "cut"]) {
    assert.match((await get("/samples/" + name + ".svg")).headers.get("content-type"), /^image\/svg/)
  }
  console.log(`Crawled ${found.size} pages without JavaScript. Metadata, sitemap, guide links and routing passed`)
}
