export const toolNames = ["blocks", "dither", "plotter", "organic", "topo", "gradients"] as const
export type ImageTool = typeof toolNames[number]

export function isImageTool(name: string): name is ImageTool {
  return toolNames.some(tool => tool === name)
}

export function packedPath(tool: ImageTool, format: "png" | "webp" | "svg" | "json", packed: string) {
  return `/v1/${tool}.${format}?s=${packed}`
}
