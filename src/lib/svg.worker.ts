import { renderSvg, type SvgJob } from './svg-job'

self.onmessage = ({ data }: MessageEvent<SvgJob>) => {
  const svg = renderSvg(data)
  self.postMessage(svg ? new Blob([svg], { type: 'image/svg+xml' }) : null)
}
