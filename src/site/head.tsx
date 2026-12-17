import { pageAt, site, structuredData } from "./pages"

// Only known public paths can supply metadata. Draft settings never appear here.
export function PageHead({ path }: { path: string }) {
  const page = pageAt(path)
  if (!page) return null
  const title = path === "/about" ? page.title : page.title + " — random.design"
  const url = site + path
  const docs = path.startsWith("/docs")
  return <>
    <title>{title}</title>
    <meta name="description" content={page.description} />
    <link rel="canonical" href={url} />
    {docs && <link rel="alternate" type="text/markdown" href={path + ".md"} />}
    <meta property="og:type" content={docs ? "article" : "website"} />
    <meta property="og:site_name" content="random.design" />
    <meta property="og:url" content={url} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={page.description} />
    <meta property="og:image" content={site + page.image} />
    <meta property="og:image:alt" content={page.alt} />
    <meta name="twitter:title" content={title} />
    <meta name="twitter:description" content={page.description} />
    <meta name="twitter:image" content={site + page.image} />
    <meta name="twitter:image:alt" content={page.alt} />
    <script type="application/ld+json">{JSON.stringify(structuredData(page)).replace(/</g, "\\u003c")}</script>
  </>
}
