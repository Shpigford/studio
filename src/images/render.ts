import { layout } from "@/tools/blocks/layout"
import { generateBlocksSvg } from "@/tools/blocks/svg"
import { buildEngineSettings, generateGradientGrid } from "@/tools/dither/engine"
import { generateDitherSvg } from "@/tools/dither/svg"
import { design, type Design, type Recipe } from "./recipes"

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
