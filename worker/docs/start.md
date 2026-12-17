# Your first image

The random.design API generates artwork from a style, seed and palette. Use an image URL directly in a page, or ask for JSON to get links you can hand to a user. No account or API key required.

```
{{origin}}/v1/cut/42.png?palette=ocean&size=cover
```

[![Diagonal strips in the ocean palette]({{origin}}/v1/cut/42.png?palette=ocean&size=cover)]({{origin}}/v1/cut/42.png?palette=ocean&size=cover)

## Get links for an agent

Replace `.png` with `.json`. This request makes a 1200×630 cover using the `cut` preset and seed `42`.

```sh
curl -fsS '{{origin}}/v1/cut/42.json?palette=ocean&size=cover'
```

1. Use `pngUrl` for the image. Give the user `editUrl` to adjust it in the browser. Keep both links intact.
2. Keep the seed and change `palette` to recolor the layout. Try [ink]({{origin}}/v1/cut/42.png?palette=ink) or [solar]({{origin}}/v1/cut/42.png?palette=solar).
3. Change the seed to [43]({{origin}}/v1/cut/43.png?palette=ocean) for a different composition. Save the URL of the version the user chooses.

## Choose a starting point

Try [image recipes]({{origin}}/docs/recipes) for social covers, editable posters, contour maps, gradients and halftones.

If the brief is open, [compare four presets]({{origin}}/v1/ideas/42.png) in one image. Request [the four results]({{origin}}/v1/ideas/42.json) and show `previewUrl`. Read `images` in this order.

| Position | Preset | Result |
| --- | --- | --- |
{{presets}}

Presets take only `palette` and `size` after the seed. For more control choose one of the six editors. Each guide has an example request, MCP arguments, a CLI command and the full list of controls.

{{editors}}

Read the [request reference]({{origin}}/docs/requests) for custom colors and sizes or [connect an agent]({{origin}}/docs/agents). The [full Markdown guide]({{origin}}/llms-full.txt) includes every page. Keep sensitive data out of public URLs. Generating an image requires no upload.
