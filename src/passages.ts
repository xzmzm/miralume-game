import { Batch, type Surface } from './geo.ts'
import { v, type V, PI, sin, cos, lerp, abs, random, tint, type RNG } from './math.ts'
import { Paths } from './layout.ts'
import {
  HIGH,
  SUMMIT,
  westGate,
  westBend,
  eastBend,
  tea,
  cascade,
  cascadeLevel,
  ascent,
  descent,
  galleryHeight,
  type Flight,
} from './circuit.ts'
import { rail, lantern, ivory, stucco, deep, bronze, iron } from './stonework.ts'
import { label } from './furnish.ts'
import { hanging, shrub, rosette } from './botany.ts'
import type { Painter } from './render.ts'

const h = cascade.half,
  spring = 2.46,
  rise = 1.72,
  jade = 0x286862,
  gilt = 0xd7a95b
type Frame = (across: number, up: number, depth: number) => V
function coordinates(p: V, yaw: number): Frame {
  const u = sin(yaw),
    w = cos(yaw)
  return (r, y, d) => v(p.x + w * r + u * d, p.y + y, p.z - u * r + w * d)
}

// Masonry is open all the way through. Each wedge has a reveal, an outer
// edge, and a narrow bronze bead continued down the springing posts.
function archivolt(b: Batch, at: Frame, width: number, depth: number, crown = 0) {
  const rad = h - 0.06
  const pt = (a: number, k: number, d: number) => at(cos(a) * (rad + k), spring + sin(a) * (rise + k), d)
  for (let i = 0; i < 19; i++) {
    const a = (i * PI) / 19,
      z = ((i + 1) * PI) / 19
    const step = width * (i === 9 ? 1.18 : 1)
    const front = depth + (i === 9 ? 0.048 : 0)
    const col = i === 9 ? 0xf7de9b : i % 2 ? ivory : 0xcabb99
    b.geo('stone').quad(pt(a, 0, front), pt(z, 0, front), pt(z, step, front), pt(a, step, front), col)
    b.geo('stone').quad(pt(a, 0, -depth), pt(z, 0, -depth), pt(z, 0, front), pt(a, 0, front), stucco)
    b.geo('stone').quad(
      pt(a, step, front),
      pt(z, step, front),
      pt(z, step, -depth),
      pt(a, step, -depth),
      stucco,
    )
    if (crown)
      b.geo('wall').quad(
        pt(a, 0.05, -0.015),
        pt(z, 0.05, -0.015),
        at(cos(z) * (rad + 0.05), crown, -0.015),
        at(cos(a) * (rad + 0.05), crown, -0.015),
        0x9a937f,
      )
    b.rod(pt(a, 0.025, front), pt(z, 0.025, front), 0.021, 0.021, bronze, 'gold', 5, false)
    if (width > 0.2) b.rod(pt(a, 0.024, front), pt(a, step, front), 0.011, 0.011, 0x756347, 'stone', 4, false)
  }
}
function sconce(b: Batch, paths: Paths, base: V, tip: V, size: number) {
  paths.lanterns.push({ x: tip.x, s: -tip.z, r: 4.2 * size })
  b.rod(base, tip, 0.044, 0.035, iron, 'gold', 7)
  lantern(b, tip, size)
}
function gateway(
  b: Batch,
  paths: Paths,
  r: RNG,
  x: number,
  y: number,
  s: number,
  normal: number,
  tile: number,
  indoor = false,
) {
  const yaw = (normal * PI) / 2
  const at = coordinates(v(x, y, -s), yaw)
  const top = indoor ? 4.44 : 5.57
  const extent = indoor ? tea.half : 3.96
  archivolt(b, at, 0.38, 0.19, top)
  for (const j of [-1, 1]) {
    const depth = indoor ? 0.28 : 3.82
    const left = h + 0.018
    b.box(
      at((j * (extent + left)) / 2, top / 2, -depth / 2),
      extent - left,
      top,
      depth,
      indoor ? 0xc89864 : 0x999881,
      'wall',
      yaw,
    )
    const axis = j * (h + 0.137)
    // The feet of the two jambs project into the upstairs lounge.
    if (indoor) paths.box(x, s + axis, 0.6, 0.58, spring, true, 1)
    for (const [low, high, w, d, col] of [
      [0, 0.61, 0.54, 0.56, stucco],
      [0.61, 0.7, 0.58, 0.6, bronze],
      [0.7, 2.27, 0.39, 0.39, ivory],
      [2.27, 2.39, 0.51, 0.54, bronze],
      [2.39, spring, 0.58, 0.62, ivory],
    ])
      b.box(at(axis, (low + high) / 2, 0), w, high - low, d, col, col === bronze ? 'gold' : 'stone', yaw)
    sconce(b, paths, at(axis, 2.31, 0.18), at(axis, 2.31, 0.53), 1.08)
    if (!indoor) {
      for (let k = 0; k < 8; k++) {
        const u = j * r(2.61, 3.89),
          level = r(0.28, 1.81)
        shrub(b, r, at(u, level, 0.12), r(0.8, 1.9), r.pick([0, 2, 3, 13]), 6)
      }
      rosette(b, r, at(j * 2.66, 0.08, 0.41), 1.06, 7, 9)
    }
  }
  if (!indoor) {
    // The vault climbs behind the east portal. Keep the lintel above it
    // all the way to the back of the masonry, with a level roofline.
    const lift = Math.max(0, galleryHeight(x - normal * 3.7, s) - y)
    b.box(at(0, top - 0.45 + lift / 2, -1.82), extent * 2, 1.42 - lift, 3.75, 0x8b8879, 'wall', yaw)
    b.box(at(0, top - 0.64, 0), extent * 2 + 0.18, 0.2, 0.61, stucco, 'stone', yaw)
    b.box(at(0, top - 0.48, 0), extent * 2 + 0.27, 0.075, 0.66, bronze, 'gold', yaw)
    for (let i = -7; i <= 7; i++) {
      const u = i * 0.54
      shrub(b, r, at(u, top - 0.04, 0.21), r(0.98, 1.94), r.pick([0, 2, 3, 13]), 6)
      if (i % 2 === 0)
        hanging(
          b,
          r,
          at(u, top - 0.16, 0.39),
          r(0.62, 1.61),
          abs(u) < 1.8 ? r(0.44, 1) : r(1.65, 3.54),
          yaw,
          i % 3 ? 4 : 5,
        )
    }
  }
  for (const j of [-1, 1])
    b.rod(at(j * 1.03, 3.52, 0.31), at(j * 1.03, 4.28, 0.09), 0.024, 0.024, bronze, 'gold', 6)
  label(b, at(0, 3.54, 0.35), yaw, tile, 2.74, 0.64)
  const reverse = indoor ? 13 : s === HIGH ? 15 : 12
  label(b, at(0, 3.54, 0.25), yaw + PI, reverse, 2.74, 0.64, false)
}

// A span and its landings use exactly the same half-step convention as
// foot placement. Each stair breaks at (i + 0.5) / steps along its run.
function strip(b: Batch, a: V, z: V, c: V, d: V, col: number, m: Surface = 'paving') {
  if (m === 'paving')
    b.geo(m).quad(a, z, c, d, col, c.x / 3.08, -c.z / 3.08, col, a.x / 3.08, -a.z / 3.08, v(0, 1, 0))
  else b.geo(m).quad(a, z, c, d, col)
}
function aisle(
  b: Batch,
  paths: Paths,
  alongX: boolean,
  center: number,
  start: number,
  end: number,
  flights: Flight[],
  color: number,
) {
  const at = (u: number, k: number, y: number) => (alongX ? v(u, y, -center - k) : v(center + k, y, -u))
  const floor = (u: number, stepped = false) =>
    alongX ? galleryHeight(u, center, stepped) : galleryHeight(center, u, stepped)
  const cuts = [start, end],
    levels = [start, end]
  for (const f of flights) {
    levels.push(f.a, f.b)
    for (let i = 0; i < f.steps; i++) cuts.push(lerp(f.a, f.b, (i + 0.5) / f.steps))
  }
  cuts.sort((a, z) => a - z)
  levels.sort((a, z) => a - z)
  let last = floor(start)
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1],
      z = cuts[i],
      y = floor((a + z) / 2, true)
    // The paving is laid in world space across landings and stair noses.
    const lo = at(a, -h, y),
      hi = at(z, h, y)
    strip(b, lo, v(hi.x, y, lo.z), hi, v(lo.x, y, hi.z), 0xdfd4bc)
    if (i > 1) {
      strip(b, at(a, -h, y), at(a, h, y), at(a, h, last), at(a, -h, last), 0xb5a488, 'stone')
      const edge = a + (y > last ? 1 : -1) * 0.031,
        top = Math.max(y, last) + 0.005
      b.beam(at(edge, -h, top), at(edge, h, top), 0.062, 0.016, ivory, 'stone')
    }
    for (const j of [-1, 1]) {
      const line = (k: number, w: number, col: number, m: Surface) =>
        b.beam(at(a, j * k, y + 0.008), at(z, j * k, y + 0.008), w, 0.017, col, m)
      line(h - 0.29, 0.24, color, 'stone')
      line(h - 0.45, 0.046, gilt, 'gold')
    }
    last = y
  }
  for (let i = 1; i < levels.length; i++) {
    const a = levels[i - 1],
      z = levels[i],
      ya = floor(a),
      yz = floor(z)
    for (const j of [-1, 1]) {
      b.geo('wall').quad(
        at(a, h * j, ya - 0.14),
        at(z, h * j, yz - 0.14),
        at(z, h * j, yz + spring + 0.03),
        at(a, h * j, ya + spring + 0.03),
        0x8a8476,
        1,
        1,
        0xbbaf98,
      )
      for (const [k, y, w, c] of [
        [0.041, 0.17, 0.24, 0x877d65],
        [0.068, 0.34, 0.05, bronze],
        [0.089, 0.97, 0.065, 0xa6582b],
        [0.04, spring, 0.12, stucco],
      ]) {
        const p = (u: number, t: number) => at(u, j * (h - k), t + y)
        b.beam(p(a, ya), p(z, yz), k * 1.9, w, c, c === bronze ? 'gold' : y === 0.97 ? 'oak' : 'stone')
      }
    }
    b.geo('stone').grid(18, 1, (t, f) => {
      const ang = t * PI
      return {
        p: at(lerp(a, z, f), cos(ang) * h, lerp(ya, yz, f) + spring + rise * sin(ang)),
        c: tint(0x999282, 1 - 0.25 * sin(ang)),
      }
    })
  }
  const count = Math.ceil((end - start) / 5.4)
  for (let i = 0; i <= count; i++) {
    const u = lerp(start, end, i / count),
      y = floor(u)
    const frame: Frame = (k, z, d) => at(u + d, k, y + z)
    archivolt(b, frame, 0.13, 0.095, i === 0 || i === count ? 4.48 : 0)
    if (i === 0 || i === count) continue
    for (const j of [-1, 1]) {
      b.beam(frame(j * (h - 0.018), 0, 0), frame(j * (h - 0.018), spring, 0), 0.195, 0.135, stucco, 'stone')
      b.box(frame(j * (h - 0.015), spring - 0.048, 0), 0.26, 0.096, 0.26, bronze, 'gold')
      sconce(b, paths, frame(j * h, 2.06, 0), frame(j * (h - 0.27), 2.06, 0), 0.83)
    }
  }
}
// Each bend is a small lantern court. Two panels point down the route
// when entering from opposite directions. Neither obstructs the opening.
function court(b: Batch, paths: Paths, x: number, s: number, yaw: number, out: number, back: number) {
  const y = galleryHeight(x, s),
    p = v(x, y, -s)
  b.box(v(x, y - 0.12, -s), 2 * h, 0.24, 2 * h, 0xccbda0, 'stone')
  b.box(v(x, y + 4.52, -s), 2 * h + 0.32, 0.19, 2 * h + 0.32, 0x65513a, 'oak')
  for (const [i, tile] of [out, back].entries()) {
    const theta = yaw + (PI / 2) * i
    const at = coordinates(p, theta)
    b.box(at(0, 2.13, -h - 0.14), h * 2 + 0.38, 4.65, 0.28, 0xa1947d, 'wall', theta)
    for (const [u, color] of [
      [0.22, deep],
      [0.45, bronze],
      [3.74, stucco],
      [3.85, bronze],
    ]) {
      b.box(at(0, u, -h), h * 2, u < 0.3 ? 0.43 : 0.078, 0.159, color, 'stone', theta)
    }
    const sign = at(0, 2.56, -h + 0.101)
    label(b, sign, theta, tile, 2.75, 0.68)
    const dir = i === 0 ? 1 : -1
    for (const k of [-0.36, 0.17]) {
      for (const j of [-1, 1])
        b.rod(
          at(k * dir, 1.57 + 0.245 * j, -h + 0.125),
          at((k + 0.3) * dir, 1.57, -h + 0.125),
          0.045,
          0.049,
          gilt,
          'light',
          6,
        )
    }
    for (const j of [-1, 1]) b.box(at(j * 1.72, 2.1, -h), 0.14, 4.31, 0.17, stucco, 'stone', theta)
  }
  b.col(x, y + 0.006, -s, 0.016, 1.38, deep, 'stone', 36)
  b.col(x, y + 0.023, -s, 0.008, 1.21, 0x999079, 'stone', 36)
  for (const k of [0.44, 1.32]) b.ring(v(x, y + 0.028, -s), k, 0.022, gilt, 'gold', 0, 40)
  for (let i = 0; i < 12; i++) {
    const ang = (i * PI) / 6,
      to = (d: number, a = ang) => v(x + d * sin(a), y + 0.034, -s + d * cos(a))
    b.geo('stone').quad(
      to(0.45),
      to(0.69, ang + 0.19),
      to(i % 3 === 0 ? 1.16 : 0.94),
      to(0.69, ang - 0.19),
      deep,
    )
  }
  b.col(x, y + 3.73, -s, 0.78, 0.038, bronze, 'gold')
  b.col(x, y + 4.38, -s, 0.09, 0.92, bronze, 'gold', 16)
  lantern(b, v(x, y + 3.42, -s), 1.36)
  paths.lanterns.push({ x, s, r: 3.6 })
}

function crossing(b: Batch, paths: Paths, r: RNG) {
  const { left, right, s, y } = cascade
  const point = (x: number, k: number, dy: number) => v(x, cascadeLevel(x) + dy, -s - k)
  const n = 30
  for (let i = 0; i < n; i++) {
    const a = lerp(left, right, i / n),
      z = lerp(left, right, (i + 1) / n)
    const underside = (u: number) => -1.08 - 4.55 * Math.pow(2 * u - 1, 4)
    const arch0 = underside(i / n),
      arch1 = underside((i + 1) / n)
    strip(b, point(a, -h, 0), point(z, -h, 0), point(z, h, 0), point(a, h, 0), 0xfff4db)
    b.geo('stone').quad(
      point(a, -h, arch0),
      point(z, -h, arch1),
      point(z, h, arch1),
      point(a, h, arch0),
      0x8c856d,
    )
    for (const j of [-1, 1]) {
      const face = (
        k: number,
        u: number,
        w: number,
        lo: number,
        hi: number,
        c: number,
        m: Surface = 'stone',
      ) => b.geo(m).quad(point(a, j * k, u), point(z, j * k, w), point(z, j * k, hi), point(a, j * k, lo), c)
      face(h, arch0, arch1, 0, 0, 0xcabb9e, 'wall')
      face(h + 0.009, arch0, arch1, arch0 + 0.24, arch1 + 0.24, i % 2 ? ivory : stucco)
      for (const [depth, offset, w, c] of [
        [-0.45, 0.02, 0.16, deep],
        [-0.32, 0.04, 0.055, bronze],
        [-0.14, 0.03, 0.24, ivory],
      ]) {
        b.beam(
          point(a, j * (h + offset), depth),
          point(z, j * (h + offset), depth),
          0.17,
          w,
          c,
          c === bronze ? 'gold' : 'stone',
        )
      }
      for (const [k, w, c] of [
        [0.11, 0.22, ivory],
        [0.26, 0.076, jade],
        [0.34, 0.04, bronze],
      ])
        b.beam(
          point(a, j * (h - k), 0.011),
          point(z, j * (h - k), 0.011),
          w,
          0.022,
          c,
          c === bronze ? 'gold' : 'stone',
        )
    }
  }
  for (const j of [-1, 1]) {
    const edge = Array.from({ length: n + 1 }, (_, i) =>
      point(lerp(left, right, i / n), j * (h - 0.033), 0.03),
    )
    rail(b, edge, 1.09, 1.45)
    for (const u of [0.08, 0.31, 0.69, 0.92]) {
      const x = lerp(left, right, u),
        at = (d: number, z: number) => point(x, j * (h + d), z)
      b.box(at(0.045, 0.49), 0.41, 1.15, 0.37, ivory, 'stone')
      b.box(at(0.045, 1.087), 0.446, 0.06, 0.402, bronze, 'gold')
      b.col(x, cascadeLevel(x) + 1.11, at(0.045, 0).z, 0.55, 0.068, iron, 'gold')
      lantern(b, at(0.045, 1.9), 0.94)
      b.box(at(0.28, 0.29), 1.52, 0.41, 0.42, deep, 'stone')
      b.box(at(0.28, 0.52), 1.56, 0.068, 0.46, bronze, 'gold')
      for (const q of [-0.5, 0, 0.5])
        shrub(b, r, at(0.4, 0.55).add(v(q, 0, 0)), 0.79, r.pick([2, 3, 13, 14]), 6)
      hanging(b, r, at(0.43, 0.48), 1.76, r(1.8, 3.46), j < 0 ? 0 : PI, r.pick([4, 5, 11]))
    }
  }
  for (const side of [-1, 1]) {
    const x = side === -1 ? left : right
    b.box(v(x + side * 2.44, y - 3.2, -s), 5.08, 6.32, 7.86, 0x908e7b, 'wall')
    b.box(v(x + side * 2.3, y - 0.37, -s), 5.16, 0.32, 7.99, stucco, 'stone')
    gateway(b, paths, r, x, y, s, -side, side === -1 ? 15 : 13)
    for (const j of [-1, 1])
      hanging(b, r, v(x - side * 0.32, y - 0.08, -s + j * 2.95), 1.98, 4.73, (-side * PI) / 2, 4)
  }
}
export function passages(g: Painter, paths: Paths) {
  const b = new Batch(),
    r = random(45031)
  gateway(b, paths, r, westGate, SUMMIT, HIGH, 1, 12)
  aisle(b, paths, true, HIGH, westBend + h, westGate, [descent[0]], jade)
  court(b, paths, westBend, HIGH, PI / 2, 12, 15)
  aisle(b, paths, false, westBend, HIGH + h, cascade.s - h, descent.slice(1), jade)
  court(b, paths, westBend, cascade.s, 0, 12, 15)
  aisle(b, paths, true, cascade.s, westBend + h, cascade.left, [], jade)
  b.finish(g.materials, g.scene, 1, 'Sunspire Passage')
  crossing(b, paths, r)
  b.finish(g.materials, g.scene, 1, 'Cascade Bridge')
  const fern = 0x426151
  aisle(b, paths, true, cascade.s, cascade.right, eastBend - h, ascent.slice(0, 2), fern)
  court(b, paths, eastBend, cascade.s, -PI / 2, 13, 12)
  aisle(b, paths, false, eastBend, tea.s + h, cascade.s - h, ascent.slice(2), fern)
  court(b, paths, eastBend, tea.s, -PI, 13, 12)
  aisle(b, paths, true, tea.s, tea.x, eastBend - h, [], fern)
  gateway(b, paths, r, tea.x, tea.y, tea.s, -1, 12, true)
  b.finish(g.materials, g.scene, 1, 'Cloud Tea Passage')
}
