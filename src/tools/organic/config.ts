import type { OrganicSettings } from './types'
import type { ColorStop } from '@/types/tools'

export const PALETTES: Record<string, string[]> = {
  rainbow: ['#FF0000', '#FF8800', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#FF00FF'],
  sunset: ['#FF6B35', '#F7C59F', '#EFEFD0', '#FF9F1C', '#E63946'],
  ocean: ['#0077B6', '#00B4D8', '#90E0EF', '#CAF0F8', '#03045E'],
  forest: ['#2D6A4F', '#40916C', '#52B788', '#74C69D', '#95D5B2'],
  fire: ['#D00000', '#DC2F02', '#E85D04', '#F48C06', '#FAA307'],
  aurora: ['#7400B8', '#6930C3', '#5E60CE', '#5390D9', '#4EA8DE'],
  neon: ['#FF00FF', '#00FFFF', '#FF00AA', '#00FF00', '#FFFF00'],
  pastel: ['#FFB5A7', '#FCD5CE', '#F8EDEB', '#F9DCC4', '#FEC89A'],
  earth: ['#8B4513', '#A0522D', '#CD853F', '#DEB887', '#D2691E'],
  mono: ['#000000', '#333333', '#666666', '#999999', '#CCCCCC'],
}

export function paletteToStops(colors: string[]): ColorStop[] {
  return colors.map((color, i) => ({
    color,
    position: Math.round((i / (colors.length - 1)) * 100),
  }))
}

export const DEFAULTS: OrganicSettings = {
  canvasPreset: 'square',
  customWidth: 2048,
  customHeight: 2048,
  bgColor: '#ffffff',
  pathType: 'wandering',
  pathCount: 20,
  lineWeight: 12,
  seed: 12345,
  wobble: 0,
  roughness: 0,
  taper: 0,
  gradientType: 'pathAlong',
  palette: 'rainbow',
  colorStops: paletteToStops(PALETTES.rainbow),
  grainAmount: 0,
  textureAmount: 0,
  padding: 0,
  flowField: { noiseScale: 0.01, turbulence: 1.0, steps: 100, stepLength: 5 },
  wandering: { angleVar: 0.15, momentum: 0.85, attraction: 0.02, steps: 200, stepLength: 8 },
  waves: { count: 25, amplitude: 60, frequency: 0.03, phaseShift: 0.2, harmonics: 2, variation: 30 },
}
