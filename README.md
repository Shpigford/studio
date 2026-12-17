# Random Design

Make generative art in [nine browser editors](https://random.design/) or [generate images from code](https://random.design/developers). Made by [@Shpigford](https://x.com/Shpigford).

## Images for apps and agents

The site and API share `https://random.design`. Use the local URL from Vite during development.

Start at `/docs` on the running site or see `/docs/recipes` for five ready-to-run examples. Read `/llms.txt` for an agent quickstart, `/llms-full.txt` for the whole guide or `/docs/plotter.md` for one editor. Each documentation page also serves Markdown with `Accept: text/markdown`. The Worker renders the article before JavaScript runs. See `worker/docs/` for the source, `worker/schema.ts` for supported values and `worker/design.ts` for defaults.

Fetch `/v1` for the catalog. Choose an editor for direct control or start with a preset. Each editor path also returns its own JSON Schema, e.g. `/v1/plotter`.

| Editor | Example request |
|---|---|
| Blocks | `/v1/blocks/47.png?patternType=grid&gridDivisions=9&palette=acid&grain=25` |
| Dither | `/v1/dither/47.svg?pattern=crosses&shapeType=diamond&cellSize=12&palette=ocean` |
| Plotter | `/v1/plotter/47.json?patternType=concentric&strokeWeight=5&noiseIntensity=2.4` |
| Organic | `/v1/organic/47.png?pathType=waves&lineWeight=5&palette=acid` |
| Topo | `/v1/topo/47.png?contourLevels=24&colorMode=palette&ramp=earth` |
| Gradients | `/v1/gradients/42.png?palette=ocean&flowAngle=45&noiseScale=2&grainIntensity=8` |

Use `.png` to embed any image or `.svg` for vector editors. Use `.json` for `pngUrl`, `svgUrl`, `editUrl` and actual dimensions. Gradients is raster-only and returns `svgUrl: null`. Editor requests also return the fully resolved `settings`. The draft link leaves previously saved settings alone until the first edit. For arrays and nested groups, pass URL-encoded JSON in the named parameter. For example, `waves=%7B%22count%22%3A6%7D` changes only the wave count. Encode a color’s `#` as `%23`.

| Input | Values |
|---|---|
| Presets | `flare` and `orbit` open in Dither. `cut` and `tile` open in Blocks. `/v1/ideas/42.png` compares all four, with links in `/v1/ideas/42.json`. |
| Seed | Integer 0–99999. Named editor requests default to 42. A seed varies the drawing, including unpinned Dither gradient controls. |
| Palette | `solar` (default), `ocean`, `ink`, `acid` or four hex colors from dark to light like `101027,3333dd,ff7540,ffdfb0` |
| Size | `cover` 1200×630 (default), `square` 1080×1080, `story` 1080×1920. Dither rounds up to whole cells. |

Gradients accepts two to five `colorStops` with hex colors and positions from 0 to 100. Use a seed to choose a starting frame, then `frameTime` for elapsed seconds. Seed zero starts at the original editor frame. Pause an animation before copying its image URL. The Worker samples the glass surface on a grid, so fine detail and grain can differ slightly from the WebGL export. Use Host PNG for the exact pixels or record MP4 in the editor.

### MCP and CLI

Connect a Streamable HTTP client to `/mcp`. The `random_image` tool uses the editor or preset as the `style`. Pass controls in `settings`. Omit the style for the four-preset preview. Set `preview` to false to skip rasterization. Inline previews over 1 MiB are omitted. The links still work.

```json
{"style":"plotter","seed":47,"palette":"ocean","settings":{"patternType":"waves","brushType":"stippled","waves":{"count":12}}}
```

Download `/random-design.mjs` and run it with Node 22+. In the repo, use `npm run --silent image --` in place of `node random-design.mjs`. Omit `--out` to print JSON. Existing files are never overwritten.

```bash
node random-design.mjs list --origin http://localhost:5173
node random-design.mjs list plotter --origin http://localhost:5173
node random-design.mjs gradients --seed 42 --palette ocean --settings '{"flowAngle":45,"grainIntensity":8}' --out glass.png --origin http://localhost:5173
node random-design.mjs plotter --seed 47 --palette ocean --settings '{"patternType":"waves","brushType":"stippled","waves":{"count":12}}' --out waves.svg --origin http://localhost:5173
```

### Editable URLs and static PNGs

**Share → Copy image URL** in the six supported editors produces a public URL containing the settings. `/v1/blocks.png?s=…` replays the drawing. `/v1/blocks/48.png?s=…` makes a variation. Use the same `s` in MCP or `--s` in the CLI. Packed settings include size and palette, and only accept an optional seed. Generating a recipe stores no image. Browser Canvas and Worker rasterization can differ slightly. Blocks print effects appear in PNG, while SVG contains the vector layer.

**Share → Host PNG** works in all nine editors. Confirm to upload the exported frame, including any visible photo content. This preserves the pixels for ASCII, Lines, Marble, photo Dither, paper effects and designs outside the render budget. The original source file and editable settings stay local. The URL is public until deleted. Use **Share → Hosted PNGs** in the same browser and origin to revoke it. Clearing site data loses your deletion keys.

For direct hosting, `POST /v1/snapshots` with `Content-Type: image/png` and a fixed-length body up to 16 MiB. The Worker validates an 8-bit RGB or RGBA noninterlaced PNG up to 4096×4096 and removes metadata. It returns `pngUrl` and a private `deleteToken`. Send `DELETE` to that URL with `Authorization: Bearer <deleteToken>` to revoke it. Snapshots use the `SNAPSHOTS` R2 binding and have no automatic expiry. Local Vite uses simulated storage.

The Worker caps recipes at 4,194,304 output pixels and rejects excessive cells, points, strokes and contour segments. Generated images set browser and shared-cache lifetimes of one day and seven days respectively. Snapshots use `no-store`. Per-IP limits are 60 renders and 10 uploads per minute when the client IP is available. Snapshot reads and deletes are counted separately from renders.

## Browser tools

<table>
  <tr>
    <td align="center"><img src="public/topo.jpg" width="180" /><br /><b>Topo</b></td>
    <td align="center"><img src="public/blocks.jpg" width="180" /><br /><b>Blocks</b></td>
    <td align="center"><img src="public/organic.jpg" width="180" /><br /><b>Organic</b></td>
    <td align="center"><img src="public/dither.jpg" width="180" /><br /><b>Dither</b></td>
  </tr>
  <tr>
    <td align="center"><img src="public/gradients.jpg" width="180" /><br /><b>Gradients</b></td>
    <td align="center"><img src="public/marble.jpg" width="180" /><br /><b>Marble</b></td>
    <td align="center"><img src="public/plotter.jpg" width="180" /><br /><b>Plotter</b></td>
    <td align="center"><img src="public/ascii.jpg" width="180" /><br /><b>ASCII</b></td>
  </tr>
  <tr>
    <td align="center"><img src="public/lines.jpg" width="180" /><br /><b>Lines</b></td>
  </tr>
</table>

### Topo
Topographic contour maps generated from Perlin noise elevation fields. Uses marching squares for contour extraction with spline-interpolated smoothing. Supports single color, elevation gradient, and palette-based coloring with 7 presets.

### Blocks
Abstract geometric compositions via recursive subdivision (mondrian), grid placement, horizontal stripes, or diagonal patterns. Includes a halftone post-processing effect with CMYK color separation and wobbled edges for an organic feel.

### Organic
Flowing line art from three path algorithms: Perlin noise flow fields, random walks with momentum, and harmonic wave synthesis. Uses direct Canvas 2D API in the rendering loop for performance. Supports 5 gradient modes and Hermite-smoothed color interpolation.

### Dither
Ordered dithering applied to gradients or uploaded images. Pure Canvas 2D (no p5.js). Implements Bayer matrix dithering (2x2, 4x4, 8x8) plus custom patterns (halftone, lines, crosses, dots, grid, scales). Exports to both SVG and PNG.

### Gradients
Animated liquid glass gradient surfaces rendered with WebGL shaders. Simplex noise generates height fields, surface normals drive lighting, and Fresnel reflectance adds specular highlights. Supports MP4 video recording via mp4-muxer.

### Marble
Marbled textures rendered with WebGL2 fragment shaders. Layered Perlin noise and FBM domain warping produce fluid, watercolor-like patterns. Features ridged-noise veins, watercolor displacement, adjustable grain, and optional animation. Pure GPU — no p5.js or Three.js.

### Plotter
Vector-art plots with 6 pattern types (dot grid, flow field, concentric rings, waves, hatching, geometric tessellations) and 5 brush styles (normal, stippled, multi-stroke, calligraphic, stamp). Paper texture overlays with fiber and scratch effects.

### ASCII
ASCII art from brightness/contour analysis of images or generated patterns. 6 character sets with a mixing mode to blend them. Supports mono, gradient, contour, and block color modes.

### Lines
Abstract linear compositions from 7 shape generators (horizontal/vertical lines, circles, dots, spiral, radial, Lissajous curves). Optional WebGL post-processing: blur, chromatic aberration, refraction, halftone, CRT scanlines, VHS distortion. Supports animation and MP4 export.

## Stack

- **Vite + React 19 + TypeScript** (strict mode)
- **Tailwind CSS v4 + shadcn/ui** for UI controls
- **p5.js v2** (instance mode) for 7 tools, **Canvas 2D** for Dither, **raw WebGL2** for Marble
- **WebGL/GLSL** shaders for Marble, Gradients, and Lines post-processing
- **mp4-muxer** for video export
- **react-colorful** for color pickers
- **react-router-dom v7** for path-based routing

## Local Development

Use the Node version in `.node-version` or another version supported by the Cloudflare CLI (`^22.23.0 || ^24.22.0 || ^26.12.0`).

```bash
npm ci
npm run dev
```

Visit [the gallery](http://localhost:5173) or [the developer playground](http://localhost:5173/developers). Both use the local Worker.

This repository is public. Local development uses simulated storage and requires no Cloudflare credentials. Keep private values out of `public/`, `VITE_*` variables and shared URLs. Remove snapshot deletion tokens from examples and bug reports.

```bash
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
# In another terminal, check the built site, HTTP API, MCP and CLI
npm run test:api -- http://127.0.0.1:4173
```

The Cloudflare Vite plugin builds static assets and the Worker together. The Worker returns HTML for every public page. It renders the editor guide before the browser loads the interactive canvas. The question mark in the toolbar opens the same guide. The site needs the Worker even for HTML routes.

`src/site/pages.ts` drives canonical metadata, social cards, structured data and `/sitemap.xml`. Canonical and sitemap URLs use `https://random.design`. Examples use the current origin so they work on local previews. Draft parameters stay out of the sitemap and metadata. `/robots.txt` allows public crawling and points to the sitemap.

### Production

Cloudflare Workers Builds watches `master` in `Shpigford/studio`. Each push runs `npm test && npm run build` and then `npx cf deploy --prebuilt` if both pass. Branch previews are disabled. To check the deployment bundle locally, run `npm run build` followed by `npx cf deploy --prebuilt --dry-run`.

Cloudflare serves the `random-design` Worker on `random.design`. A zone redirect sends HTTP and `www` requests to HTTPS on the apex, preserving the path and query. The `SNAPSHOTS` binding connects the Worker to the private `random-design-snapshots` R2 bucket.

The old `studio` Pages project has automatic builds disabled. Cloudflare redirects `studio.neato.fun` and `studio-4ty.pages.dev` to `random.design`, including the settings in shared URLs. Keep the old hostnames active for those redirects. Browser-local settings, saved designs and source images remain on their original origin.

Run `npm run test:api -- https://random.design` to check the live site, API, MCP and CLI. The snapshot upload and deletion tests run only on localhost.

### Project Structure

```
worker/               # HTTP, MCP, editor schemas, rendering and snapshot storage
public/random-design.mjs  # Standalone CLI
src/
├── images/           # Shared recipes, URLs and SVG rendering
├── components/       # Shared UI (shell, sidebar, controls)
│   └── controls/     # Reusable: slider, select, color, switch, section
├── hooks/            # useSettings, useP5, useFavicon, useMobile
├── lib/              # Utilities (color, math, texture, export)
└── tools/            # One directory per tool
    └── <name>/
        ├── index.tsx   # React component (sidebar controls + canvas mount)
        ├── sketch.ts   # Rendering logic (or engine.ts for Dither)
        └── types.ts    # Settings type definition
```

Each tool is a lazy-loaded route (`/topo`, `/blocks`, etc.) with its own canvas renderer and settings sidebar. Tools share UI components, theming, and utilities but are otherwise independent.

### Key Architecture

- **`useSettings(key, defaults)`** persists tool settings to localStorage with 200ms debounced writes and merges with defaults on load
- **`useP5(containerRef, sketchFn, settings)`** manages p5.js instance lifecycle, keeps a settingsRef in sync, and calls `redraw()` for static tools
- All p5 tools use **instance mode** — every p5 global is prefixed with `p.` (e.g., `p.background()`, `p.createCanvas()`)
- Hot rendering loops use direct Canvas 2D API (`ctx.beginPath/moveTo/lineTo/stroke`) instead of p5 methods for performance
- Expensive computations (elevation fields, contour extraction) are cached and only recomputed when relevant inputs change

## License

[MIT](LICENSE)
