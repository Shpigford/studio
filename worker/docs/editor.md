# {{title}} API

{{purpose}} Use `{{tool}}` as the style. Keep the seed to reproduce a design. [Open the {{title}} editor]({{origin}}/{{tool}}).{{jump}}

[![{{title}} example with seed 47]({{png}})]({{png}})

## Generate an image

GET this URL for the PNG. Change the extension to `.json` for [links and settings]({{json}}).

```
{{png}}
```

{{tips}}

## Use MCP or the CLI

Pass these arguments to [`random_image`]({{origin}}/docs/agents). Change `preview` to true for an inline preview when available.

```json
{{mcp}}
```

Save the same image with the [Node CLI]({{origin}}/random-design.mjs).

```sh
{{cli}}
```

## {{title}} controls

All fields are optional. These defaults assume [cover size and the solar palette]({{origin}}/docs/requests). Use the field name in the query string or inside `settings` for MCP and the CLI. {{groups}}Encode each object or array once as JSON in a URL.

{{table}}

Use the [JSON Schema]({{origin}}/v1/{{tool}}) to validate control names and types. If a valid combination is too expensive, see [render limits]({{origin}}/docs/errors).
