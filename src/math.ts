import { Vector3, Quaternion, Euler } from 'three'

export const PI = Math.PI,
  TAU = 2 * PI,
  DEG = PI / 180
export const { sin, cos, abs, sqrt, max, min, hypot, atan2, floor } = Math
export const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
export type V = Vector3
export const up = v(0, 1, 0)
export const rot = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ'))
export const clamp = (n: number, lo = 0, hi = 1) => max(lo, min(n, hi))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const wrapAngle = (a: number) => atan2(sin(a), cos(a))
export const damp = (a: number, b: number, s: number, dt: number) => lerp(a, b, 1 - Math.exp(-s * dt))
export const ease = (a: number, b: number, n: number) => {
  const t = clamp((n - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const fract = (n: number) => n - floor(n)
export function random(seed: number) {
  let i = seed | 0
  const rng = (a = 0, b = 1) => {
    i = (i + 0x6d2b79f5) | 0
    let t = Math.imul(i ^ (i >>> 15), 1 | i)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return a + ((b - a) * ((t ^ (t >>> 14)) >>> 0)) / 4294967296
  }
  rng.pick = <T>(xs: readonly T[]) => xs[floor(rng(0, xs.length))]
  return rng
}
export type RNG = ReturnType<typeof random>
export function noise(x: number, y: number) {
  const ix = floor(x),
    iy = floor(y),
    u = ease(0, 1, x - ix),
    w = ease(0, 1, y - iy)
  function hash(a: number, b: number) {
    let k = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0
    k = Math.imul(k ^ (k >>> 13), 1274126177)
    return ((k ^ (k >>> 16)) >>> 0) / 2147483648 - 1
  }
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), u), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u), w)
}
export function tint(c: number, f: number) {
  return (min(255, (c >>> 16) * f) << 16) | (min(255, ((c >> 8) & 255) * f) << 8) | min(255, (c & 255) * f)
}
export function mix(c: number, d: number, t: number) {
  return (
    (lerp(c >>> 16, d >>> 16, t) << 16) |
    (lerp((c >> 8) & 255, (d >> 8) & 255, t) << 8) |
    lerp(c & 255, d & 255, t) |
    0
  )
}
export const rgb = (c: number) => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255] as const
export function curve(keys: number[][], x: number) {
  if (x <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i]
    if (x > b[0]) continue
    const a = keys[i - 1],
      pre = keys[max(0, i - 2)],
      post = keys[min(keys.length - 1, i + 1)]
    const dx = b[0] - a[0],
      t = clamp((x - a[0]) / dx)
    const p = (b[1] - pre[1]) / (b[0] - pre[0]),
      q = (post[1] - a[1]) / (post[0] - a[0])
    return lerp(a[1], b[1], t * t * (3 - 2 * t)) + dx * t * (1 - t) * (p * (1 - t) - q * t)
  }
  return keys[keys.length - 1][1]
}
