import type { ToolDefinition } from "@/types/tools"

export const tools: ToolDefinition[] = [
  {
    id: "ascii",
    name: "ASCII",
    icon: "ascii",
    load: () => import("@/tools/ascii"),
  },
  {
    id: "blocks",
    name: "Blocks",
    icon: "blocks",
    load: () => import("@/tools/blocks"),
  },
  {
    id: "dither",
    name: "Dither",
    icon: "dither",
    load: () => import("@/tools/dither"),
  },
  {
    id: "gradients",
    name: "Gradients",
    icon: "gradients",
    load: () => import("@/tools/gradients"),
  },
  {
    id: "marble",
    name: "Marble",
    icon: "marble",
    load: () => import("@/tools/marble"),
  },
  {
    id: "lines",
    name: "Lines",
    icon: "lines",
    load: () => import("@/tools/lines"),
  },
  {
    id: "organic",
    name: "Organic",
    icon: "organic",
    load: () => import("@/tools/organic"),
  },
  {
    id: "plotter",
    name: "Plotter",
    icon: "plotter",
    load: () => import("@/tools/plotter"),
  },
  {
    id: "topo",
    name: "Topo",
    icon: "topo",
    load: () => import("@/tools/topo"),
  },
]

export const pages: ToolDefinition[] = [
  {
    id: "about",
    name: "About",
    icon: "about",
    load: () => import("@/tools/about"),
  },
]
