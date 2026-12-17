import { createHash } from "node:crypto"
import { describe, expect, it } from "vitest"
import { settingsFromBase64Url } from "@/lib/url-settings"
import { defaults, design, links, sizes, styleNames, type Recipe } from "./recipes"
import { renderSvg } from "./render"

// Public v1 URLs must stay reproducible as the browser editors evolve.
const digests = {
  flare: "fd01c2c01f720fcaec725d4883648a474b24c8664bb02aa5348cd39bbff9d8af",
  cut: "af71073049b63e9ccd9cc6d5149644a70171bed862b02d4fde4bbda140b2f54b",
  orbit: "35f0cd227cffcea7c0bfd1267652a4670d19c360af5e70c887b948e69ea89952",
  tile: "e7c55da9cd9383eff59f6570c782a8f3283b5375c3c09255fb9b888674c31329",
}

describe.each(styleNames)("%s", style => {
  it("keeps v1 output stable and varies with the seed", () => {
    const svg = renderSvg({ ...defaults, style })
    expect(createHash("sha256").update(svg).digest("hex")).toBe(digests[style])
    expect(renderSvg({ ...defaults, style, seed: 0 })).not.toBe(svg)
  })

  it.each(Object.keys(sizes) as Recipe["size"][])("opens the same %s design in a draft", size => {
    const recipe = { style, size, seed: 99999, palette: "101027,3333dd,ff7540,ffdfb0" }
    const [width, height] = sizes[size]
    const svg = renderSvg(recipe)
    expect(svg).toContain(`width="${width}" height="${height}"`)
    expect(svg).toContain("#ffdfb0")
    expect(svg).not.toMatch(/NaN|undefined|Infinity/)
    const url = new URL(links("https://example.org", recipe).editUrl)
    expect(url.pathname).toBe(["cut", "tile"].includes(style) ? "/blocks" : "/dither")
    expect(url.searchParams.get("draft")).toBe("1")
    expect(settingsFromBase64Url(url.searchParams.get("s")!)).toEqual(design(recipe).settings)
  })
})
