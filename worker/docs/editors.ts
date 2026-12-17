import { z } from "zod"
import type { ImageTool } from "@/images/tools"
import { controls } from "../schema"
import { namedSettings } from "../design"

type Editor = {
  title: string
  purpose: string
  palette: string
  settings: Record<string, unknown>
  tips: string[]
}

export const editors = {
  blocks: {
    title: "Blocks", purpose: "Geometric posters, stripes and print textures.", palette: "acid",
    settings: { patternType: "grid", gridDivisions: 9, lineWeight: 3, grain: 20 },
    tips: [
      "For a regular grid, increase `gridDivisions` and reduce `blockCount`. For irregular rectangles, use `patternType=mondrian` and raise `complexity`. Try `horizontal` for bands or `diagonal` for cut paper.",
      "A shared palette has four colors. Blocks repeats the darkest as its fifth fill and uses the lightest for the background. To set all five fills individually, pass `colors` as an array of five hex strings.",
      "PNG and WebP include grain, texture and halftone. SVG keeps the outlines and wobbly edges.",
    ],
  },
  dither: {
    title: "Dither", purpose: "Pixel art, halftones and patterned gradients.", palette: "ocean",
    settings: { gradientType: "linear", pattern: "crosses", shapeType: "diamond", cellSize: 15 },
    tips: [
      "Choose the source with `gradientType`. Use `ditherStyle=threshold` for patterns like crosses or lines. For dots that shrink toward the light, use `ditherStyle=scaled` and `shapeType=circle`. Scaled mode ignores `pattern`.",
      "Keep `ditherMode=image` for the original brightness field. This mode still uses a generated gradient. Photos stay in the browser. Download a PNG to share a photo design.",
      "Leave angles, radial offsets and `gradientSeed` out to let the seed vary them. Pin just the ones you want to keep. For a linear gradient try `gradientAngle` between 0 and 90.",
      "The renderer rounds each dimension up to a whole cell. A 1200×630 cover at `cellSize=12` becomes 1200×636. The limit is 24,000 cells, or 80,000 for a Bayer threshold pattern with at least 32 columns and a non-noise source. Increase `cellSize` first.",
    ],
  },
  plotter: {
    title: "Plotter", purpose: "Pen drawings, stippled waves and repeating marks.", palette: "ink",
    settings: { patternType: "waves", brushType: "stippled", waves: { count: 12 }, stippled: { dotSize: 4 } },
    tips: [
      "For paths, choose `waves`, `flowField`, `concentric` or `hatching` and set `brushType`. For repeating symbols, use `dotGrid` or `geometric` with `shapeType`. In geometric mode, `geometric.shape` controls the lattice, while `shapeType` controls each mark.",
      "Pass a group with the matching name. For instance `{\"patternType\":\"hatching\",\"hatching\":{\"crossHatch\":true,\"spacing\":18}}` adds a second set of lines without changing the default angle.",
      "Use at most 16,000 elements and 80,000 points. If it exceeds the limit, use fewer lines or increase `stamp.spacing` or `stippled.dotSpacing`. Paper texture is available in the browser.",
    ],
  },
  organic: {
    title: "Organic", purpose: "Flowing ribbons and curves that change color along their length.", palette: "acid",
    settings: { pathType: "waves", lineWeight: 12, waves: { count: 7, amplitude: 80 }, taper: 75 },
    tips: [
      "For parallel curves set `pathType=waves` and use `waves.count`. For independent paths use `wandering` or `flowField` and set `pathCount`. Increase `wandering.momentum` for smoother turns.",
      "Use `gradientType=pathAlong` to repeat the gradient along every stroke. Choose `horizontal` to color all paths by their position on the canvas instead.",
      "Allow up to 8,000 points. For wandering and flow fields keep pathCount × (steps + 1) within this limit. At cover size use up to 18 waves. Export a PNG from the editor if you need paper or grain.",
    ],
  },
  topo: {
    title: "Topo", purpose: "Topographic contour lines and elevation maps.", palette: "ink",
    settings: { colorMode: "palette", ramp: "earth", contourLevels: 24, noiseScale: 0.027, strokeWeight: 3 },
    tips: [
      "Use `colorMode=single` for one ink, `elevation` to fade into the background, or `palette` to color by height. The shared `palette` sets the background and initial line color. The separate `ramp` selects elevation colors only in palette mode. The returned editor state stores the ramp as `settings.palette`. When changing a request, send that value as `ramp`.",
      "For broad, quiet contours, raise `noiseScale` and reduce `contourLevels`. For a denser terrain lower the scale gradually. Above 65,000 contour segments the request fails. Try `noiseScale=0.03` and `contourLevels=16`.",
    ],
  },
  gradients: {
    title: "Gradients", purpose: "Smooth backgrounds, folded glass and soft light. Available as PNG, WebP and JSON.", palette: "ocean",
    settings: { flowAngle: 35, foldScale: 70, grainIntensity: 6, frameTime: 2.5 },
    tips: [
      "For a quieter background, lower `curveDistortion` and `highlightStrength`. For glassy ridges raise `depthIntensity`. Replace the palette with two to five `colorStops` to put a narrow band of light exactly where you want it.",
      "Seed zero starts at the editor’s initial frame. Other seeds choose different starting points. Keep the seed and advance `frameTime` in seconds for nearby frames. Pause in the editor before copying an image URL.",
      "Use `webpUrl` for a compact preview or `pngUrl` to preserve grain. The API returns a still and sets `svgUrl` to null. Fine grain can differ from the browser’s WebGL export. Use the editor for MP4 or download a PNG to preserve the exact frame.",
    ],
  },
} satisfies Record<ImageTool, Editor>

type Field = {
  type: string
  minimum?: number
  maximum?: number
  enum?: string[]
  description?: string
  minItems?: number
  maxItems?: number
  items?: Field
  properties?: Record<string, Field>
}

function values(field: Field): string {
  if (field.enum) return field.enum.map(value => "`" + value + "`").join(", ")
  if (field.type === "string") return "`#RRGGBB`"
  if (field.type === "boolean") return "`true`, `false`"
  if (field.items) {
    const count = field.minItems === field.maxItems ? field.minItems : `${field.minItems}–${field.maxItems}`
    const members = field.items.properties
    const shape = members ? Object.entries(members).map(([key, value]) => key + " " + values(value)).join(", ") : values(field.items)
    return `Array of ${count} ${members ? "objects with " : "colors "}${shape}`
  }
  return `${field.type} ${field.minimum}–${field.maximum}`
}

// Read constraints from the same schemas that validate both HTTP and MCP.
// The named settings resolver supplies API defaults without constructing any artwork.
export function parameterTable(tool: ImageTool) {
  const schema = z.toJSONSchema(controls[tool]) as Field
  const { settings } = namedSettings(tool, {})
  const rows = ["| Field | Allowed values | Default | Effect |", "| --- | --- | --- | --- |"]
  function group(fields: Record<string, Field>, defaults: Record<string, unknown>, prefix = "") {
    for (const [key, field] of Object.entries(fields)) {
      const value = defaults[key === "ramp" ? "palette" : key]
      if (field.properties) {
        group(field.properties, value as Record<string, unknown>, key + ".")
        continue
      }
      const seeded = tool === "dither" && ["gradientSeed", "gradientAngle", "angle", "scale", "offsetX", "offsetY"].includes(key)
      const initial = seeded ? "Seeded when active" : Array.isArray(value) ? "From palette" : "`" + value + "`"
      rows.push(["", "`" + prefix + key + "`", values(field), initial, field.description, ""].join(" | ").trim())
    }
  }
  group(schema.properties!, settings)
  return rows.join("\n")
}

export function example(tool: ImageTool, origin: string) {
  const { palette, settings } = editors[tool]
  const seed = 47
  const query = new URLSearchParams({ palette })
  for (const [key, value] of Object.entries(settings)) {
    query.set(key, typeof value === "string" ? value : JSON.stringify(value))
  }
  const base = `${origin}/v1/${tool}/${seed}`
  return {
    png: `${base}.png?${query}`,
    json: `${base}.json?${query}`,
    mcp: JSON.stringify({ style: tool, seed, palette, settings, preview: false }, null, 2),
    cli: `node random-design.mjs ${tool} --seed ${seed} --palette ${palette} --settings '${JSON.stringify(settings)}' --origin ${origin} --out ${tool}.png`,
  }
}
