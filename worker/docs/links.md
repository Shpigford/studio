# Editing and sharing

Use a recipe URL for generated artwork. It contains the instructions to draw the image.

## Reopen or vary a design

Open `editUrl` from a single result. It loads a draft without replacing saved settings until the first edit. Choose **Share → Copy image URL** to get a PNG link with a packed `s` value. Pause Gradients first.

Keep `s` intact. A URL without a seed replays the settings. Insert a seed before the extension to make a variation. This example turns a saved Blocks design into a second version.

```js
const response = await fetch("{{origin}}/v1/blocks/47.json?patternType=grid")
if (!response.ok) throw new Error(await response.text())
const { pngUrl } = await response.json()
const variation = new URL(pngUrl)
variation.pathname = "/v1/blocks/48.png"
console.log(pngUrl, variation.href)
```

In MCP pass the editor as `style` and the packed string as `s`. In the CLI use `--s`. Leave out size, palette and all editor controls. To adjust individual fields, start from a named request. The packed value is public, reversible and limited to 4,096 characters.

## Save an exact PNG

Download a PNG from any editor to preserve the exact pixels. Use this for ASCII, Lines, Marble, Dither with photos, browser-only textures or a precise animation frame. To embed that file on a website, host it with your own assets.
