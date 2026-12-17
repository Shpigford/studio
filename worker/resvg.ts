import { initWasm, Resvg } from "@resvg/resvg-wasm"
import wasm from "@resvg/resvg-wasm/index_bg.wasm"

// Keep the one-time WASM initialization separate from hot-reloading render code.
const ready = initWasm(wasm)

export async function rendererFor(svg: string) {
  await ready
  return new Resvg(svg)
}
