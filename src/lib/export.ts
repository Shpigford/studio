import type { Editor } from "@/tools/registry"
import type { SvgJob } from "./svg-job"
import { Muxer, ArrayBufferTarget } from "mp4-muxer";

/** Generate a filename like `topo-2026-03-15-a3f9b2.png`. */
function generateFilename(toolId: string, extension: string): string {
  const date = new Date().toISOString().slice(0, 10);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${toolId}-${date}-${rand}.${extension}`;
}

export function downloadExport(blob: Blob, editor: Editor["id"], format: "png" | "svg" | "mp4") {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = generateFilename(editor, format)
  a.click()
  URL.revokeObjectURL(url)

  // Never send the draft URL or block downloads on telemetry.
  void fetch("/events/export", {
    method: "POST", keepalive: true, credentials: "omit", referrerPolicy: "origin",
    headers: { "X-Editor": editor, "X-Format": format },
  }).catch(() => {})
}

export function exportPNG(canvas: HTMLCanvasElement, editor: Editor["id"]) {
  canvas.toBlob(blob => {
    if (blob) downloadExport(blob, editor, "png")
  }, "image/png")
}

// One worker per download. Termination also releases large temporary SVG strings.
async function svgBlob(job: SvgJob): Promise<Blob | null> {
  let worker: Worker | undefined
  try {
    const thread = new Worker(new URL("./svg.worker.ts", import.meta.url), { type: "module" })
    worker = thread
    return await new Promise<Blob | null>((resolve, reject) => {
      thread.onmessage = event => resolve(event.data)
      thread.onerror = thread.onmessageerror = reject
      thread.postMessage(job)
    })
  } catch {
    const { renderSvg } = await import("./svg-job")
    const svg = renderSvg(job)
    return svg ? new Blob([svg], { type: "image/svg+xml" }) : null
  } finally {
    worker?.terminate()
  }
}

export async function exportSVG(job: SvgJob) {
  const blob = await svgBlob(job)
  if (blob) downloadExport(blob, job.tool, "svg")
}

interface RecorderOptions {
  width: number;
  height: number;
  fps?: number;
  bitrate?: number;
  /** Source canvas dimensions — when larger than width/height, frames are downscaled. */
  sourceWidth?: number;
  sourceHeight?: number;
}

export interface Recorder {
  start: () => void;
  addFrame: (canvas: HTMLCanvasElement | OffscreenCanvas) => void;
  stop: () => Promise<Blob>;
}

/**
 * Create an MP4 recorder using VideoEncoder + mp4-muxer.
 * Returns null if VideoEncoder is not supported.
 *
 * Includes frame-rate throttling (only encodes at target fps) and
 * backpressure (drops frames when encoder queue backs up).
 */
export function createRecorder(
  options: RecorderOptions,
): Recorder | null {
  if (typeof VideoEncoder === "undefined") return null;

  const fps = options.fps ?? 30;
  const bitrate = options.bitrate ?? 5_000_000;
  // H.264 requires even dimensions
  const w = options.width & ~1;
  const h = options.height & ~1;

  let muxer: Muxer<ArrayBufferTarget>;
  let encoder: VideoEncoder;
  let firstFrameTime: number | undefined;
  let lastSlot = -1;
  const frameInterval = 1000 / fps;

  // Downscaling support
  const needsScale =
    options.sourceWidth != null &&
    options.sourceHeight != null &&
    (options.sourceWidth !== w || options.sourceHeight !== h);
  let scaleCanvas: OffscreenCanvas | null = null;
  let scaleCtx: OffscreenCanvasRenderingContext2D | null = null;

  return {
    start() {
      muxer = new Muxer({
        target: new ArrayBufferTarget(),
        video: {
          codec: "avc",
          width: w,
          height: h,
        },
        fastStart: "in-memory",
      });

      encoder = new VideoEncoder({
        output: (chunk, meta) => {
          muxer.addVideoChunk(chunk, meta ?? undefined);
        },
        error: (e) => console.error("VideoEncoder error:", e),
      });

      encoder.configure({
        codec: "avc1.640028",
        width: w,
        height: h,
        bitrate,
        framerate: fps,
      });

      firstFrameTime = undefined;
      lastSlot = -1;

      if (needsScale) {
        scaleCanvas = new OffscreenCanvas(w, h);
        scaleCtx = scaleCanvas.getContext("2d");
      }
    },

    addFrame(canvas: HTMLCanvasElement | OffscreenCanvas) {
      // Use a fixed timeline. Timing each interval from the previous callback
      // accumulates jitter and regularly drops every third tick on 60 Hz displays.
      if (encoder.encodeQueueSize > 5) return;
      const now = performance.now();
      firstFrameTime ??= now;
      const slot = Math.floor((now - firstFrameTime + 1) / frameInterval);
      if (slot <= lastSlot) return;
      lastSlot = slot;

      let source: HTMLCanvasElement | OffscreenCanvas = canvas;
      if (scaleCtx && scaleCanvas) {
        scaleCtx.drawImage(canvas, 0, 0, w, h);
        source = scaleCanvas;
      }

      const frame = new VideoFrame(source, {
        timestamp: Math.round(slot * frameInterval * 1000),
        duration: Math.round(1_000_000 / fps),
      });
      encoder.encode(frame);
      frame.close();
    },

    async stop(): Promise<Blob> {
      let flushError: unknown;
      try {
        await encoder.flush();
      } catch (e) {
        flushError = e;
      } finally {
        encoder.close();
      }
      muxer.finalize();
      const buf = muxer.target.buffer;
      scaleCanvas = null;
      scaleCtx = null;
      if (flushError) throw flushError;
      return new Blob([buf], { type: "video/mp4" });
    },
  };
}
