import math from "p5/math"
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

export function organic(s: OrganicSettings, width: number, height: number) {
  const p = drawing(s.seed, width, height)
  const base = generatePaths(p, s)
  p.randomSeed(s.seed)
  p.noiseSeed(s.seed)
  const paths = base.flatMap((path, i) => {
    if (path.length < 2) return []
    const { px, py } = processPath(p, path, i, s)
    return [path.map((_, j) => ({ x: px[j], y: py[j] }))]
  })
  return generateOrganicSvg({ paths, width, height }, s)
}

export function plotter(s: PlotterSettings, width: number, height: number) {
  const p = drawing(s.seed, width, height)
  const geometry = plotterGeometry(p, s)
  return () => generatePlotterSvg(geometry)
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
  return () => generateTopoSvg({ contours, width, height }, s)
}
