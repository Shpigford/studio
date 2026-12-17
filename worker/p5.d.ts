// p5's math entry point is JS only. Its addons install on a supplied prototype.
declare module 'p5/math' {
  export default function math(target: {
    registerAddon(install: (constructor: object, prototype: object, lifecycle: object) => void): void
  }): void
}
