import type { TopoSettings } from './types'

export const PALETTES: Record<string, string[]> = {
  mono: ['#000000', '#333333', '#666666', '#999999', '#cccccc'],
  topo: ['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'],
  ocean: ['#03045e', '#0077b6', '#00b4d8', '#90e0ef', '#caf0f8'],
  earth: ['#606c38', '#283618', '#fefae0', '#dda15e', '#bc6c25'],
  sunset: ['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff'],
  forest: ['#1b4332', '#2d6a4f', '#40916c', '#52b788', '#74c69d'],
  heat: ['#03071e', '#370617', '#6a040f', '#d00000', '#dc2f02', '#e85d04', '#f48c06', '#faa307', '#ffba08'],
}

export const DEFAULTS: TopoSettings = {
  seed: 12345,
  contourLevels: 20,
  noiseScale: 0.008,
  octaves: 4,
  falloff: 0.5,
  strokeWeight: 1.5,
  wobble: 0,
  roughness: 0,
  smoothing: 50,
  bgColor: '#ffffff',
  colorMode: 'single',
  lineColor: '#222222',
  palette: 'mono',
  opacity: 100,
  grain: 0,
  margin: 20,
  canvasPreset: 'square',
  customWidth: 2048,
  customHeight: 2048,
}
