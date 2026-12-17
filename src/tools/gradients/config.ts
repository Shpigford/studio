import { seededRandom } from '@/lib/math'
import type { GradientsSettings } from './types'

export const DEFAULTS: GradientsSettings = {
  canvasPreset: 'square',
  customWidth: 2048,
  customHeight: 2048,
  colorStops: [
    { color: '#FF6B35', position: 0 },
    { color: '#F7C59F', position: 25 },
    { color: '#E891B9', position: 50 },
    { color: '#2E4057', position: 75 },
    { color: '#1A1A2E', position: 100 },
  ],
  seed: 0,
  frameTime: 0,
  flowAngle: 45,
  noiseScale: 2.0,
  noiseIntensity: 55,
  curveDistortion: 70,
  noiseOctaves: 2,
  depthIntensity: 60,
  highlightStrength: 50,
  shadowStrength: 55,
  foldScale: 60,
  grainIntensity: 8,
  grainSize: 1.0,
  brightness: 0,
  contrast: 100,
  saturation: 100,
  isAnimating: false,
  animationSpeed: 30,
}

// A seed selects a starting point on the same timeline used for MP4 export.
// Seed zero keeps the original editor's initial frame.
export function gradientTime(seed: number, elapsed: number) {
  return Math.fround((seed ? seededRandom(seed)() * 1000 : 0) + elapsed)
}
