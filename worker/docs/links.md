# Editing and hosting

Use a recipe URL for generated artwork. It contains the instructions to draw the image. Use a hosted PNG only when you need to preserve exact pixels or share artwork the API cannot generate.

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

## Host an exact PNG

All nine editors support **Share → Host PNG**. Use this for ASCII, Lines, Marble, Dither with photos, browser-only textures or a precise animation frame. Only the exported pixels are uploaded. **Ask the user before uploading.** Anyone with the URL can view the PNG until it is deleted. Never include the private deletion token in a shared URL, chat reply or log.

1. POST the raw PNG bytes to `{{origin}}/v1/snapshots` with `Content-Type: image/png` and `Content-Length`. Use a fixed-length body up to 16 MiB. The image must be a noninterlaced 8-bit RGB or RGBA PNG up to 4096×4096. The service removes metadata.
2. HTTP 201 returns `pngUrl` and `deleteToken`. Store the token privately. Only share `pngUrl`. GET retrieves the file. HEAD checks availability.
3. To revoke, send DELETE to the returned `pngUrl` with the header `Authorization: Bearer <deleteToken>`. Success returns HTTP 204. A subsequent GET returns 404.

In the browser, use **Share → Hosted PNGs** on the same origin to remove an upload. Clearing site data loses your deletion keys. Hosted images use `no-store` and have no automatic expiry.
