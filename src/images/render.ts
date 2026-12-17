import { layout } from "@/tools/blocks/layout"
import { generateBlocksSvg } from "@/tools/blocks/svg"
import { buildEngineSettings, generateGradientGrid } from "@/tools/dither/engine"
import { generateDitherSvg } from "@/tools/dither/svg"
import { design, sizes, styleNames, type Design, type Options, type Recipe } from "./recipes"

export function renderSvg(recipe: Recipe) {
  return renderDesign(design(recipe))
}

export function renderDesign({ tool, settings, width, height }: Design) {
  if (tool === "blocks") {
    return generateBlocksSvg(layout(settings, width, height), settings)
  }
  const { grid, cols, rows } = generateGradientGrid(
    settings.gradientType, width, settings.cellSize, height, settings.gradientAngle, settings.gradientSeed,
  )
  return generateDitherSvg(grid, cols, rows, buildEngineSettings(settings))
}

// Keep each panel's own viewport so the diagonal strips clip at its edges.
export function renderSheet(options: Options) {
  const [w, h] = sizes[options.size]
  const panels = styleNames.map((style, i) => {
    const x = (i % 2) * (w + 12)
    const y = Math.floor(i / 2) * (h + 12)
    return renderSvg({ ...options, style }).replace("<svg ", `<svg x="${x}" y="${y}" overflow="hidden" `)
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w+6}" height="${h+6}" viewBox="0 0 ${2*w+12} ${2*h+12}">
    <rect width="100%" height="100%" fill="#181818"/>${panels.join("")}</svg>`
}
