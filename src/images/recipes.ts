import { seededRandom } from "@/lib/math"
import { settingsToBase64Url } from "@/lib/url-settings"
import { DEFAULTS as blocks } from "@/tools/blocks/config"
import type { BlocksSettings } from "@/tools/blocks/types"
import { DEFAULTS as dither } from "@/tools/dither/config"
import type { DitherSettings } from "@/tools/dither/types"

export const styles = {
  flare: "A pixelated sweep of color radiating from the center",
  cut: "Diagonal strips with hand-cut edges",
  orbit: "Halftone dots surrounded by open space",
  tile: "Asymmetric blocks of solid color",
}

export const palettes = {
  solar: ["#200b35", "#cf1947", "#ff6727", "#ffdf92"],
  ocean: ["#050f31", "#1740b8", "#27beb6", "#d2ffe0"],
  ink: ["#161613", "#51504a", "#aeaa99", "#faf4e0"],
  acid: ["#121d18", "#066f53", "#c5fe3f", "#f6fad8"],
}

export const sizes = { cover: [1200, 630], square: [1080, 1080], story: [1080, 1920] } as const

export type Style = keyof typeof styles
export type Options = { seed: number; palette: string; size: keyof typeof sizes }
export type Recipe = Options & { style: Style }
export const styleNames = Object.keys(styles) as Style[]
export const defaults: Recipe = { style: "flare", seed: 42, palette: "solar", size: "cover" }
export const hexPalette = /^[0-9a-f]{6}(,[0-9a-f]{6}){3}$/i

export function imagePath(options: Options, style: Style | "ideas", format: "svg" | "png" | "webp" | "json") {
  return `/v1/${style}/${options.seed}.${format}?palette=${options.palette}&size=${options.size}`
}

export type Design = { width: number; height: number } & (
  | { tool: "blocks"; settings: BlocksSettings }
  | { tool: "dither"; settings: DitherSettings }
)

// The editor and the Worker both consume this exact recipe.
export function design({ style, seed, palette, size }: Recipe): Design {
  const [width, height] = sizes[size]
  const colors = Object.prototype.hasOwnProperty.call(palettes, palette)
    ? palettes[palette as keyof typeof palettes]
    : palette.split(",").map(hex => "#" + hex)
  const canvas = { canvasPreset: "custom" as const, customWidth: width, customHeight: height }

  if (style === "tile" || style === "cut") {
    const cut = style === "cut"
    const settings: BlocksSettings = {
      ...blocks, ...canvas, seed, texture: 0, grain: 0, halftone: 0, rotation: 0, lineWeight: 0,
      patternType: cut ? "diagonal" : "mondrian", complexity: cut ? 7 : 3,
      asymmetry: 75, edgeWobble: cut ? 30 : 0, palette: "custom",
      bgColor: colors[3], colors: [...colors, colors[0]], colorDensity: 64,
    }
    return { tool: "blocks" as const, settings, width, height }
  }

  const flare = style === "flare"
  const rng = seededRandom(seed)
  const settings: DitherSettings = {
    ...dither, ...canvas, sourceType: "gradient", pattern: "bayer4",
    gradientType: flare ? "conic" : "radial", gradientAngle: Math.floor(rng() * 360),
    cellSize: flare ? 10 : 15, shapeType: flare ? "square" : "circle",
    ditherStyle: flare ? "threshold" : "scaled", ditherMode: flare ? "image" : "radial",
    offsetX: Math.floor(rng() * 80) - 40, offsetY: Math.floor(rng() * 80) - 40,
    scale: Math.floor(rng() * 90) + 55, colors: colors.map(color => ({ color, weight: 1 })),
  }
  return { tool: "dither" as const, settings, width, height }
}

export function links(origin: string, recipe: Recipe) {
  const { tool, width, height, settings } = design(recipe)
  return {
    recipe, tool, width, height,
    pngUrl: origin + imagePath(recipe, recipe.style, "png"),
    webpUrl: origin + imagePath(recipe, recipe.style, "webp"),
    svgUrl: origin + imagePath(recipe, recipe.style, "svg"),
    editUrl: `${origin}/${tool}?draft=1&s=${settingsToBase64Url(settings)}`,
  }
}
