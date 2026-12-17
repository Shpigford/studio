import math from "p5/math"
import type { RasterFormat } from "./encode"
import { organicImage, plotterImage, topoImage } from "./strokes"
import type { DrawingMath } from "@/lib/drawing-math"
import { generatePaths, processPath } from "@/tools/organic/geometry"
import { generateOrganicSvg } from "@/tools/organic/svg"
import type { OrganicSettings } from "@/tools/organic/types"
import { plotterGeometry } from "@/tools/plotter/geometry"
import { generatePlotterSvg } from "@/tools/plotter/svg"
import type { PlotterSettings } from "@/tools/plotter/types"
import { extractContours } from "@/tools/topo/contours"
import { generateElevationField, applyTextureEffects } from "@/tools/topo/geometry"
import { generateTopoSvg } from "@/tools/topo/svg"
import type { TopoSettings } from "@/tools/topo/types"

// A fresh instance per render keeps noiseDetail and the random streams isolated.
function drawing(seed: number, width: number, height: number) {
  const p = { width, height, PI: Math.PI, TWO_PI: Math.PI * 2, HALF_PI: Math.PI / 2 } as DrawingMath
  math({ registerAddon(install) { install({}, p, {}) } })
  p.noiseSeed(seed)
  p.randomSeed(seed)
  return p
}

function organicGeometry(s: OrganicSettings, width: number, height: number) {
  const p = drawing(s.seed, width, height)
  const base = generatePaths(p, s)
  p.randomSeed(s.seed)
  p.noiseSeed(s.seed)
  const paths = base.flatMap((path, i) => {
    if (path.length < 2) return []
    const { px, py } = processPath(p, path, i, s)
    return [path.map((_, j) => ({ x: px[j], y: py[j] }))]
  })
  return { paths, width, height }
}

export function organic(s: OrganicSettings, width: number, height: number) {
  return {
    svg: () => generateOrganicSvg(organicGeometry(s, width, height), s),
    raster: (format: RasterFormat) => organicImage(organicGeometry(s, width, height), s, format),
  }
}

export function plotter(s: PlotterSettings, width: number, height: number) {
  const p = drawing(s.seed, width, height)
  const geometry = plotterGeometry(p, s)
  const svg = () => generatePlotterSvg(geometry)
  // Keep long diagonal hatching, filled polygons and other shapes on resvg.
  const dots = geometry.elements.every(el => el.type === "shape" && el.shapeType === "circle" && el.filled)
  const lines = s.patternType !== "hatching" && geometry.elements.every(el => el.type === "path" && !el.filled)
  return { svg, raster: dots || lines ? (format: RasterFormat) => plotterImage(geometry, format) : undefined }
}

export function topo(s: TopoSettings, width: number, height: number) {
  const p = drawing(s.seed, width, height)
  const elevationField = generateElevationField(p, s, width, height)
  const raw = extractContours({ elevationField, levels: s.contourLevels, width, height }, 65000)
  p.randomSeed(s.seed)
  p.noiseSeed(s.seed)
  const contours = raw.filter(c => c.points.length >= 2)
    .map(({ points, level }) => ({
      level, points: s.wobble || s.roughness ? applyTextureEffects(p, points, level, s) : points,
    }))
  const geometry = { contours, width, height }
  return { svg: () => generateTopoSvg(geometry, s), raster: (format: RasterFormat) => topoImage(geometry, s, format) }
}
