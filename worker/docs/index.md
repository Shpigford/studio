# random.design

> random.design makes reproducible generative art in nine browser editors. Six also generate images by URL, MCP or CLI. No account or API key required. Base URL is {{origin}}.

Choose a design by pattern, colors and seed. Add text or logos in your own layout. For instructions in plain English, translate the request into a preset or editor settings first. The HTTP API accepts structured parameters.

For a single cover, GET {{origin}}/v1/cut/42.json?palette=ocean&size=cover and return pngUrl plus editUrl. For image bytes use .png directly. If the user wants options, GET {{origin}}/v1/ideas/42.json and show previewUrl. Pick one of images[] in reading order. Keep the seed to recolor or change it for a variation.

Use GET /v1/{style}/{seed}.{png|svg|json}. Presets flare, cut, orbit and tile take only palette and size. Editors also take named query parameters. Seed is 0–99999. Choose solar, ink, ocean, acid or four comma-separated RRGGBB values for palette. Choose cover, square or story for size. Serialize nested objects and arrays as URL-encoded JSON. Never put secrets in image URLs.

For a custom image over MCP, call `random_image` with `{"style":"blocks","seed":47,"palette":"acid","settings":{"patternType":"grid","grain":20},"preview":false}`. Use `structuredContent.pngUrl` for the image and `structuredContent.editUrl` for the editable draft. Choose PNG for print texture and Gradients. Only upload a static snapshot with permission.

## Guides

- [Complete API guide in one request]({{origin}}/llms-full.txt) — All examples, parameters, defaults, constraints and recovery steps.
- [First image]({{origin}}/docs.md) — Pick a style and return the right links.
- [Image recipes]({{origin}}/docs/recipes.md) — Social preview, editable square poster, vector contours, phone background and halftone.
- [Requests and responses]({{origin}}/docs/requests.md) — Color, dimensions, encoding and output fields.
- [MCP and CLI]({{origin}}/docs/agents.md) — Connect to {{origin}}/mcp and call random_image. Put controls in settings. Use preview=false for links only. Omit style for four ideas.
- [Editing and hosting]({{origin}}/docs/links.md) — Reuse packed settings or host a static PNG. Ask before uploading and keep deleteToken private.
- [Errors and limits]({{origin}}/docs/errors.md) — Correct a 400 before retrying. On 429 wait for Retry-After.

## API editors

{{editors}}

## Browser tools

- [All editors]({{origin}}/) — Use an interactive canvas for any of the nine tools.
- [ASCII]({{origin}}/ascii), [Lines]({{origin}}/lines) and [Marble]({{origin}}/marble) are browser-only. For a photo use [Dither]({{origin}}/dither) or ASCII in the browser.
- For an exact browser export, ask before using Share → Host PNG. Anyone with the resulting link can see the image.

## Optional

- [Playground]({{origin}}/developers) — Try a recipe visually.
- [Machine-readable catalog]({{origin}}/v1) — GET /v1/{editor} for JSON Schema.
