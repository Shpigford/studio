# Requests and responses

Send a GET request to `{{origin}}`. All generation routes are public and require no authentication.

```
GET /v1/{style}/{seed}.{format}?palette=solar&size=cover
```

| Input | How to choose |
| --- | --- |
| `style` | A preset (`flare`, `cut`, `orbit`, `tile`), the `ideas` sheet or an editor (`blocks`, `dither`, `plotter`, `organic`, `topo`, `gradients`). |
| `seed` | Decimal integer 0–99999 in the path, without leading zeros. Required for HTTP presets and ideas. Named editors default to 42 if omitted. |
| `format` | `png` for lossless images, `webp` for web delivery, `svg` for vectors, `json` for metadata. Gradients and ideas have no SVG. |
| `palette` | Defaults to `solar`. Use a named palette or four six-digit hex colors, darkest first, without a leading #. |
| `size` | `cover` 1200×630 (default), `square` 1080×1080 or `story` 1080×1920. |
| `s` | [Packed editor settings]({{origin}}/docs/links). Only the optional path seed can accompany this field. |

## What you get back

Try [a WebP gradient]({{origin}}/v1/gradients/42.webp?size=story) for a smaller download. WebP can soften fine grain. Choose PNG to preserve every pixel. Both formats include Blocks print effects and work with packed settings.

A single image returns HTTP 200 with `image/png`, `image/webp` or `image/svg+xml`. The `Link` header points to the draft with `rel="edit"`. In a client application request JSON by changing the file extension to `.json`.

```js
const response = await fetch("{{origin}}/v1/cut/42.json?palette=ocean")
if (!response.ok) throw new Error(await response.text())
const { pngUrl, webpUrl, svgUrl, editUrl, width, height } = await response.json()
console.log({ pngUrl, webpUrl, svgUrl, editUrl, width, height })
```

The example returns this preset result. The draft URL is shortened here. Use the complete value from the response.

```json
{
  "recipe": { "seed": 42, "palette": "ocean", "size": "cover", "style": "cut" },
  "tool": "blocks",
  "width": 1200,
  "height": 630,
  "pngUrl": "{{origin}}/v1/cut/42.png?palette=ocean&size=cover",
  "webpUrl": "{{origin}}/v1/cut/42.webp?palette=ocean&size=cover",
  "svgUrl": "{{origin}}/v1/cut/42.svg?palette=ocean&size=cover",
  "editUrl": "{{origin}}/blocks?draft=1&s=…"
}
```

| JSON field | When to use it |
| --- | --- |
| `pngUrl` | Public image to embed or download. |
| `webpUrl` | WebP image. Especially useful for gradients and grainy backgrounds. |
| `svgUrl` | Vector image. Null for Gradients. Omits Blocks print effects. |
| `editUrl` | Editable browser draft. Preserve the complete query string. |
| `tool` | Actual editor name. Flare and orbit use Dither. Cut and tile use Blocks. |
| `width`, `height` | Actual output pixels. Dither rounds up to whole cells. |
| `recipe` | Presets only. Contains style, seed, size and palette. |
| `settings` | Editors only. Resolved state, including internal editor fields. Replay the URL directly or send only supported controls when changing it. |
| `note` | Optional rendering guidance, for example when SVG omits print effects. |

The `ideas` response has a different shape. Use `previewUrl` for the PNG sheet or `webpUrl` for WebP, `order` for its layout and `images[0]` through `images[3]` for the four preset results. Each entry has its own image and edit links.

## Choose colors and dimensions

| Palette | Hex colors, dark to light |
| --- | --- |
{{palettes}}

Pass your own four colors in `palette`. Editor controls override palette and size defaults. Leave `canvasPreset` at `custom` and specify `customWidth` and `customHeight` for an exact size. Each side must be 256–3840 pixels, with at most 4,194,304 output pixels in total. For 1080×1080 use `size=square`. The editor’s `canvasPreset=square` is 2048×2048.

```
{{origin}}/v1/blocks/47.png?palette=101027,3333dd,ff7540,ffdfb0&customWidth=1600&customHeight=900&patternType=diagonal
```

## Encode editor controls

Pass each control once by its exact name. HTTP uses separate query parameters. MCP and CLI use a `settings` object. Send numbers and booleans as literals. Encode a hex field like `bgColor=#101027` as `bgColor=%23101027`. The shared `palette` parameter omits the #.

Serialize each group or array with `JSON.stringify` before adding it to `URLSearchParams`. Groups merge with defaults. Arrays replace the whole list. Here is a gradient with three custom stops.

```js
const url = new URL("{{origin}}/v1/gradients/42.json")
url.searchParams.set("colorStops", JSON.stringify([
  { color: "#101027", position: 0 },
  { color: "#ff7540", position: 70 },
  { color: "#ffdfb0", position: 100 }
]))
const response = await fetch(url)
if (!response.ok) throw new Error(await response.text())
console.log((await response.json()).pngUrl)
```

For a partial group, `waves={"count":12}` becomes `waves=%7B%22count%22%3A12%7D`. Use [Plotter]({{origin}}/docs/plotter) or [Organic]({{origin}}/docs/organic) with the waves pattern selected. The [catalog]({{origin}}/v1) and [individual schemas]({{origin}}/v1/plotter) are also available as JSON.
