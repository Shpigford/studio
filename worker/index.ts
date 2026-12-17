import type { InferEnv } from "cf/config"
import type config from "../cloudflare.config"
import { images, error } from "./api"
import { snapshots } from "./snapshots"

export type Env = InferEnv<typeof config.worker>

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const isMcp = url.pathname === "/mcp"
    const isSnapshot = url.pathname === "/v1/snapshots" || url.pathname.startsWith("/v1/snapshots/")
    const read = request.method === "GET" || request.method === "HEAD"
    if (isMcp || (isSnapshot && !read)) {
      const origin = request.headers.get("Origin")
      if (origin && origin !== url.origin) return error("Invalid origin", 403)
    } else if (!read) {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } })
    }

    if (!isMcp && url.pathname !== "/v1" && !url.pathname.startsWith("/v1/")) {
      const { website } = await import("./site")
      return website(request, url, env.ASSETS)
    }

    const ip = request.headers.get("CF-Connecting-IP")
    const limiter = isSnapshot && request.method === "POST" ? env.UPLOADS : env.RENDERS
    const key = isSnapshot ? (read ? "snapshot:" : "write:") + ip : ip
    if (ip && !(await limiter.limit({ key })).success) {
      return new Response("Rate limit exceeded", {
        status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" },
      })
    }
    if (isSnapshot) return snapshots(request, url, env.SNAPSHOTS)
    if (isMcp) {
      const { mcp } = await import("./mcp")
      return mcp(request, url.origin)
    }
    return images(url, request.method === "HEAD")
  },
}
