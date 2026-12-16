// Register the instance-mode modules Studio uses, in p5's initialization order.
// The main entry also installs global mode, file loaders and the Strands compiler.
import p5 from 'p5/core'
import shape from 'p5/shape'
import accessibility from 'p5/accessibility'
import color from 'p5/color'
import dom from 'p5/dom'
import events from 'p5/events'
import image from 'p5/image'
import math from 'p5/math'
import utilities from 'p5/utilities'
import webgl from 'p5/webgl'
import typography from 'p5/type'

for (const install of [shape, accessibility, color, dom, events, image, math, utilities, webgl, typography]) {
  install(p5)
}

export default p5
