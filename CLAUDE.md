# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Random Design combines nine browser editors at `/` and a developer playground at `/developers`. The API, MCP server and CLI share seeded image recipes with the editors. See `README.md` for current routes and commands. `docs/PLAN.md` covers the original browser tools.

## Stack

- **Vite + React 19 + TypeScript** (strict mode)
- **Tailwind CSS v4 + shadcn/ui** for UI controls
- **react-router-dom v7** for path-based routing (`/blocks`, `/topo`, etc.)
- **p5.js** (instance mode) for 7 tools, **Canvas 2D** for dither
- **mp4-muxer** for video export, **react-colorful** for color pickers
- **Cloudflare Workers** for HTTP and MCP, **resvg** for PNGs
- **vitest** for utility and render tests

## Commands

```bash
npm run dev        # Vite dev server
npm run build      # Production build
npm run preview    # Preview production build
npm run lint       # Type check
npm run test:api   # Integration tests against the running preview
npx tsc -b         # Type check (uses project references; `tsc --noEmit` checks nothing)
npx vitest run     # Run all tests
npx vitest run src/lib/color.test.ts  # Single test file
```

## Architecture

### Layout: Header, canvas, sidebar
- **ToolSwitcher** (52px header) — the Mark and wordmark link home, the nine editors are a tab row, and Saved, API and About sit on the right. It stores the last-used tool in localStorage. On phones the tabs become a menu under the tool name.
- **Canvas Area** (flex: 1 left) — mounts p5/Canvas2D per tool
- **Sidebar** (280px right) — scrollable controls with pinned footer for action buttons, varies per tool. On phones it is a drawer under the canvas.

### Routing & Loading
- Each tool is a lazy-loaded route (`/topo`, `/blocks`, etc.)
- `/` lists all browser tools. `/developers` provides API, MCP and CLI examples. `/docs` serves the API guides from `worker/docs/` as HTML or Markdown. Use ordinary links to these server-rendered routes. `/llms.txt` indexes the guides and `/llms-full.txt` combines them.
- Tool registry in `src/tools/registry.ts` maps tool IDs to lazy components

### Tool Structure
Each tool lives in `src/tools/<name>/` with:
- `index.tsx` — React component (sidebar controls + canvas mount)
- `sketch.ts` (or `engine.ts`) — rendering logic
- `types.ts` — settings type (must use `type`, not `interface` — interfaces don't satisfy `useSettings`'s `Record<string, unknown>` constraint)

### Core Hooks
- **`useSettings(key, defaults)`** — localStorage persistence with 200ms debounced writes, merges with defaults on load
- **`useP5(containerRef, sketchFn, settings, options)`** — p5.js instance lifecycle, settingsRef stays in sync, calls `redraw()` unless `animated: true`

### Shared Utilities (`src/lib/`)
- `color.ts` — hex/rgb conversion, lerp, gradient sampling
- `math.ts` — seeded random, mapRange, constrain
- `texture.ts` — grain and canvas texture overlays
- `export.ts` — PNG/SVG/MP4 export helpers

### Shared Controls (`src/components/controls/`)
Reusable control components: `slider-control`, `select-control`, `color-control`, `switch-control`, `section` (collapsible), `gradient-editor`, `palette-editor`, `button-row`.

**Sidebar footer pattern:** Action buttons (Randomize/Reset/Download) must always be visible. Pass them as `<Sidebar footer={<ButtonRow>...</ButtonRow>}>`. Settings scroll above; buttons stay pinned at the bottom.

## Design Rules

Dark theme. `bg-canvas: #000`, `bg-sidebar: #0a0a0a`, `text-primary: #ededed`. The editor shares its look with the home and API pages: Archivo for text, Geist Mono for numbers, and no color in the interface. All color comes from the artwork and the Mark.

- No shadows, no gradients on UI, no cards — hierarchy through font size and color only
- All borders: `1px solid`, `border-radius: 6px`
- All transitions: `150ms`
- Slider: 2px track `#333`, 14px white circular thumb
- Scrollbar: 4px wide, `#333` thumb, transparent track
- Numeric values: `tabular-nums`, mono font

## p5.js Instance Mode

All p5 tools use instance mode. Every p5 global must be prefixed with `p.` (e.g., `p.background()`, `p.createCanvas()`, `p.PI`). Do NOT use global mode. DOM helpers (`createDiv`, `createSlider`, etc.) are replaced by React — never use them.

**Ambiguous names:** Use `p.random()` for p5 random, `Math.random()` for JS random. Use `p.map()` for p5 mapping, `Array.prototype.map()` for array mapping. Prefer `Math.*` for non-p5 math.

**p5.js v2 gotchas:**
- `curveVertex()` was renamed to `splineVertex()`
- Type defs are incomplete — cast `p.drawingContext` to `CanvasRenderingContext2D`, access `p.canvas` via `(p as any).canvas`
- Constructor is async (uses `requestAnimationFrame`) — `useP5` handles StrictMode cleanup via `hitCriticalError`
- When using canvas 2D API directly (e.g. `getImageData`), multiply dimensions by `p.pixelDensity()`
- Cache expensive computations (elevation fields, contour extraction) and only recompute when the inputs that affect them change — visual-only settings should skip recomputation
- **Performance in hot rendering loops:** For tools that draw many line segments (organic, lines, gradients), use direct canvas 2D API (`ctx.strokeStyle`, `ctx.lineWidth`, `ctx.beginPath/moveTo/lineTo/stroke`) instead of `p.stroke()`, `p.strokeWeight()`, `p.line()`. p5 methods have significant per-call overhead. Pre-parse color stops (hex→RGB) once per frame, not per segment. Use `rgb(r,g,b)` strings instead of `p5.Color` objects to avoid allocation in tight loops.

## Testing

- TypeScript strict mode is the primary safety net
- vitest for `src/lib/` utilities only (~20-30 tests)
- No UI or E2E tests — visual tools are verified by inspection
- Per-tool verification checklist is in `docs/PLAN.md`

## Source Tools

Original implementations live in `~/Development/art/` (7 tools) and `~/Development/dither/` (1 tool). Reference these when porting. The 8 tools are: topo, blocks, organic, dither, gradients, plotter, ascii, lines.
