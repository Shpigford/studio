import type { Env } from "./index"
import { error } from "./api"
import { maxBytes, snapshotPng } from "./encode"

const noStore = { "Cache-Control": "no-store" }

async function hash(token: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
}

export async function snapshots(request: Request, url: URL, bucket: Env["SNAPSHOTS"]) {
  const { method, headers } = request
  const root = "/v1/snapshots"
  if (url.pathname === root) {
    if (method !== "POST") return error("POST a PNG file.", 405)
    if (headers.get("Content-Type") !== "image/png") return error("Expected image/png.", 415)
    const length = Number(headers.get("Content-Length"))
    if (!length || length > maxBytes) return error("Send a PNG of up to 16 MiB with Content-Length.", 413)
    const body = await snapshotPng(new Uint8Array(await request.arrayBuffer()))
    if (!body) return error("Use an exported PNG up to 4096 × 4096.")
    const id = crypto.randomUUID() + ".png"
    const deleteToken = crypto.randomUUID()
    await bucket.put(id, body, { customMetadata: { deleteHash: await hash(deleteToken) } })
    return Response.json({ pngUrl: url.origin + root + "/" + id, deleteToken }, { status: 201, headers: noStore })
  }
  const id = /^\/v1\/snapshots\/([0-9a-f-]{36}\.png)$/.exec(url.pathname)?.[1]
  if (!id) return error("Unknown snapshot.", 404)
  if (method === "DELETE") {
    const token = /^Bearer ([0-9a-f-]{36})$/.exec(headers.get("Authorization") ?? "")?.[1]
    if (!token) return error("Missing deletion token.", 403)
    const obj = await bucket.head(id)
    if (!obj) return error("Unknown snapshot.", 404)
    if (obj.customMetadata?.deleteHash !== await hash(token)) return error("Invalid deletion token.", 403)
    await bucket.delete(id)
    return new Response(null, { status: 204, headers: noStore })
  }
  if (method !== "GET" && method !== "HEAD") return error("Use GET, HEAD or DELETE.", 405)
  const file = method === "HEAD" ? await bucket.head(id) : await bucket.get(id)
  if (!file) return error("Unknown snapshot.", 404)
  return new Response("body" in file ? file.body : null, { headers: {
    ...noStore, "Content-Type": "image/png", "Content-Length": String(file.size),
    "Content-Security-Policy": "default-src 'none'; sandbox", "X-Content-Type-Options": "nosniff",
    "Access-Control-Allow-Origin": "*",
  } })
}
