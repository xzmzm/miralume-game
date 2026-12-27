import { reefGate } from './trails.ts'
import { Batch } from './geo.ts'
import { boulder, rockX, excavate } from './terrain.ts'
import { v, random, type RNG, sin, cos, lerp, PI, TAU } from './math.ts'
import { tree, shrub, rosette, hanging, clearRooms } from './botany.ts'
import { Paths, level, shore, back, shopAt, banks, SOUTH, NORTH, HIGH, type Side } from './layout.ts'
import { label } from './furnish.ts'
import { ivory, deep, bronze, stucco, iron, lantern } from './stonework.ts'
import type { Painter } from './render.ts'

function planterTree(
  b: Batch,
  r: RNG,
  paths: Paths,
  x: number,
  s: number,
  radius: number,
  h: number,
  lean: number,
) {
  const y = level(x < 0 ? -1 : 1, s)
  b.col(x, y - 0.03, -s, 0.43, radius, 0x968f76, 'stone', 24, radius * 0.98)
  b.col(x, y + 0.38, -s, 0.09, radius * 1.026, deep, 'stone', 24)
  b.col(x, y + 0.47, -s, 0.089, radius * 1.075, ivory, 'stone', 24)
  b.col(x, y + 0.53, -s, 0.047, radius * 0.93, 0x463726, 'flat', 24)
  b.col(x, y + 0.13, -s, 0.033, radius * 1.01, bronze, 'gold', 24)
  tree(b, r, v(x, y + 0.55, -s), h, 2, lean)
  for (let k = 0; k < 13; k++) {
    const a = (k * TAU) / 13
    const p = v(x + radius * 0.69 * sin(a), y + 0.533, -s + radius * 0.69 * cos(a))
    if (k % 3 === 0) rosette(b, r, p, r(0.54, 1), r.pick([7, 9, 15]), 7)
    else shrub(b, r, p, r(0.47, 0.88), r.pick([2, 3, 13, 14]), 5)
  }
  paths.disc(x, s, radius * 1.056, 0.71)
  paths.disc(x, s, h * 0.047, h)
}
function marker(b: Batch, paths: Paths, side: Side, s: number, tile: number, dir: number, offset = 1.08) {
  const x = side * (back(side, s) - offset),
    y = level(side, s)
  b.col(x, y, -s, 0.34, 0.158, deep, 'stone', 9, 0.115)
  b.col(x, y + 0.326, -s, 2.32, 0.068, 0x674124, 'oak', 9, 0.058)
  b.col(x, y + 0.576, -s, 0.077, 0.083, bronze, 'gold', 9)
  b.col(x, y + 2.47, -s, 0.082, 0.086, bronze, 'gold', 9)
  lantern(b, v(x, y + 2.79, -s), 0.68)
  const angle = (dir === 1 ? 0 : PI) - side * 0.41 * dir
  const front = v(sin(angle), 0, cos(angle))
  const p = v(x, y + 1.968, -s)
  b.box(p, 1.97, 0.702, 0.132, deep, 'oak', angle)
  for (const f of [-1, 1]) {
    label(
      b,
      p.clone().addScaledVector(front, 0.071 * f),
      angle + (f === 1 ? 0 : PI),
      tile,
      1.887,
      0.604,
      false,
    )
  }
  paths.box(x, s, 1.92, 0.55, 2.42)
}
function wallGarden(b: Batch, r: RNG, side: Side) {
  const yaw = (-side * PI) / 2
  for (let s = SOUTH + 0.2; s < NORTH; s += 0.58) {
    if (shopAt(side, s, 0.081)) continue
    const byWindow = !!shopAt(side, s, 1.58)
    const x = back(side, s),
      y = level(side, s)
    const X = side * x
    // These retaining walls also close the spaces between individual vaults.
    if (s > 25 && s < 57) {
      b.box(v(X + side * 0.13, y + 1.06, -s), 0.39, 3.62, 0.66, 0xaba999, 'wall')
      b.box(v(X - side * 0.09, y + 2.71, -s), 0.68, 0.212, 0.68, 0xa9a486, 'stone')
      b.box(v(X - side * 0.05, y + 2.48, -s), 0.53, 0.06, 0.72, 0x917a55, 'gold')
      if (r() < 0.58)
        hanging(
          b,
          r,
          v(X - side * 0.49, y + 2.86, -s),
          r(0.75, 1.75),
          r(0.76, 2.51),
          yaw,
          r.pick([4, 4, 11, 12]),
        )
      if (r() < 0.73) shrub(b, r, v(X - side * 0.117, y + 2.72, -s), r(0.82, 1.7), r.pick([13, 3, 0]), 5)
      if (r() < 0.19) rosette(b, r, v(X - side * 0.176, y + 2.73, -s), r(0.87, 1.62), 7, 7)
    } else {
      const sh = shopAt(side, s, 0.316)
      const mid = sh ? sh.s + Math.sign(s - sh.s) * (sh.w * 0.5 + 0.31) : s
      b.box(v(X + side * 1.72, y + 0.082, -mid), 3.664, 1.39, 0.61, 0x969276, 'wall')
      b.box(v(X - side * 0.118, y + 0.73, -mid), 0.43, 0.16, 0.62, ivory, 'stone')
      const p = v(X + side * 0.51, y + 0.72, -s)
      boulder(b, r, p, 1, r(0.72, 2.3), r(0.67, 1.4) * (byWindow ? 0.35 : 1), true, 0)
      shrub(b, r, p, r(1.13, 2.51) * (byWindow ? 0.43 : 1), r.pick([0, 2, 3, 13]), 6)
      if (r() < 0.43)
        rosette(
          b,
          r,
          v(X - side * 0.016, y + 0.65, -s),
          r(0.78, 1.6) * (byWindow ? 0.5 : 1),
          r.pick([7, 8, 9]),
          9,
        )
      if (r() < 0.21) tree(b, r, p, r(3.6, 6.76), 1, -side * 0.19)
    }
  }
}
function belvedere(b: Batch, paths: Paths) {
  const r = random(625),
    y = level(-1, 67)
  // A shade trellis framing the last bend of the river.
  for (const xx of [-18.86, -14.81])
    for (const s of [62.38, 66.89, 71.46]) {
      b.col(xx, y, -s, 0.446, 0.247, stucco, 'stone', 10)
      b.col(xx, y + 0.445, -s, 2.63, 0.163, ivory, 'stone', 12, 0.118)
      b.col(xx, y + 3.03, -s, 0.286, 0.129, stucco, 'stone', 10, 0.293)
      b.col(xx, y + 0.43, -s, 0.054, 0.207, bronze, 'gold', 10)
      b.col(xx, y + 3.25, -s, 0.046, 0.264, bronze, 'gold', 10)
      paths.disc(xx, s, 0.221, 3.31)
      if (s > 64) {
        hanging(b, r, v(xx + 0.152, y + 3.526, -s), 1.38, r(0.85, 1.97), PI * 0.5, 5)
        lantern(b, v(xx + 0.22, y + 2.28, -s), 0.62)
      }
    }
  for (const xx of [-18.86, -14.81]) b.box(v(xx, y + 3.389, -66.9), 0.232, 0.24, 10.55, 0x7f4927, 'oak')
  for (let k = 0; k < 20; k++) {
    const s = 61.75 + k * 0.55
    b.box(v(-16.84, y + 3.567, -s), 5.15, 0.232, 0.138, 0xa3633a, 'oak')
    for (const x of [-18.87, -14.81]) {
      shrub(b, r, v(x, y + 3.57, -s), r(0.91, 1.68), r.pick([0, 3, 13]), 6)
      if (k % 3 === 0)
        hanging(b, r, v(x + 0.436, y + 3.69, -s), r(0.84, 1.74), r(0.6, 2.4), PI / 2, r.pick([4, 5, 11]))
    }
  }
}
function oculus(b: Batch, r: RNG, side: Side, s: number, y: number, radius: number) {
  const center = v(rockX(side, s, y) - side * 1.42, y, -s)
  const at = (u: number, depth: number, k: number) =>
    v(center.x + side * depth, center.y + sin(TAU * u) * radius * k, center.z + cos(TAU * u) * radius * k)
  const bands: [number, number, number, number, number][] = [
    [2, -1.3, 1, 1, 0xece5d0],
    [-1.3, -1.87, 1, 0.966, ivory],
    [-1.87, -2.2, 0.966, 0.89, ivory],
    [-2.2, -2.24, 0.89, 0.83, ivory],
    [-2.24, -2.11, 0.83, 0.795, bronze],
    [-2.11, -0.5, 0.795, 0.783, 0x56412f],
    [-0.5, -0.53, 0.784, 0.742, bronze],
    [-0.53, -0.47, 0.742, 0.001, 0x21474b],
  ]
  for (const [d0, d1, r0, r1, c] of bands) {
    b.geo(c === bronze ? 'gold' : c === 0x21474b ? 'window' : 'stone').grid(48, 1, (u, t) => ({
      p: at(u, lerp(d0, d1, t), lerp(r0, r1, t)),
      c,
    }))
  }
  for (let i = 0; i < 32; i++) {
    const q = at(r(0.06, 0.43), r(-2.24, -1.9), r(0.83, 1.02))
    shrub(b, r, q, r(0.89, 2.52), 2, 5)
    if (i % 3 === 0) hanging(b, r, q, r(0.88, 2.04), r(1, 3.45), -side * PI * 0.5)
  }
}
export function gardens(g: Painter, paths: Paths) {
  const r = random(829)
  for (const side of banks) {
    const b = new Batch()
    wallGarden(b, r, side)
    excavate(b)
    marker(b, paths, side, 24.55, 5, 1, 2.08)
    marker(b, paths, side, -16.23, 6, -1, 1.54)
    const x = side * (shore(side, HIGH - 3) - 0.36),
      y = level(side, HIGH)
    // The signs sit outside the parapet. Socket them into corbels tied
    // back into the bridge so the approaches stay clear.
    b.box(v(x, y - 0.114, -HIGH + 2.81), 0.49, 0.23, 0.86, ivory, 'stone')
    b.beam(v(x, y - 0.19, -HIGH + 3.05), v(x, y - 0.87, -HIGH + 2.4), 0.31, 0.28, stucco, 'stone')
    b.col(x, y, -HIGH + 3.06, 0.16, 0.126, bronze, 'gold', 8)
    label(b, v(x, y + 1.856, -HIGH + 2.99), 0, 5, 1.694, 0.477)
    b.col(x, y, -HIGH + 3.06, 2.21, 0.056, iron, 'gold', 8)
    paths.disc(x, HIGH - 3.06, 0.093, 2.22)
    clearRooms(b)
    b.finish(g.materials, g.scene, 1, 'Terrace gardens')
  }
  const b = new Batch()
  for (const [x, s, rad, h, lean] of [
    [-17.06, 5.27, 0.985, 5.82, 0.184],
    [-16.48, -1.32, 0.973, 5.22, 0.14],
    [-16.58, 20.54, 0.79, 5.83, 0.16],
    [-17.34, -21.64, 0.834, 5.02, 0.07],
    [19.24, -9.87, 0.803, 5.26, -0.07],
    [15.92, 13.48, 0.922, 5.711, -0.18],
    [20.22, 32.86, 0.74, 4.19, -0.018],
    [17.95, -26.93, 0.92, 4.9, -0.16],
    [17.36, 57.45, 0.94, 5.4, -0.24],
  ])
    planterTree(b, r, paths, x, s, rad, h, lean)
  clearRooms(b)
  b.trim(['leaf', 'bark'], (x, y, z) => {
    const door = reefGate(x < 0 ? -1 : 1)
    return Math.abs(x) > 13 && Math.abs(z + door.s) < 2.21 && y < door.y + 4.9
  })
  b.finish(g.materials, g.scene, 1, 'Orchard')
  belvedere(b, paths)
  b.finish(g.materials, g.scene, 1, 'Cloudrest')
  oculus(b, r, 1, 17.27, 34.11, 5.82)
  oculus(b, r, -1, -6.45, 30.21, 4.82)
  b.finish(g.materials, g.scene, 1, 'Observatories')
}
