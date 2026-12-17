# Image recipes for apps and agents

Start with a working URL. Use PNG for lossless images, WebP for gradient previews, SVG for editable vector paths or JSON to get links you can give someone. These requests require no account or API key. The artwork contains no text, so add your headline in your app.

## Make a social preview

This 1200 × 630 cover uses the cut paper preset. Put the URL in an Open Graph image tag or download the PNG. Keep seed 42 and replace `ocean` with `ink` for a monochrome version.

```
{{origin}}/v1/cut/42.png?palette=ocean&size=cover
```

[![Blue and teal cut paper strips]({{origin}}/v1/cut/42.png?palette=ocean&size=cover)]({{origin}}/v1/cut/42.png?palette=ocean&size=cover)

## Give a designer a square poster to edit

Ask for JSON when the recipient needs both a preview and an editable draft. This [Blocks]({{origin}}/docs/blocks) request makes a six-division grid with grain. Return `pngUrl` for the textured artwork and `editUrl` for the editor. Preserve every query parameter in both URLs.

```sh
curl -fsS '{{origin}}/v1/blocks/19.json?palette=acid&size=square&patternType=grid&gridDivisions=6&grain=18'
```

For the same result over MCP, call [random_image]({{origin}}/docs/agents) with these arguments. Read the two links from `structuredContent`.

```json
{
  "style": "blocks",
  "seed": 19,
  "size": "square",
  "palette": "acid",
  "settings": { "patternType": "grid", "gridDivisions": 6, "grain": 18 },
  "preview": false
}
```

## Draw a contour pattern for print

Use [Topo]({{origin}}/docs/topo) to make an SVG that can scale in a layout. Change `contourLevels` for more or fewer lines. The contours describe imaginary terrain.

```
{{origin}}/v1/topo/81.svg?palette=ink&contourLevels=14&colorMode=single&strokeWeight=2
```

## Create a phone background

Use [Gradients]({{origin}}/docs/gradients) with a 1080 × 1920 story canvas. Low highlights and gentle distortion leave room for icons. Download the PNG for a still or [open Gradients]({{origin}}/gradients) to record motion.

```
{{origin}}/v1/gradients/16.png?palette=ocean&size=story&highlightStrength=20&curveDistortion=24
```

## Make a halftone without uploading a photo

Use [Dither]({{origin}}/docs/dither) with circles that shrink as the gradient brightens. A cell size of 15 divides both cover dimensions evenly. For a photo, [use the browser editor]({{origin}}/dither) and export the image locally.

```
{{origin}}/v1/dither/52.png?palette=ink&gradientType=linear&ditherStyle=scaled&shapeType=circle&cellSize=15
```

[![Halftone circles in a monochrome gradient]({{origin}}/v1/dither/52.png?palette=ink&gradientType=linear&ditherStyle=scaled&shapeType=circle&cellSize=15)]({{origin}}/v1/dither/52.png?palette=ink&gradientType=linear&ditherStyle=scaled&shapeType=circle&cellSize=15)

For variations change just the seed. For a different aspect ratio change `size`. See [requests and responses]({{origin}}/docs/requests) for custom colors and [errors and limits]({{origin}}/docs/errors) for requests that exceed the render budget.
