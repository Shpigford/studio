// Shared by the editor switcher, server-rendered guides and agent reference.
// The order also determines the 1–9 keyboard shortcuts.
export const tools = [
  {
    id: "ascii", name: "ASCII", title: "Image to ASCII art converter",
    caption: "Build pictures from letters, symbols and numbers.",
    description: "Turn a photo into ASCII art in your browser. Mix character sets, adjust type size and export the result as a PNG.",
    example: "A bouquet of roses shaded with colored characters",
    tip: "Choose a photo with a clear silhouette. Start with one character set and lower Font Size until the edges come into focus. Turn on mixing to use different symbols in the shadows.",
    related: "dither",
  },
  {
    id: "blocks", name: "Blocks", title: "Geometric pattern generator",
    caption: "Divide a canvas into fields of color and add print textures.",
    description: "Build geometric posters from grids, stripes or Mondrian-style rectangles. Download clean SVG shapes or add grain and halftone to a PNG.",
    example: "Staggered rows of black and white paper strips",
    tip: "Choose Grid and set Grid Divisions to 6. Drop Line Weight to zero to let the colors touch. Raise Edge Wobble a little for the look of cut paper.",
    related: "plotter",
  },
  {
    id: "dither", name: "Dither", title: "Image dithering and halftone tool",
    caption: "Turn photos and gradients into pixel patterns.",
    description: "Dither a photo or gradient with Bayer patterns, halftones or dots. Change the cell size, shape and colors to make pixel art in your browser.",
    example: "A portrait in lime green and dark green halftone dots",
    tip: "Choose Image for a photo or Gradient for a generated background. Try the Scaled style with circles. Reduce Cell Size to keep more detail in faces. The API uses generated gradients only.",
    related: "ascii",
  },
  {
    id: "gradients", name: "Gradients", title: "Animated gradient background generator",
    caption: "Animate light across liquid glass.",
    description: "Create flowing color gradients with glass folds, highlights and grain. Save a still as a PNG or record the motion as an MP4.",
    example: "Soft peach and pink light folding into navy blue",
    tip: "Pick two colors and a lighter stop between them. Raise Depth to separate the folds, then reduce Highlights to soften the brightest edges. Pause the motion before copying an image URL.",
    related: "marble",
  },
  {
    id: "marble", name: "Marble", title: "Marbled texture generator",
    caption: "Swirl colors into flowing, marbled textures.",
    description: "Mix colors into marbled backgrounds with watercolor edges, grain and fine veins. Export a PNG or record an animated texture as an MP4.",
    example: "A grainy sweep of pink, violet and pale blue pigment",
    tip: "Start with two similar colors and one contrasting accent. Increase Warp under Fluid to pull them into ribbons. Raise the vein intensity for fine streaks and lower Wind Speed for slower motion.",
    related: "gradients",
  },
  {
    id: "lines", name: "Lines", title: "Generative line art and wave generator",
    caption: "Bend, repeat and distort geometric lines.",
    description: "Draw waves and Lissajous curves with adjustable frequency, spacing and color. Export line art as a PNG or record the motion as an MP4.",
    example: "Concentric violet and teal lines winding into a spiral",
    tip: "Choose Horizontal Lines and raise Line Count to build a band of curves. Adjust Frequency to fit more waves across the canvas. Add a little Wobble for a hand-drawn edge.",
    related: "organic",
  },
  {
    id: "organic", name: "Organic", title: "Flow field and organic curve generator",
    caption: "Draw flowing paths with waves and noise.",
    description: "Generate flowing ribbons, wandering paths and waves. Vary the stroke width, taper and gradient, then export the curves as SVG or PNG.",
    example: "Looping orange and cream strokes on dark paper",
    tip: "Set Path Type to Waves and try seven curves. Increase Line Weight until they nearly touch, then raise Taper to draw the ends into points. Switch to a flow field for less regular paths.",
    related: "lines",
  },
  {
    id: "plotter", name: "Plotter", title: "Pen plotter art generator",
    caption: "Layer ink strokes and marks on textured paper.",
    description: "Design pen plotter patterns with stippling, hatching, waves and grids of marks. Export vector paths as SVG or save the artwork as a PNG.",
    example: "Offset rows of red rings fading into a black background",
    tip: "Choose Waves and the Stippled brush to draw each stroke in dots. Increase the spacing between dots to let the paper show through. Switch to Dot Grid for repeating marks.",
    related: "blocks",
  },
  {
    id: "topo", name: "Topo", title: "Topographic contour map generator",
    caption: "Trace contour lines across imaginary terrain.",
    description: "Create abstract topographic backgrounds from imaginary terrain. Adjust contour density, line weight and elevation colors, then export as PNG or SVG.",
    example: "Thin blue contour lines tracing ridges and valleys",
    tip: "Start with 12 contour levels and one line color. Raise Contour Levels for finer elevation bands. Keep the seed while adjusting the palette to preserve the terrain.",
    related: "organic",
  },
] as const

export type Editor = typeof tools[number]
export const pages = [{ id: "about", name: "About" }] as const
