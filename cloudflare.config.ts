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
      runWorkerFirst: ["/", "/v1", "/v1/*", "/mcp", "/docs", "/docs.md", "/docs/*", "/llms.txt", "/llms-full.txt"],
    },
    cache: { enabled: true },
    observability: {
      enabled: true,
      redactQueryString: true,
      traces: { enabled: true, headSamplingRate: 0.01 },
    },
    env: {
      ASSETS: bindings.assets(),
      SNAPSHOTS: bindings.r2({ name: "random-design-snapshots" }),
      UPLOADS: bindings.rateLimit({ namespace: "1002", simple: { limit: 10, period: 60 } }),
      RENDERS: bindings.rateLimit({ namespace: "1001", simple: { limit: 60, period: 60 } }),
    },
  },
})
