import type p5 from 'p5'

// The generators share p5's math without depending on a canvas or the DOM.
export type DrawingMath = Pick<p5,
  'width' | 'height' | 'PI' | 'TWO_PI' | 'HALF_PI' | 'map' | 'lerp' | 'constrain' |
  'random' | 'noise' | 'randomSeed' | 'noiseSeed' | 'noiseDetail'
>
