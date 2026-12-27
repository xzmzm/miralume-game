import { Group } from 'three'
import { Batch } from './geo.ts'
import { v, type V, lerp, sin, cos, PI, TAU, rot, tint } from './math.ts'
import { banks, type Side } from './layout.ts'
import { reef, reefGate, flightLevel, type Flight } from './trails.ts'
import { label } from './furnish.ts'
import { bronze, deep, ivory, lantern, stucco } from './stonework.ts'
import type { Painter } from './render.ts'

const teal = 0x137078,
  brass = 0xe2b564
export type Run = (distance: number, across: number, y: number) => V

// Build treads at the half-step used by the foot rig. The stringers and
// handrails follow the smooth grade. These same runs can turn in either axis.
export function stairRun(
  b: Batch,
  at: Run,
  from: number,
  to: number,
  half: number,
  flights: Flight[],
  inside: boolean,
) {
  const cuts = [from, to],
    spans = [from, to]
  const height = (u: number, stepped = false) => flightLevel(flights, u, stepped)
  for (const f of flights) {
    spans.push(f.a, f.b)
    for (let i = 0; i < f.steps; i++) cuts.push(lerp(f.a, f.b, (i + 0.5) / f.steps))
  }
  cuts.sort((a, b) => a - b)
  spans.sort((a, b) => a - b)
  let last = height(from)
  const stone = b.geo('stone')
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1],
      z = cuts[i],
      y = height((a + z) / 2, true)
    const p = (u: number, k: number, h = y) => at(u, k, h)
    stone.quad(p(a, -half), p(z, -half), p(z, half), p(a, half), inside ? 0xdfd5bc : 0xe1d4b8)
    if (i > 1) {
      stone.quad(p(a, -half, last), p(a, half, last), p(a, half), p(a, -half), inside ? 0x326266 : 0xb59875)
      const edge = a + (y > last ? 0.026 : -0.026),
        top = Math.max(y, last) + 0.006
      b.beam(
        p(edge, -half, top),
        p(edge, half, top),
        0.052,
        0.014,
        i % 6 ? ivory : brass,
        i % 6 ? 'stone' : 'gold',
      )
    }
    for (const d of banks) {
      const w = (half - 0.22) * d
      b.geo(inside ? 'flat' : 'stone').quad(
        p(a, w - 0.12, y + 0.006),
        p(z, w - 0.12, y + 0.006),
        p(z, w + 0.12, y + 0.006),
        p(a, w + 0.12, y + 0.006),
        inside ? teal : 0x996f4f,
      )
    }
    last = y
  }
  for (let i = 1; i < spans.length; i++) {
    const a = spans[i - 1],
      z = spans[i]
    const p = (u: number, k: number, dy: number) => at(u, k, height(u) + dy)
    for (const d of banks) {
      const side = d * half
      stone.quad(p(a, side, -0.63), p(z, side, -0.63), p(z, side, 0.13), p(a, side, 0.13), stucco)
      b.beam(p(a, side, -0.38), p(z, side, -0.38), 0.14, 0.14, deep, 'stone')
      if (inside) {
        b.geo('wall').quad(
          p(a, side, -0.12),
          p(z, side, -0.12),
          p(z, side, 2.27),
          p(a, side, 2.27),
          0x416663,
          1,
          1,
          0xe5dfc0,
        )
        for (const k of [0.26, 0.39, 2.11, 2.25])
          b.beam(p(a, side, k), p(z, side, k), 0.135, 0.083, k < 0.3 || k > 2.2 ? teal : brass, 'gold')
        b.beam(p(a, side - d * 0.11, 1), p(z, side - d * 0.11, 1), 0.12, 0.086, bronze, 'gold')
      }
    }
    stone.quad(p(a, -half, -0.63), p(z, -half, -0.63), p(z, half, -0.63), p(a, half, -0.63), 0x7f7664)
    if (!inside) continue
    b.geo('stone').grid(24, 1, (u, w) => ({
      p: p(lerp(a, z, w), half * cos(PI * u), 2.24 + 2.24 * sin(PI * u)),
      c: tint(0x719894, 0.68 + 0.23 * sin(PI * u)),
    }))
  }
  if (!inside) return
  const n = Math.ceil((to - from) / 4.3)
  for (let i = 0; i <= n; i++) {
    const u = lerp(from, to, i / n),
      y = height(u)
    const arc = (k: number, h: number) => at(u, k, y + h)
    archBand(b, arc, 0.088, teal)
    for (const d of banks) {
      const q = arc(d * (half - 0.06), 0)
      b.col(q.x, q.y, q.z, 2.27, 0.088, teal, 'stone', 8)
      b.col(q.x, q.y + 2.16, q.z, 0.12, 0.126, brass, 'gold')
      if (i === 0 || i === n) continue
      const bulb = arc(d * (half - 0.19), 2.18)
      b.oval(bulb, 0.128, 0.17, 0.128, 0xffc570, 'light')
      b.ring(bulb, 0.144, 0.024, brass)
    }
  }
}
function archBand(b: Batch, pt: (k: number, h: number) => V, size: number, color: number) {
  const path = Array.from({ length: 25 }, (_, i) =>
    pt(reef.half * cos((PI * i) / 24), 2.24 + 2.24 * sin((PI * i) / 24)),
  )
  b.tube(path, size, color, 'gold', 7)
}

// Glazed tile compass roses orient the visitor at each landing.
export function rose(b: Batch, p: V, radius: number, color = teal) {
  const { x, y, z } = p
  b.col(x, y + 0.004, z, 0.009, radius, color, 'stone', 48)
  for (const f of [0.07, 0.28, 0.81, 0.96])
    b.ring(v(x, y + 0.021, z), radius * f, 0.014, brass, 'gold', 0, 48)
  const at = (a: number, r: number) => v(x + sin(a) * radius * r, y + 0.022, z + cos(a) * radius * r)
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16,
      length = i % 4 === 0 ? 0.93 : i % 2 === 0 ? 0.74 : 0.49
    for (const d of banks)
      b.geo('flat').tri(at(a, 0.08), at(a + d * 0.183, 0.27), at(a, length), d < 0 ? 0xf2e4ad : 0xbb8541)
  }
}
function tidePortal(b: Batch, side: Side) {
  const { gate, s, y } = reefGate(side),
    yaw = (-side * PI) / 2
  const at = (k: number, h: number, d = 0) => v(side * (gate - d), y + h, -s + side * k)
  for (const d of banks) {
    b.box(at(d * 2.87, 2.56, -1.15), 1.32, 5.34, 2.43, 0x9c9985, 'wall', yaw)
    for (const [low, h, w, c] of [
      [0, 0.39, 0.71, stucco],
      [0.39, 0.13, 0.76, brass],
      [0.52, 1.47, 0.46, teal],
      [1.99, 0.12, 0.56, brass],
      [2.11, 0.15, 0.68, ivory],
    ]) {
      b.box(at(d * 2.49, low + h * 0.5, 0.09), w, h, w, c, c === brass ? 'gold' : 'stone', yaw)
    }
    lantern(b, at(d * 2.52, 2.22, 0.53), 1)
    b.rod(at(d * 2.52, 2.42, 0.48), at(d * 2.52, 2.52), 0.045, 0.044, bronze, 'gold')
  }
  const arc = (a: number, r: number, depth: number) => at(cos(a) * r, 2.24 + sin(a) * r, depth)
  for (let i = 0; i < 23; i++) {
    const a = (PI * i) / 23,
      z = (PI * (i + 1)) / 23,
      h = i === 11 ? 2.86 : 2.71
    b.geo('stone').quad(
      arc(a, 2.22, 0.26),
      arc(z, 2.22, 0.26),
      arc(z, h, 0.26),
      arc(a, h, 0.26),
      i % 2 ? ivory : stucco,
    )
    b.geo('wall').quad(
      arc(a, 2.24, 0),
      arc(z, 2.24, 0),
      at(cos(z) * 2.24, 5.34),
      at(cos(a) * 2.24, 5.34),
      0xbab093,
    )
    b.rod(arc(a, 2.26, 0.27), arc(a, h, 0.27), 0.012, 0.014, bronze, 'gold', 5, false)
  }
  archBand(b, (k, h) => at(k, h, 0.3), 0.061, brass)
  b.box(at(0, 5.25, -1.41), 7.1, 0.47, 3.27, teal, 'stone', yaw)
  b.box(at(0, 5.42, -1.41), 7.29, 0.1, 3.59, brass, 'gold', yaw)
  label(b, at(0, 3.75, 0.46), yaw, 16, 3.65, 0.91)
  for (const d of banks)
    b.rod(at(d * 1.19, 4.19, 0.41), at(d * 1.19, 4.67, 0.19), 0.029, 0.029, bronze, 'gold')
  b.ring(at(0, 4.84, 0.41), 0.307, 0.052, brass, 'gold', rot(PI / 2, yaw))
  b.oval(at(0, 4.84, 0.43), 0.22, 0.22, 0.091, 0x6affed, 'light', yaw)
}
function tideCorner(b: Batch, side: Side, bottom: boolean) {
  const { s, y } = reefGate(side),
    h = reef.half
  const center = v(side * reef.bend, bottom ? -7.13 : y, -(bottom ? reef.hall : s))
  if (!bottom) center.y = reefGate(side).entry[0].to
  b.box(center.clone().add(v(0, -0.132, 0)), h * 2, 0.264, h * 2, ivory, 'stone')
  b.box(center.clone().add(v(0, 4.56, 0)), h * 2 + 0.3, 0.18, h * 2 + 0.3, deep, 'stone')
  rose(b, center, 1.77)
  // Facing the outer wall, turn toward the long flight. The other
  // sign guides the reverse journey through the same corner.
  const turn = bottom ? side : -side
  const exit = side === -1 ? 19 : 20
  for (const [yaw, tile, dir] of [
    [(-side * PI) / 2, bottom ? exit : 16, turn],
    [bottom ? 0 : PI, bottom ? 16 : exit, -turn],
  ]) {
    const at = (u: number, k: number, d: number) =>
      center.clone().add(v(cos(yaw) * u + sin(yaw) * d, k, cos(yaw) * d - sin(yaw) * u))
    b.box(at(0, 2.19, -h - 0.1), h * 2 + 0.44, 4.64, 0.2, 0xbeb793, 'wall', yaw)
    for (const k of [0.36, 1.0, 3.51, 4.25])
      b.box(at(0, k, -h), h * 2 + 0.11, 0.106, 0.12, k > 3 ? bronze : teal, 'stone', yaw)
    label(b, at(0, 2.5, -h + 0.072), yaw, tile, 2.99, 0.766)
    for (const k of [-1, 1])
      b.beam(
        at(-0.22 * dir, 1.6 + 0.205 * k, -h + 0.05),
        at(0.15 * dir, 1.6, -h + 0.05),
        0.058,
        0.058,
        brass,
        'light',
      )
  }
  b.col(center.x, center.y + 3.68, center.z, 0.91, 0.045, brass, 'gold')
  lantern(b, center.clone().add(v(0, 3.56, 0)), 1.28)
  // Close the spandrels between the square court and its barrel vaults.
  for (const d of banks) {
    const edge = (k: number, dy: number) =>
      d === -1 ? center.clone().add(v(-side * h, dy, k)) : center.clone().add(v(k, dy, bottom ? h : -h))
    b.geo('stone').grid(22, 1, (u, t) => ({
      p: edge(h * cos(PI * u), lerp(2.24 + 2.24 * sin(PI * u), 4.65, t)),
      c: teal,
    }))
  }
}
export function tideSteps(g: Painter) {
  for (const d of banks) {
    const b = new Batch(),
      door = reefGate(d),
      h = reef.half
    const across =
      (s: number): Run =>
      (u, k, y) =>
        v(d * u, y, -s - k)
    tidePortal(b, d)
    stairRun(b, across(door.s), door.gate + 0.28, reef.bend - h, h, door.entry, true)
    tideCorner(b, d, false)
    stairRun(b, (u, k, y) => v(d * (reef.bend + k), y, -u), door.s + h, reef.hall - h, h, door.descent, true)
    tideCorner(b, d, true)
    stairRun(b, across(reef.hall), reef.mouth, reef.bend - h, h, door.exit, true)
    const stairs = new Group()
    stairs.userData.worldSpace = true
    b.finish(g.materials, stairs, 1, 'Tide steps')
    stairs.traverse((o) => o.layers.enable(5))
    g.scene.add(stairs)
  }
}
