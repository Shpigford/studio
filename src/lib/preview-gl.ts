import { onDispose } from './preview'

// Separate from the displayed canvas so WebGL is optional. Each sketch owns
// one context, even when it uses both the stroke and effects passes.
type Surface = { canvas: HTMLCanvasElement; gl: WebGL2RenderingContext }
const surfaces = new WeakMap<object, Surface | null>()

export function surface(owner: object, width: number, height: number) {
  if (!surfaces.has(owner)) {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2', { depth: false, antialias: false })
    surfaces.set(owner, gl ? { canvas, gl } : null)
    onDispose(owner, () => {
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
      surfaces.delete(owner)
    })
  }
  const target = surfaces.get(owner)
  if (!target || target.gl.isContextLost()) return null
  const { canvas, gl } = target
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  gl.viewport(0, 0, width, height)
  return target
}

export function program(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const result = gl.createProgram()
  if (!result) return null
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(result, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(result)
  if (!gl.getProgramParameter(result, gl.LINK_STATUS)) {
    console.warn('WebGL preview unavailable', gl.getProgramInfoLog(result))
    gl.deleteProgram(result)
    return null
  }
  return result
}
