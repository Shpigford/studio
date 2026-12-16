import { surface, program } from './preview-gl'
import { previewSize } from './preview'

// One instanced quad per round-capped segment. Coordinates and widths stay
// in design pixels. Only rasterization runs at the reduced preview size.
const vertex = `#version 300 es
layout(location=0) in vec4 endpoints;
layout(location=1) in float width;
layout(location=2) in vec4 ink;
uniform vec2 size;
uniform float scale;
out vec2 local;
flat out vec2 bounds;
flat out vec4 rgba;
void main() {
  vec2 a = endpoints.xy * scale, b = endpoints.zw * scale;
  float len = length(b - a), radius = width * scale * .5;
  vec2 axis = len > 0. ? (b - a) / len : vec2(1., 0.);
  float margin = radius + 1.;
  local = vec2((gl_VertexID & 1) == 0 ? -margin : len + margin,
               gl_VertexID < 2 ? -margin : margin);
  vec2 p = a + axis * local.x + vec2(-axis.y, axis.x) * local.y;
  gl_Position = vec4((p / size * 2. - 1.) * vec2(1., -1.), 0., 1.);
  bounds = vec2(len, radius);
  rgba = vec4(ink.rgb / 255., ink.a);
}`

const fragment = `#version 300 es
precision highp float;
in vec2 local;
flat in vec2 bounds;
flat in vec4 rgba;
out vec4 color;
void main() {
  float d = length(local - vec2(clamp(local.x, 0., bounds.x), 0.));
  float a = rgba.a * clamp(bounds.y + .5 - d, 0., 1.);
  color = vec4(rgba.rgb * a, a);
}`

const stride = 9
function createBatch(gl: WebGL2RenderingContext) {
  const shader = program(gl, vertex, fragment)
  const buffer = gl.createBuffer()
  const vao = gl.createVertexArray()
  if (!shader || !buffer || !vao) return null
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  for (const [index, count, offset] of [[0, 4, 0], [1, 1, 4], [2, 4, 5]]) {
    gl.enableVertexAttribArray(index)
    gl.vertexAttribPointer(index, count, gl.FLOAT, false, stride * 4, offset * 4)
    gl.vertexAttribDivisor(index, 1)
  }
  gl.bindVertexArray(null)
  let data = new Float32Array(stride * 16384)
  let used = 0
  return {
    add(ax: number, ay: number, bx: number, by: number, width: number,
        r: number, g: number, b: number, alpha: number) {
      if (used === data.length) {
        const larger = new Float32Array(used * 2)
        larger.set(data)
        data = larger
      }
      data[used++] = ax
      data[used++] = ay
      data[used++] = bx
      data[used++] = by
      data[used++] = width
      data[used++] = r
      data[used++] = g
      data[used++] = b
      data[used++] = alpha
    },
    flush(ctx: CanvasRenderingContext2D) {
      if (!used) return
      const { width, height } = gl.canvas
      gl.useProgram(shader)
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW, 0, used)
      gl.uniform2f(gl.getUniformLocation(shader, 'size'), width, height)
      gl.uniform1f(gl.getUniformLocation(shader, 'scale'), width / ctx.canvas.width)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, used / stride)
      gl.bindVertexArray(null)
      used = 0
      ctx.drawImage(gl.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height)
    },
  }
}

export type StrokeBatch = ReturnType<typeof createBatch>
const batches = new WeakMap<WebGL2RenderingContext, StrokeBatch>()

export function strokeBatch(owner: object, ctx: CanvasRenderingContext2D, fullSize: boolean) {
  const { width, height } = ctx.canvas
  const target = fullSize ? surface(owner, width, height) : surface(owner, ...previewSize(width, height))
  if (!target) return null
  const { gl } = target
  if (!batches.has(gl)) batches.set(gl, createBatch(gl))
  return batches.get(gl) ?? null
}
