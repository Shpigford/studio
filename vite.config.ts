import { cloudflare } from "@cloudflare/vite-plugin"
import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [react(), tailwindcss(), !process.env.VITEST && cloudflare()],
  // Discover the editor chunks and server JSX up front to avoid reloading React on first use.
  environments: {
    client: { optimizeDeps: { entries: ["index.html", "src/tools/*/index.tsx"] } },
    ssr: { optimizeDeps: { include: ["react/jsx-dev-runtime"] } },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
