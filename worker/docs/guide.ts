import { isImageTool, toolNames } from "@/images/tools"
import { palettes, styleNames, styles } from "@/images/recipes"
import { editors, example, parameterTable } from "./editors"
import index from "./index.md?raw"
import start from "./start.md?raw"
import recipes from "./recipes.md?raw"
import requests from "./requests.md?raw"
import agents from "./agents.md?raw"
import links from "./links.md?raw"
import errors from "./errors.md?raw"
import editor from "./editor.md?raw"

const guides = {
  start: { title: "Quickstart", body: start },
  recipes: { title: "Image recipes", body: recipes },
  requests: { title: "Requests and responses", body: requests },
  agents: { title: "MCP and CLI", body: agents },
  links: { title: "Editing and hosting", body: links },
  errors: { title: "Errors and limits", body: errors },
}
export type Topic = keyof typeof guides | typeof toolNames[number]
export const guideNames = Object.keys(guides) as (keyof typeof guides)[]
export const topics: Topic[] = [...guideNames, ...toolNames]
export const title = (topic: Topic) => isImageTool(topic) ? editors[topic].title : guides[topic].title
export const path = (topic: Topic) => topic === "start" ? "/docs" : "/docs/" + topic

function fill(template: string, values: Record<string, string>) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, name) => values[name])
}

export function guide(topic: Topic | "index", origin: string, markdown = true) {
  const list = toolNames.map(tool =>
    `- [${editors[tool].title}](${origin}/docs/${tool}) — ${editors[tool].purpose}`).join("\n")
  let body: string
  if (isImageTool(topic)) {
    const { purpose, tips, title } = editors[topic]
    const groups = topic === "organic" || topic === "plotter"
      ? 'Dotted names indicate nested objects. For `waves.count` pass `{"waves":{"count":12}}`. '
      : ""
    body = fill(editor, {
      origin, title, purpose, groups, tool: topic, ...example(topic, origin),
      jump: markdown ? "" : " [See all controls](#controls)",
      tips: tips.map(tip => "- " + tip).join("\n"), table: parameterTable(topic),
    })
  } else {
    const positions = ["Top left", "Top right", "Bottom left", "Bottom right"]
    body = fill(topic === "index" ? index : guides[topic].body, {
      origin, editors: list, ...example("plotter", origin),
      presets: styleNames.map((name, i) => `| ${positions[i]} | [${name}](${origin}/v1/${name}/42.png) | ${styles[name]} |`).join("\n"),
      palettes: Object.entries(palettes).map(([name, colors]) =>
        "| `" + name + "` | `" + colors.map(c => c.slice(1)).join(",") + "` |").join("\n"),
    })
  }
  // Agent-facing pages link to Markdown and avoid automatic image fetches.
  return markdown ? body.replace(/(\/docs\/\w+)\)/g, "$1.md)").replace(/\[!\[([^\]]+)\]\([^)]+\)\]/g, "[$1]") : body
}
