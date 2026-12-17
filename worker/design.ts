import { z } from "zod"
import { settingsToBase64Url, settingsFromBase64Url } from "@/lib/url-settings"
import { resolveCanvasSize } from "@/lib/canvas-size"
import { seededRandom } from "@/lib/math"
import { palettes, sizes, type Design } from "@/images/recipes"
import { packedPath, type ImageTool } from "@/images/tools"
import { renderDesign } from "@/images/render"
import { DEFAULTS as blocks } from "@/tools/blocks/config"
import { DEFAULTS as dither } from "@/tools/dither/config"
import { DEFAULTS as gradients } from "@/tools/gradients/config"
import { drawDither } from "./dither"
import { checkedGeometry } from "./raster"
import type { RasterFormat } from "./encode"
import { gradientImage } from "./gradients"
import { DEFAULTS as organic } from "@/tools/organic/config"
import { DEFAULTS as plotter } from "@/tools/plotter/config"
import { DEFAULTS as topo } from "@/tools/topo/config"
import { controls, packedSettings, recipeOptions, schemas } from "./schema"
import * as geometry from "./geometry"

const base = { blocks, dither, organic, plotter, topo, gradients }
type Fields = Record<string, unknown>
type Input = { size?: string; palette?: string; seed?: number; settings?: Fields; s?: string }

export function namedSettings(tool: ImageTool, input: Input) {
  const { seed, palette, size } = recipeOptions.parse({
    seed: input.seed, palette: input.palette, size: input.size,
  })
  const [customWidth, customHeight] = sizes[size]
  const colors = palettes[palette as keyof typeof palettes] ?? palette.split(",").map(c => "#" + c)
  const settings: Fields = { ...base[tool], canvasPreset: "custom", customWidth, customHeight }
  switch (tool) {
    case "blocks":
      Object.assign(settings, {
        bgColor: colors[3], colors: [...colors, colors[0]], palette: "custom", texture: 0, grain: 0, edgeWobble: 0,
      })
      break
    case "dither":
      Object.assign(settings, { gradientType: "conic", cellSize: 10, colors: colors.map(color => ({ color, weight: 1 })) })
      break
    case "gradients":
      settings.colorStops = colors.map((color, i) => ({ color, position: Math.round(100 * i / (colors.length - 1)) }))
      break
    case "topo":
      Object.assign(settings, { bgColor: colors[0], lineColor: colors[3] })
      break
    case "organic":
      Object.assign(settings, {
        bgColor: colors[0], palette: "custom", waves: { ...organic.waves, count: 9 },
        colorStops: colors.slice(1).map((color, i) => ({ color, position: i * 50 })),
      })
      break
    case "plotter":
      Object.assign(settings, { bgColor: colors[3], palette: "custom", colors: colors.slice(0, 3) })
  }
  const patch = controls[tool].parse(input.settings ?? {})
  for (const [key, value] of Object.entries(patch)) {
    if (key === "ramp") settings.palette = value
    else if (typeof value === "object" && !Array.isArray(value)) {
      settings[key] = { ...settings[key] as object, ...value }
    } else settings[key] = value
  }
  return { settings, seed }
}

function unpack(tool: ImageTool, input: Input) {
  if (input.size !== undefined || input.palette !== undefined || input.settings !== undefined) {
    throw new RangeError("Use packed settings alone or with a seed.")
  }
  const obj = settingsFromBase64Url(packedSettings.parse(input.s))
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new RangeError("Invalid packed settings.")
  return { settings: { ...base[tool], ...obj } as Fields, seed: input.seed }
}

function varyDither(settings: Fields, seed: number, pinned: Fields = {}) {
  const rng = seededRandom(seed)
  if ((settings.gradientType === "noise" || settings.gradientType === "radial") && pinned.gradientSeed == null) settings.gradientSeed = seed
  if (settings.gradientType === "conic" && pinned.gradientAngle == null) settings.gradientAngle = Math.floor(rng() * 360)
  if (settings.gradientType === "linear" && pinned.gradientAngle == null) settings.gradientAngle = Math.floor(rng() * 91)
  if (settings.ditherMode === "linear" && pinned.angle == null) settings.angle = Math.floor(rng() * 360)
  if (settings.ditherMode === "radial") {
    if (pinned.offsetX == null) settings.offsetX = Math.floor(100 * rng()) - 50
    if (pinned.offsetY == null) settings.offsetY = Math.floor(100 * rng()) - 50
    if (pinned.scale == null) settings.scale = Math.floor(100 * rng()) + 45
  }
}

// Validate the resolved editor state again, including decoded links and nested groups.
// Metrics and edit links always describe the actual output, including Dither's whole cells.
export function resolveDesign(origin: string, tool: ImageTool, input: Input) {
  const { settings, seed } = input.s === undefined ? namedSettings(tool, input) : unpack(tool, input)
  if (seed !== undefined) {
    if (tool === "dither") varyDither(settings, seed, input.settings)
    else settings.seed = seed
  }
  if (settings.sourceType === "image") throw new RangeError("Photos stay local. Download the PNG to share it.")
  if (tool !== "blocks" && (settings.grainAmount || settings.textureAmount || settings.grain)) {
    throw new RangeError("Download a PNG from the editor to keep paper or grain.")
  }
  if (tool === "gradients" && settings.isAnimating) throw new RangeError("Pause the gradient to copy a frame.")
  const state = schemas[tool].parse(settings)
  let [width, height] = resolveCanvasSize(state.canvasPreset, state.customWidth, state.customHeight)
  if ("cellSize" in state) {
    if (!state.colors.some(c => c.weight > 0)) throw new RangeError("Give at least one color a positive weight.")
    const cols = Math.ceil(width / state.cellSize), rows = Math.ceil(height / state.cellSize)
    const tiled = state.pattern.startsWith("bayer") && state.gradientType !== "noise"
      && state.ditherStyle === "threshold" && cols >= 32
    if (cols * rows > (tiled ? 80000 : 24000)) throw new RangeError("Too many cells. Increase cell size.")
    width = cols * state.cellSize
    height = rows * state.cellSize
  }
  if (width * height > 4194304) throw new RangeError("Use a canvas up to 4 MP or download a PNG from the editor.")
  if ("pathType" in state) {
    const points = state.pathType === "waves"
      ? state.waves.count * Math.ceil((width + 101) / 3)
      : state.pathCount * (state[state.pathType].steps + 1)
    if (points > 8000) throw new RangeError("Reduce paths, waves or steps.")
  }
  const effects = "halftone" in state && (state.grain || state.texture || state.halftone) ? state : undefined
  const packed = settingsToBase64Url(state)
  const result = {
    tool, width, height, settings: state,
    editUrl: `${origin}/${tool}?draft=1&s=${packed}`,
    pngUrl: origin + packedPath(tool, "png", packed),
    webpUrl: origin + packedPath(tool, "webp", packed),
    svgUrl: tool === "gradients" ? null : origin + packedPath(tool, "svg", packed),
    ...(effects ? { note: "PNG and WebP include print effects. SVG contains the vector layer." } : {}),
  }
  if ("flowAngle" in state) return { result, effects, svg: null, raster: (format: RasterFormat) => gradientImage(state, width, height, format) }
  if ("contourLevels" in state || "brushType" in state) {
    const draw = () => "contourLevels" in state
      ? geometry.topo(state, width, height)
      : geometry.plotter(state, width, height)
    return { result, effects, ...checkedGeometry(result.pngUrl, draw) }
  }
  if ("pathType" in state) return { result, effects, ...geometry.organic(state, width, height) }
  const drawing = "cellSize" in state
    ? drawDesign({ tool: "dither", settings: state, width, height })
    : drawDesign({ tool: "blocks", settings: state, width, height })
  return { result, effects, ...drawing }
}

export function drawDesign(design: Design) {
  const { tool, settings, width, height } = design
  const svg = () => renderDesign(design)
  return tool === "dither" ? { svg, ...drawDither(settings, width, height) } : { svg }
}

export function fieldValue(value: string): unknown {
  if (!/^(?:-?[0-9]|true$|false$|\[|\{)/.test(value)) return value
  try { return JSON.parse(value) } catch { throw new RangeError("Use valid numbers, booleans or JSON.") }
}

export function reason(error: unknown) {
  if (error instanceof RangeError) return error.message
  if (error instanceof z.ZodError) {
    const issue = error.issues[0]
    return (issue.path.length ? issue.path.join(".") + " — " : "") + issue.message.slice(0, 160)
  }
  throw error
}
