import { expect, it } from "vitest"
import { encode, snapshotPng } from "./encode"

it("only stores bounded, complete PNGs with valid checksums and scanlines", async () => {
  const png = await encode(new Uint8ClampedArray(800), 10, 20)
  const image = await snapshotPng(png)
  expect(new Uint8Array(await image!.arrayBuffer())).toEqual(png)
  expect(await snapshotPng(png.slice(0, 33))).toBeUndefined()
  expect(await snapshotPng(new Uint8Array([...png, 0]))).toBeUndefined()
  const corrupt = png.slice()
  corrupt[43] ^= 1
  expect(await snapshotPng(corrupt)).toBeUndefined()
  expect(await snapshotPng(await encode(new Uint8ClampedArray(4097 * 4), 4097, 1))).toBeUndefined()
  expect(await snapshotPng(new TextEncoder().encode("<svg></svg>"))).toBeUndefined()
})
