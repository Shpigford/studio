import { bindings, defineConfig } from "cf/config"
import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" }

export default defineConfig({
  worker: {
    name: "random-design",
    domains: ["random.design"],
    workersDev: false,
    previewUrls: false,
    entrypoint,
    compatibilityDate: "2026-12-16",
    assets: {
      runWorkerFirst: ["/", "/v1", "/v1/*", "/mcp", "/events/export", "/docs", "/docs.md", "/docs/*", "/llms.txt", "/llms-full.txt"],
    },
    cache: { enabled: true },
    observability: {
      enabled: true,
      redactQueryString: true,
      traces: { enabled: true, headSamplingRate: 0.01 },
    },
    env: {
      ASSETS: bindings.assets(),
      RENDERS: bindings.rateLimit({ namespace: "1001", simple: { limit: 60, period: 60 } }),
    },
  },
})
