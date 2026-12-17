import { z } from "zod"
import { defaults, hexPalette, palettes, sizes } from "@/images/recipes"

const names = <T extends object>(obj: T) => Object.keys(obj) as (keyof T & string)[]
export const paletteNames = names(palettes)
export const sizeNames = names(sizes)
const number = (min: number, max: number) => z.number().min(min).max(max)
const int = (min: number, max: number) => z.int().min(min).max(max)
const seed = int(0, 99999)
export const options = {
  seed: seed.default(defaults.seed).describe("Keep the seed to recolor. Change it for a variation."),
  palette: z.union([z.enum(paletteNames), z.string().regex(hexPalette).toLowerCase()]).default(defaults.palette)
    .describe("Named palette or four six-digit hex colors from dark to light, comma-separated without #."),
  size: z.enum(sizeNames).default(defaults.size).describe("cover 1200×630, square 1080×1080 or story 1080×1920"),
}
export const recipeOptions = z.strictObject(options)
export const packedSettings = z.string().min(1).max(4096).regex(/^[\w-]+$/)

const pct = int(0, 100), deg = int(0, 360), fraction = number(0, 1)
const hex = z.string().regex(/^#[a-fA-F0-9]{6}$/).toLowerCase()
const palette = z.string().regex(/^[a-zA-Z0-9_-]{1,32}$/)
const canvas = {
  canvasPreset: z.enum(["custom", "wide", "tall", "square", "portrait", "landscape"]).describe("Leave custom for size or pixel dimensions. Wide and tall exceed the API pixel limit."),
  customWidth: int(256, 3840).describe("Width in pixels when canvasPreset is custom."),
  customHeight: int(256, 3840).describe("Height in pixels when canvasPreset is custom."),
}
const paper = { ...canvas, seed, bgColor: hex.describe("Background behind the artwork.") }
const ramp = z.enum(["mono", "topo", "ocean", "earth", "sunset", "forest", "heat"])
const blocks = z.strictObject({
  ...paper, palette,
  patternType: z.enum(["grid", "horizontal", "diagonal", "mondrian"]).describe("Choose a layout before tuning its density."),
  gridDivisions: int(2, 10).describe("Rows and columns before merging grid cells."),
  rotation: deg.describe("Rotate the whole composition in degrees."),
  colors: z.array(hex).length(5).describe("Five fills. The first three are accents and the last two are base colors."),
  complexity: int(0, 8).describe("More splits in Mondrian, more sections in bands and diagonal strips. Grid ignores this."),
  asymmetry: pct.describe("Vary split proportions in Mondrian or band heights in horizontal."),
  edgeWobble: pct.describe("Add uneven edges to the vector shapes."),
  lineColor: hex.describe("Outline color when lineWeight is positive."),
  lineWeight: number(0, 10).describe("Outline width in pixels. Zero removes outlines."),
  colorDensity: pct.describe("Percent chance of drawing from the first three fills."),
  blockCount: int(1, 20).describe("Large block attempts in grid or band count control in horizontal."),
  texture: pct.describe("Paper texture strength in PNG."),
  grain: pct.describe("Fine print noise in PNG."),
  halftone: pct.describe("Strength of the halftone screen in PNG."),
  halftoneSize: int(1, 12).describe("Dot spacing when halftone is enabled."),
  halftoneMisalign: pct.describe("Offset the color channels of the halftone."),
  halftoneAngle: int(0, 90).describe("Rotate the halftone screen in degrees."),
})
const dither = z.strictObject({
  ...canvas, sourceType: z.literal("gradient"),
  gradientType: z.enum(["conic", "radial", "linear", "noise"]).describe("Light source under the marks. Use linear for a sweep or radial for a focal point."),
  gradientAngle: deg.describe("Source angle in degrees for conic or linear. Omit to vary with seed."),
  angle: deg.describe("Direction in degrees of the linear dither overlay."),
  gradientSeed: seed.optional().describe("Pin the radial center or noise field independently of seed."),
  pattern: z.enum(["bayer2", "bayer4", "bayer8", "halftone", "dots", "crosses", "grid", "lines", "scales"]).describe("Threshold matrix or motif. Applies only to threshold style."),
  shapeType: z.enum(["square", "diamond", "circle"]).describe("Silhouette of each cell."),
  ditherMode: z.enum(["image", "radial", "linear"]).describe("Use image for the source alone. Linear and radial blend in another brightness field."),
  ditherStyle: z.enum(["threshold", "scaled"]).describe("Threshold varies color by pattern. Scaled shrinks marks in bright areas."),
  cellSize: int(2, 32).describe("Cell width and height in pixels. Larger cells give coarser marks."),
  scale: int(10, 200).describe("Radial overlay distance multiplier in percent."),
  offsetX: int(-100, 100).describe("Horizontal shift of the radial overlay center in percent."),
  offsetY: int(-100, 100).describe("Vertical shift of the radial overlay center in percent."),
  colors: z.array(z.strictObject({ color: hex, weight: number(0, 100) })).min(2).max(16).describe("Dark to light. Weights are relative and at least one must be positive."),
})
const gradients = z.strictObject({
  ...canvas, seed,
  colorStops: z.array(z.strictObject({ color: hex, position: number(0, 100) })).min(2).max(5).describe("Color at each percentage along the gradient. Include endpoints at 0 and 100."),
  flowAngle: deg.describe("Gradient direction in degrees."),
  noiseScale: number(.5, 5).describe("Increase for finer surface features."),
  noiseIntensity: pct.describe("Amount of noise mixed into the surface."),
  curveDistortion: pct.describe("Bend the color bands around the folds."),
  noiseOctaves: int(1, 6).describe("Number of layers of fine noise."),
  depthIntensity: pct.describe("Strength of the relief lighting."),
  highlightStrength: pct.describe("Brightness of reflective ridges."),
  shadowStrength: pct.describe("Darkening on the shaded side of folds."),
  foldScale: int(10, 100).describe("Frequency of folds in the glass."),
  grainIntensity: int(0, 30).describe("Film grain strength. Zero gives a clean finish."),
  grainSize: number(.5, 3).describe("Size of individual grain marks."),
  brightness: int(-50, 50).describe("Lighten or darken the whole image. Zero is neutral."),
  contrast: int(50, 200).describe("Contrast percentage. 100 is neutral."),
  saturation: int(0, 200).describe("Color intensity percentage. Zero gives grayscale."),
  isAnimating: z.literal(false), animationSpeed: int(1, 100),
  frameTime: number(0, 86400).describe("Seconds along the gradient timeline after the seeded starting point."),
})
const topo = z.strictObject({
  ...paper, noiseScale: number(.002, .1).describe("Increase for broader hills and fewer small islands."),
  contourLevels: int(2, 50).describe("Elevation slices. Increase to pack the lines closer together."),
  octaves: int(1, 6).describe("Layers of terrain detail."),
  falloff: number(.1, .75).describe("Weight retained by each finer layer of terrain."),
  lineColor: hex.describe("Line color in single mode and starting color in elevation mode."),
  grain: z.literal(0), opacity: pct.describe("Line opacity in percent."),
  colorMode: z.enum(["single", "elevation", "palette"]).describe("Single uses lineColor. Elevation fades toward the background. Palette uses ramp."),
  palette: ramp, strokeWeight: number(.1, 10).describe("Contour width in pixels."),
  wobble: number(0, 50).describe("Smooth sideways drift along each contour."),
  roughness: number(0, 30).describe("Independent jitter at each contour point."),
  margin: int(0, 100).describe("Inset the drawing from each edge in pixels."),
  smoothing: pct.describe("Zero draws straight segments. Positive values enable splines."),
})
const path = {
  steps: int(2, 500).describe("Maximum steps per path."),
  stepLength: number(.1, 40).describe("Distance per step in pixels."),
}
const organic = z.strictObject({
  ...paper, palette, grainAmount: z.literal(0), textureAmount: z.literal(0),
  pathType: z.enum(["waves", "wandering", "flowField"]).describe("Select the matching group of path settings."),
  gradientType: z.enum(["pathAlong", "horizontal", "vertical", "radial", "angular"]).describe("Follow each path or map colors across the canvas."),
  pathCount: int(1, 100).describe("Number of wandering or flow field paths. Waves use waves.count."),
  padding: pct.describe("Clip the drawing this many pixels from each edge."),
  lineWeight: number(.1, 50).describe("Path width in pixels."),
  wobble: number(0, 50).describe("Smooth undulations along the stroke."),
  roughness: number(0, 50).describe("Random displacement of individual points."),
  taper: pct.describe("Thin both ends of the stroke. Zero keeps the width constant."),
  colorStops: z.array(z.strictObject({ color: hex, position: number(0, 100) })).min(2).max(12).describe("Colors and their percentage positions along the gradient."),
  waves: z.strictObject({
    count: int(1, 60).describe("Number of wave lines."),
    frequency: number(.001, .2).describe("Increase for more cycles across the canvas."),
    harmonics: int(1, 8).describe("Extra wave components for more complex curves."),
    amplitude: number(0, 200).describe("Wave height in pixels."),
    variation: pct.describe("How much neighboring waves differ."),
    phaseShift: number(0, 10).describe("Shift the wave phase between lines."),
  }),
  flowField: z.strictObject({
    ...path,
    noiseScale: number(.001, .1).describe("Spatial frequency of the direction field."),
    turbulence: number(0, 10).describe("Increase for stronger turns in the field."),
  }),
  wandering: z.strictObject({
    ...path,
    steps: int(2, 1000).describe("Maximum steps per wandering path."),
    angleVar: number(0, 5).describe("Random turn strength at each step."),
    momentum: fraction.describe("Retention of the previous heading."),
    attraction: fraction.describe("Pull toward the center of the drawing."),
  }),
})
const plotter = z.strictObject({
  ...paper, palette, textureAmount: z.literal(0), textureSize: number(.1, 10),
  patternType: z.enum(["dotGrid", "flowField", "concentric", "waves", "hatching", "geometric"]).describe("Select the layout and its matching group of controls."),
  shapeType: z.enum(["circle", "square", "line", "cross", "ring", "diamond"]).describe("Mark drawn at each dotGrid or geometric grid point."),
  margin: int(0, 100).describe("Inset the drawing in pixels."),
  jitter: fraction.describe("Random displacement within each dotGrid cell."),
  strokeWeight: number(.1, 10).describe("Base pen width in pixels."),
  minSize: number(1, 60).describe("Smallest grid mark in pixels."),
  maxSize: number(1, 100).describe("Largest grid mark in pixels."),
  rotation: deg.describe("Rotate grid marks in degrees."),
  colors: z.array(hex).min(1).max(8).describe("Ink colors for the marks and paths."),
  columns: int(2, 100).describe("Horizontal dotGrid cell count."),
  rows: int(2, 100).describe("Vertical dotGrid cell count."),
  filled: z.boolean().describe("Fill closed grid shapes."),
  noiseScale: number(.001, .1).describe("Spatial frequency of variation across the drawing."),
  noiseIntensity: number(0, 5).describe("Strength of size, direction or path variation."),
  wobble: number(0, 20).describe("Smooth deformation of grid shapes."),
  roughness: number(0, 20).describe("Random jitter on grid shape edges."),
  strokeTaper: fraction.describe("Thin the ends of deformed line marks with a normal brush."),
  brushType: z.enum(["normal", "stippled", "multiStroke", "stamp", "calligraphic"]).describe("Pen treatment for paths. Use waves, hatching, flowField or concentric."),
  stippled: z.strictObject({
    dotSpacing: number(1, 50).describe("Distance between stippled marks in pixels."),
    dotSize: number(.1, 20).describe("Base stipple size."),
    sizeVariation: fraction.describe("Random variation in mark size."),
    dash: z.boolean().describe("Replace stipple dots with short dashes."),
    dashLength: number(.1, 30).describe("Length of each dash."),
  }),
  multiStroke: z.strictObject({
    count: int(1, 10).describe("Number of parallel strokes."),
    spread: number(0, 30).describe("Total distance between outer strokes."),
    variation: fraction.describe("Random displacement of repeated strokes."),
  }),
  calligraphic: z.strictObject({
    angle: deg.describe("Nib angle in degrees."),
    minWidth: number(.1, 20).describe("Thinnest pen width."),
    maxWidth: number(1, 30).describe("Thickest pen width."),
    smoothing: fraction.describe("Smooth transitions in pen width."),
  }),
  stamp: z.strictObject({
    shape: z.enum(["circle", "square", "triangle", "star", "cross"]).describe("Shape repeated along a path."),
    spacing: number(1, 100).describe("Spacing in pixels."),
    size: number(1, 50).describe("Stamp size in pixels."),
    sizeVariation: fraction.describe("Random variation in mark size."),
    rotation: deg.describe("Base stamp rotation in degrees."),
    rotationVariation: deg.describe("Random rotation range in degrees."),
    scatter: number(0, 50).describe("Random stamp displacement."),
  }),
  flowField: z.strictObject({
    ...path,
    lineCount: int(1, 800).describe("Number of paths started in the flow field."),
  }),
  concentric: z.strictObject({
    count: int(1, 100).describe("Maximum rings that fit."),
    spacing: number(1, 100).describe("Spacing in pixels."),
  }),
  waves: z.strictObject({
    count: int(1, 100).describe("Number of wave paths."),
    amplitude: number(0, 150).describe("Wave height in pixels."),
    frequency: number(.001, .2).describe("Increase for shorter wavelengths."),
  }),
  hatching: z.strictObject({
    angle: deg.describe("Line direction in degrees."),
    spacing: number(1, 100).describe("Spacing in pixels."),
    crossHatch: z.boolean().describe("Draw a second set of lines at right angles."),
  }),
  geometric: z.strictObject({
    shape: z.enum(["hexagon", "triangle", "square"]).describe("Lattice for placing the marks."),
    size: number(10, 200).describe("Grid cell size in pixels."),
  }),
})

export const schemas = { blocks, dither, plotter, organic, topo, gradients }

// Partial controls for named requests. Nested brush and path groups also accept patches.
const reserved = { seed: true, palette: true } as const
export const controls = {
  blocks: blocks.omit(reserved).partial(),
  dither: dither.omit({ sourceType: true }).partial(),
  gradients: gradients.omit({ seed: true, isAnimating: true, animationSpeed: true }).partial(),
  topo: topo.omit({ ...reserved, grain: true }).extend({
    ramp: ramp.describe("Elevation colors when colorMode is palette. Independent of the shared palette option."),
  }).partial(),
  organic: organic.omit({ ...reserved, grainAmount: true, textureAmount: true }).extend({
    flowField: organic.shape.flowField.partial(), wandering: organic.shape.wandering.partial(),
    waves: organic.shape.waves.partial(),
  }).partial(),
  plotter: plotter.omit({ ...reserved, textureAmount: true, textureSize: true }).extend({
    stippled: plotter.shape.stippled.partial(), multiStroke: plotter.shape.multiStroke.partial(),
    stamp: plotter.shape.stamp.partial(), calligraphic: plotter.shape.calligraphic.partial(),
    concentric: plotter.shape.concentric.partial(), waves: plotter.shape.waves.partial(),
    flowField: plotter.shape.flowField.partial(), hatching: plotter.shape.hatching.partial(),
    geometric: plotter.shape.geometric.partial(),
  }).partial(),
}
