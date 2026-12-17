# MCP and CLI

Use MCP when an agent can call tools. Use the CLI when it can run shell commands or save files. Both produce the same links as the [HTTP API]({{origin}}/docs/requests).

## Connect an MCP client

Add this URL as a Streamable HTTP server with no authentication. A remote client needs a reachable origin. A loopback address works only from the same machine. See the [playground]({{origin}}/developers) for app setup.

```
{{origin}}/mcp
```

Call `random_image` with the following arguments to draw twelve stippled waves.

```json
{{mcp}}
```

- For a comparison, omit `style` and `settings`. An empty object `{}` works. The tool returns the same sheet and four choices as `ideas` over HTTP.
- For one image, use a preset or editor as `style`. Keep `seed`, `palette` and `size` at the top level. The defaults are 42, solar and cover.
- Only editors accept `settings`. Use native numbers, booleans, arrays and nested objects. To replay a link, pass `style` and `s` with an optional seed instead of settings, palette and size.
- Read `structuredContent` for the HTTP JSON fields. The same result appears in text. Check `isError` first and read the error text if true.
- Set `preview: false` for links only. By default the tool includes a PNG if it fits in 1 MiB. Use `pngUrl` or `previewUrl` even when there is no inline image. Keep the entire MCP request under 16 KiB.

## Save a file from the CLI

Download [random-design.mjs]({{origin}}/random-design.mjs). Run it with Node 22 or newer from the same directory.

```sh
{{cli}}
```

Omit `--out` to print JSON. Use `--out drawing.svg` for a vector or `--out drawing.png` for a lossless image. Use `--out drawing.webp` for a WebP file. Existing files are never overwritten. Use `--origin` for a local or alternate server. It defaults to https://random.design.

```sh
node random-design.mjs ideas --seed 42 --origin {{origin}}
node random-design.mjs cut --palette ocean --seed 42 --origin {{origin}} --out cover.svg
node random-design.mjs list plotter --origin {{origin}}
```

For the equivalent HTTP request, GET the following URL. It returns the links and the resolved Plotter settings.

```
{{json}}
```
