import { afterEach, expect, it, vi } from "vitest"
import { createRecorder } from "./export"

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function recording() {
  const timestamps: number[] = []
  const now = vi.spyOn(performance, "now")
  let queued = 0
  vi.stubGlobal("VideoEncoder", class {
    configure() {}
    get encodeQueueSize() { return queued }
    encode(frame: VideoFrame) { timestamps.push(frame.timestamp) }
  })
  vi.stubGlobal("VideoFrame", class {
    timestamp: number
    constructor(_: unknown, init: VideoFrameInit) { this.timestamp = init.timestamp! }
    close() {}
  })
  const recorder = createRecorder({ width: 1080, height: 1080, fps: 30 })!
  recorder.start()
  return {
    timestamps,
    draw(time: number, queue = 0) {
      queued = queue
      now.mockReturnValue(1000 + time)
      recorder.addFrame({} as HTMLCanvasElement)
    },
  }
}

it("keeps 90 frames across three seconds of jittery 60 Hz playback", () => {
  const { timestamps, draw } = recording()
  for (let i = 0; i < 180; i++) draw(i * 1000 / 60 + (i % 4 === 2 ? -0.2 : 0))
  expect(timestamps).toEqual(Array.from({ length: 90 }, (_, i) => Math.round(i * 1e6 / 30)))
})

it("preserves elapsed time through encoder backpressure and skips duplicate frames", () => {
  const { timestamps, draw } = recording()
  draw(0)
  draw(12)
  draw(34, 6)
  draw(68, 7)
  draw(100)
  draw(101)
  draw(500)
  expect(timestamps).toEqual([0, 100000, 500000])
})
