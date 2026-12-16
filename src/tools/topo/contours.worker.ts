import { extractContours, type Terrain } from './contours'

self.onmessage = ({ data }: MessageEvent<Terrain>) => {
  self.postMessage(extractContours(data))
}
