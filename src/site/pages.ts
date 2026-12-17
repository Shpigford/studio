import { tools } from "@/tools/registry"
import { toolNames } from "@/images/tools"

type Page = { path: string; title: string; description: string; image: string; alt: string }

const guides = [
  ["/docs", "Generative image API quickstart", "Generate your first image with a URL, compare four designs and get editable links. Includes working PNG and JSON requests without an API key.", "cut/42.png?palette=ocean"],
  ["/docs/recipes", "Image API recipes for apps and agents", "Make a social preview, editable square poster, SVG contour map, phone background or halftone with ready-to-use image URLs and MCP arguments.", "cut/42.png?palette=ink"],
  ["/docs/requests", "Image API parameters and responses", "Choose an image size, palette and seed. See how to encode settings and read PNG, SVG and JSON responses with editable links.", "tile/42.png?palette=acid"],
  ["/docs/agents", "Generate images with MCP and the CLI", "Connect an AI agent to the random.design MCP server, call random_image with named settings or save images from the Node CLI.", "orbit/47.png?palette=ocean"],
  ["/docs/links", "Edit, share and host generated images", "Reopen a design, change the seed in a packed image URL, or upload and delete a public PNG snapshot from random.design.", "tile/9.png?palette=ink"],
  ["/docs/errors", "Image API errors and rendering limits", "Find the image API limits for each editor. Correct invalid settings, reduce rendering complexity and retry rate-limited requests.", "cut/35.png?palette=solar"],
] as const

const apiTasks = {
  blocks: "Draw geometric posters, stripes and textured grids",
  dither: "Turn generated gradients into halftones and pixel patterns",
  gradients: "Create still backgrounds with folded glass and soft highlights",
  organic: "Draw flowing ribbons, waves and tapered curves",
  plotter: "Generate stippled waves, pen strokes and repeating marks",
  topo: "Generate topographic contours with elevation palettes",
}

export const pages: Page[] = [
  {
    path: "/", title: "Free generative art tools and image API",
    description: "Make generative art in nine free browser editors or create images from a URL with the random.design API, MCP server and CLI. No account required.",
    image: "/v1/flare/42.png", alt: "A sweep of red, orange and yellow pixels",
  },
  {
    path: "/developers", title: "Generative image API, MCP server and CLI",
    description: "Try four presets and six generative art editors in the API playground. Copy an image URL, connect an MCP agent or download artwork from the CLI.",
    image: "/v1/ideas/42.png", alt: "Four image presets generated with the same seed",
  },
  {
    path: "/about", title: "About random.design",
    description: "Learn how random.design connects browser art tools with a seed-based image API, where your designs are stored and which editors work with agents.",
    image: "/v1/orbit/21.png?palette=acid", alt: "Circular green halftone pattern",
  },
  ...tools.map(({ id, title, description, example }) => ({
    path: "/" + id, title, description, image: "/" + id + ".jpg", alt: example,
  })),
  ...guides.map(([path, title, description, image]) => ({
    path, title, description, image: "/v1/" + image, alt: "Generated artwork for " + title,
  })),
  ...toolNames.map(id => {
    const editor = tools.find(tool => tool.id === id)!
    return {
      path: "/docs/" + id, title: editor.name + " API reference and examples",
      description: apiTasks[id] + " with the " + editor.name + " API. Explore defaults, limits and working HTTP, MCP and CLI examples.",
      image: "/v1/" + id + "/47.png?palette=ocean", alt: editor.name + " output for seed 47",
    }
  }),
]

export const site = "https://random.design"
export const pageAt = (path: string) => pages.find(page => page.path === path)

export function structuredData(page: Page) {
  const { path, title, description } = page
  const url = site + path
  const editor = tools.find(tool => "/" + tool.id === path)
  const docs = path.startsWith("/docs")
  const website = { "@type": "WebSite", "@id": site + "/#website", name: "random.design", url: site + "/" }
  const details = { name: title, url, description, image: site + page.image }
  const hierarchy = [pageAt("/")!, ...(docs && path !== "/docs" ? [pageAt("/docs")!] : []), page]
  const breadcrumb = path === "/" ? undefined : {
    "@type": "BreadcrumbList",
    itemListElement: hierarchy.map((entry, i) => ({
      "@type": "ListItem", position: i + 1, name: i ? entry.title : website.name, item: site + entry.path,
    })),
  }
  const mainEntity = editor ? {
    "@type": "WebApplication", ...details, applicationCategory: "DesignApplication",
    operatingSystem: "Web browser", offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
  } : docs ? {
    "@type": "TechArticle", ...details, headline: title,
  } : path === "/" ? {
    "@type": "ItemList",
    itemListElement: tools.map((tool, i) => ({
      "@type": "ListItem", position: i + 1, name: tool.title, url: site + "/" + tool.id,
    })),
  } : undefined
  return {
    "@context": "https://schema.org",
    "@type": path === "/" ? "CollectionPage" : path === "/about" ? "AboutPage" : "WebPage",
    ...details, inLanguage: "en", isPartOf: website, mainEntity, breadcrumb,
  }
}
