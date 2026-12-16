import { previewing } from './preview'
import { program, surface } from './preview-gl'

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x, 1. - p.y);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`

const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 color;
uniform sampler2D image;
uniform highp sampler2D paper;
uniform float grain, strength, seed;
uniform vec4 screenParams;

vec4 sampleAt(vec2 p) {
  ivec2 xy = clamp(ivec2(p), ivec2(0), textureSize(image, 0) - 1);
  vec4 pixel = texelFetch(image, xy, 0);
  float v = 0.;
  if (strength > 0.) v += texelFetch(paper, xy / 2, 0).r * strength;
  if (grain > 0.) {
    vec3 q = fract(vec3(xy.xyx) * .1031 + seed);
    q += dot(q, q.yzx + 33.33);
    v += (fract((q.x + q.y) * q.z) - .5) * grain;
  }
  return vec4(clamp(pixel.rgb + v / 255., 0., 1.), pixel.a);
}

void main() {
  vec2 pos = floor(uv * vec2(textureSize(image, 0)));
  color = sampleAt(pos);
  if (screenParams.x > 0.) {
    float spacing = screenParams.y, a = screenParams.z, shift = screenParams.w;
    vec2 grid = mat2(cos(a), sin(a), -sin(a), cos(a)) * pos;
    float dist = length(mod(grid, spacing) - spacing * .5) / (spacing * .9);
    vec3 ink = 1. - vec3(sampleAt(pos + shift * vec2(-1., .7)).r,
                         sampleAt(pos + shift * vec2(.8, -.5)).g,
                         sampleAt(pos + shift * vec2(.3, 1.)).b);
    vec3 outInk = vec3(252, 250, 245);
    if (dist < ink.r) outInk -= vec3(200, 30, 20);
    if (dist < ink.g) outInk -= vec3(30, 180, 30);
    if (dist < ink.b) outInk -= vec3(10, 20, 200);
    if (dist < .7 * (1. - max(color.r, max(color.g, color.b)))) outInk -= 60.;
    color.rgb = mix(color.rgb, max(outInk, 0.) / 255., screenParams.x);
  }
  color.rgb *= color.a;
}`

type Samples = Float32Array | Float64Array
type Effects = {
  grain: number
  paper?: { samples: Samples; strength: number }
  halftone?: [number, number, number, number]
}

function createPass(gl: WebGL2RenderingContext) {
  const shader = program(gl, vertex, fragment)
  if (!shader) return null
  gl.useProgram(shader)
  const uniform = (name: string) => gl.getUniformLocation(shader, name)
  const textures = ['image', 'paper'].map((name, unit) => {
    const texture = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    if (name === 'paper') {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 1, 1, 0, gl.RED, gl.FLOAT, null)
    }
    gl.uniform1i(uniform(name), unit)
    return texture
  })
  const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE)
  let last: Samples | undefined
  return (ctx: CanvasRenderingContext2D, effects: Effects) => {
    const { width, height } = ctx.canvas
    if (width > maxSize || height > maxSize) return false
    gl.useProgram(shader)
    gl.disable(gl.BLEND)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, textures[0])
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ctx.canvas)
    const samples = effects.paper?.samples
    if (samples && samples !== last) {
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, textures[1])
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, Math.ceil(width / 2), Math.ceil(height / 2),
        0, gl.RED, gl.FLOAT, samples instanceof Float32Array ? samples : new Float32Array(samples))
      last = samples
    }
    gl.uniform1f(uniform('strength'), effects.paper?.strength ?? 0)
    gl.uniform1f(uniform('grain'), effects.grain)
    gl.uniform1f(uniform('seed'), Math.random())
    gl.uniform4fv(uniform('screenParams'), effects.halftone ?? [0, 0, 0, 0])
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) return false
    ctx.save()
    ctx.resetTransform()
    ctx.globalCompositeOperation = 'copy'
    ctx.drawImage(gl.canvas, 0, 0, width, height)
    ctx.restore()
    return true
  }
}

const passes = new WeakMap<WebGL2RenderingContext, ReturnType<typeof createPass>>()

export function previewEffects(owner: { redraw: () => void }, ctx: CanvasRenderingContext2D, effects: Effects) {
  // A full-size effects pass preserves fine contours and halftone dots.
  // For small images the upload costs more than a CPU grain pass.
  if (ctx.canvas.width * ctx.canvas.height < 1024 * 1024 || !previewing(owner)) return false
  const target = surface(owner, ctx.canvas.width, ctx.canvas.height)
  if (!target) return false
  const { gl } = target
  if (!passes.has(gl)) passes.set(gl, createPass(gl))
  return passes.get(gl)?.(ctx, effects) ?? false
}
