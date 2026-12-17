# Errors and limits

Check the HTTP status before interpreting a response as image bytes or JSON. Most validation errors return a JSON object with `error` and `help`. Rate limits return plain text.

## Fix a rejected image

For example, `/v1/dither/47.png?pattern=crosses&cellSize=2` exceeds the cell budget. The server returns HTTP 400.

```json
{"error":"Too many cells. Increase cell size.","help":"/docs/errors"}
```

Retry with a larger cell size and the same seed.

```
{{origin}}/v1/dither/47.png?pattern=crosses&cellSize=15
```

| HTTP status | What to do |
| --- | --- |
| 400 | Read `error`. Remove unsupported controls or reduce complexity. Check spelling and case. Gradients and ideas accept PNG, WebP and JSON. |
| 403 | Use the same origin for browser requests to MCP. |
| 404 | Check the route, extension and seed. Presets need an integer seed in the path. |
| 405 | Use GET or HEAD for images. |
| 429 | Wait for `Retry-After` in seconds (currently 60). Avoid parallel retries. |
| 5xx | Retry a GET after a short delay. |

## Stay within the limits

- Image API and MCP share 60 requests per minute per client IP when available.
- An editor query can use up to 8,192 characters including the question mark. Put the seed in the path. Send each query parameter once. Omit `settings` as a wrapper over HTTP.
- Keep the final dimensions within 4,194,304 pixels. Check [Dither]({{origin}}/docs/dither) for cell rounding, [Plotter]({{origin}}/docs/plotter) for stroke limits, [Organic]({{origin}}/docs/organic) for point counts and [Topo]({{origin}}/docs/topo) for contour limits. A valid field can still exceed a limit in combination with other fields.
- Reuse the same generated URL when possible. Image responses allow one day in the browser cache and seven days in shared caches. For links alone, request JSON or use `preview: false` with MCP.
