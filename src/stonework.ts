import { ridge } from './trails.ts'
import { Batch, type Surface } from './geo.ts'
import { v, PI, TAU, sin, cos, min, max, lerp, random, abs, tint, type RNG, type V } from './math.ts'
import {
  banks,
  SOUTH,
  NORTH,
  HIGH,
  bridges,
  bridgeLevel,
  level,
  flights,
  back,
  shore,
  Paths,
  quay,
  type Bridge,
  type Side,
} from './layout.ts'
import { shrub, hanging, planter } from './botany.ts'
import type { Painter } from './render.ts'
export const iron = 0x344747,
  bronze = 0xb78043,
  railcap = 0x754229,
  ivory = 0xe6d8b9,
  stucco = 0xbeb497,
  deep = 0x264544,
  dark = 0x282722
export function lantern(b: Batch, p: V, size: number) {
  const { x, y, z } = p,
    k = size
  b.col(x, y - 0.25 * k, z, 0.5 * k, 0.17 * k, 0xffac47, 'light', 8, 0.202 * k)
  for (let i = 0; i < 4; i++) {
    const a = (TAU * i) / 4 + PI / 4
    b.rod(
      v(x + sin(a) * k * 0.17, y - 0.25 * k, z + cos(a) * k * 0.17),
      v(x + sin(a) * k * 0.205, y + 0.26 * k, z + cos(a) * k * 0.205),
      0.017 * k,
      0.017 * k,
      iron,
      'gold',
      5,
      false,
    )
  }
  b.col(x, y - 0.32 * k, z, 0.085 * k, 0.12 * k, iron, 'gold', 8, 0.204 * k)
  b.col(x, y + 0.25 * k, z, 0.125 * k, 0.269 * k, iron, 'gold', 8, 0.115 * k)
  b.col(x, y + 0.37 * k, z, 0.067 * k, 0.112 * k, bronze, 'gold', 8, 0.061 * k)
}
export function standard(b: Batch, p: V, height = 2.8) {
  const { x, y, z } = p
  b.col(x, y, z, 0.29, 0.124, iron, 'gold', 8, 0.086)
  b.col(x, y + 0.28, z, height - 0.76, 0.063, iron, 'gold', 8, 0.037)
  for (const dy of [0.31, 0.44, height - 0.52]) b.col(x, y + dy, z, 0.056, 0.084, bronze, 'gold', 8)
  lantern(b, v(x, y + height - 0.27, z), 0.96)
  b.oval(v(x, y + height + 0.18, z), 0.057, 0.11, 0.057, bronze, 'gold', 0, 7)
}
export function rail(b: Batch, points: V[], height = 1.07, step = 1.83, fine = true, embed = 0) {
  let dist = 1e4,
    num = 0
  for (let i = 0; i < points.length; i++) {
    const pos = points[i],
      prev = points[i - 1]
    if (prev) {
      dist += pos.distanceTo(prev)
      const rods = fine ? [0.17, 0.49, 0.81, height] : [0.39, height]
      for (const h of rods) {
        const a = v(prev.x, prev.y + h, prev.z),
          p = v(pos.x, pos.y + h, pos.z)
        const last = h === height
        const rad = last ? 0.041 : 0.013
        b.rod(a, p, rad, rad, last ? railcap : iron, last ? 'oak' : 'gold', last ? 8 : 5, false)
      }
    }
    if (dist >= step - 0.13 || (i === points.length - 1 && dist > 0.39)) {
      const { x, y, z } = pos,
        cap = fine && num % 3 === 0
      b.col(x, y - embed, z, height + embed, 0.039, iron, 'gold', 6, 0.028)
      b.col(x, y - embed, z, 0.11 + embed, 0.071, iron, 'gold', 8, 0.054)
      if (fine) b.col(x, y + height - 0.13, z, 0.048, 0.05, bronze, 'gold', 8)
      if (cap) {
        b.col(x, y + height - 0.07, z, 0.105, 0.059, bronze, 'gold', 8)
        b.oval(v(x, y + height + 0.055, z), 0.053, 0.053, 0.053, bronze, 'gold', 0, 7)
      }
      num++
      dist = 0
    }
  }
}
export function railLine(b: Batch, a: V, d: V, h = 1.07) {
  const n = Math.ceil(a.distanceTo(d) / 1.73)
  rail(
    b,
    Array.from({ length: n + 1 }, (_, i) => v().lerpVectors(a, d, i / n)),
    h,
    1.05,
  )
}
function surface(b: Batch, side: Side, a: number, z: number, y: number, tread: boolean) {
  const x0 = shore(side, a),
    x1 = shore(side, z),
    o0 = back(side, a),
    o1 = back(side, z)
  const widths = [0, 0.31, 0.38, 0.444, 0.518, 0.58]
  for (let i = 0; i < widths.length - 1; i++) {
    const c = [ivory, deep, bronze, deep, stucco][i],
      m: Surface = i === 2 ? 'gold' : 'stone'
    b.geo(m).quad(
      v(side * (x0 + widths[i]), y, -a),
      v(side * (x1 + widths[i]), y, -z),
      v(side * (x1 + widths[i + 1]), y, -z),
      v(side * (x0 + widths[i + 1]), y, -a),
      c,
    )
  }
  const g = b.geo('paving')
  g.grid(4, 1, (u, t) => {
    const x = side * lerp(lerp(x0, x1, t) + 0.58, lerp(o0, o1, t) + 0.3, u),
      s = lerp(a, z, t)
    return {
      p: v(x, y, -s),
      n: v(0, 1, 0),
      c: tint(0xf5eee2, (u === 1 ? 0.69 : u === 0 ? 0.92 : 1) * (tread ? 0.97 : 1)),
      uv: [x / 3.08, s / 3.08],
    }
  })
  if (tread) {
    b.beam(v(side * (x0 + 0.005), y - 0.026, -a), v(side * o0, y - 0.026, -a), 0.081, 0.061, ivory, 'stone')
  }
}
function section(b: Batch, r: RNG, side: Side, s0: number, s1: number, steps = 0) {
  const n = steps || Math.ceil((s1 - s0) / 0.49)
  const first = level(side, s0),
    last = level(side, s1),
    points: V[] = []
  const size = (s1 - s0) / n
  for (let i = 0; i <= n; i++) {
    const s = s0 + i * size,
      y = lerp(first, last, i / n)
    const x = shore(side, s)
    const a = i === 0 ? s : s - size * 0.5,
      z = i === n ? s : s + size * 0.5
    surface(b, side, a, z, y, !!steps)
    if (i > 0 && steps) {
      const prev = lerp(first, last, (i - 1) / n)
      const x1 = side * shore(side, a),
        x2 = side * (back(side, a) + 0.31)
      b.geo('stone').quad(
        v(x1, prev, -a),
        v(x2, prev, -a),
        v(x2, y, -a),
        v(x1, y, -a),
        0x978c77,
        1,
        1,
        0xddd1bf,
      )
    }
    points.push(v(side * (x + 0.158), y, -s))
    if (i === 0) continue
    const before = s - size,
      px = shore(side, before),
      py = lerp(first, last, (i - 1) / n)
    const bands: [number, number, number, number, number, Surface][] = [
      [0.01, -0.12, -0.03, -0.065, ivory, 'stone'],
      [-0.12, -0.18, -0.065, -0.02, stucco, 'stone'],
      [-0.18, -0.28, 0.008, 0.008, deep, 'flat'],
      [-0.28, -0.32, 0, 0, bronze, 'gold'],
      [-0.32, -0.65, 0.015, 0.14, stucco, 'stone'],
      [-0.65, -0.82, 0.14, 0.36, 0x968e75, 'stone'],
      [-0.82, -1.42, 0.36, 3.52, 0x736c59, 'stone'],
    ]
    for (const [h0, h1, d0, d1, c, m] of bands) {
      b.geo(m).quad(
        v(side * (px + d1), py + h1, -before),
        v(side * (x + d1), y + h1, -s),
        v(side * (x + d0), y + h0, -s),
        v(side * (px + d0), py + h0, -before),
        tint(c, 0.84),
        1,
        1,
        c,
      )
    }
  }
  const middle = (s0 + s1) * 0.5
  if (side === -1 && abs(middle - quay.s) < quay.half) return
  if (bridges.some((br) => abs(middle - br.s) < br.half - 0.005)) return
  rail(b, points, 1.035, 1.64, true, steps ? 0.1 : 0)
  const yaw = (-side * PI) / 2
  for (let s = s0 + r(0.04, 1.1); s < s1; s += r(0.87, 3.46)) {
    const x = shore(side, s),
      ly = level(side, s)
    hanging(
      b,
      r,
      v(side * (x - 0.089), ly - 0.04, -s),
      r(1.22, 3.05),
      r(0.8, 4.3),
      yaw,
      r.pick([4, 4, 4, 5, 11, 12]),
    )
    if (r() < 0.71) shrub(b, r, v(side * (x - 0.09), ly - 0.08, -s), r(0.38, 0.95), r.pick([0, 13, 14, 3]), 5)
  }
}
function viaduct(b: Batch, r: RNG, side: Side, s0: number, s1: number) {
  const depth = min(4, level(side, s0) * 0.45)
  const point = (t: number, h: number, off: number) => {
    const s = lerp(s0, s1, t)
    return v(side * (shore(side, s) + off), level(side, s) - h, -s)
  }
  for (let j = 0; j < 16; j++) {
    const arc = (t: number) => 0.96 + depth * (1 - Math.sqrt(max(0, 1 - (t * 2 - 1) ** 2)))
    const u = j / 16,
      w = (j + 1) / 16,
      h = arc(u),
      k = arc(w)
    b.geo('wall').quad(
      point(u, h, 0.58),
      point(w, k, 0.58),
      point(w, 0.49, 0.58),
      point(u, 0.49, 0.58),
      0xb7b295,
    )
    b.geo('stone').quad(
      point(u, h + 0.08, 0.51),
      point(w, k + 0.08, 0.51),
      point(w, k - 0.24, 0.51),
      point(u, h - 0.24, 0.51),
      j % 2 ? 0xb7ac90 : 0xbcb498,
    )
    b.geo('stone').quad(
      point(u, h + 0.08, 0.5),
      point(w, k + 0.08, 0.5),
      point(w, k + 0.08, 3.77),
      point(u, h + 0.08, 3.77),
      0x92876b,
      1,
      1,
      0x454036,
    )
  }
  function pier(s: number) {
    const x = side * (shore(side, s) + 1.14),
      y = level(side, s)
    b.box(v(x, y * 0.46 - 0.24, -s), 1.38, y * 0.96, 0.92, 0x988e75, 'wall')
    b.box(v(x, y - depth - 0.75, -s), 1.64, 0.31, 1.34, stucco, 'stone')
    b.box(v(x, y - depth - 0.45, -s), 1.78, 0.29, 1.45, stucco, 'stone')
    return { x, y }
  }
  const { x, y } = pier(s0)
  if (s1 === NORTH) pier(s1)
  if (r() < 0.7) hanging(b, r, v(x - side * 0.78, y - 0.3, -s0), 2.3, r(1.8, 6), -side * PI * 0.5, 4, 3)
  if (r() < 0.61) shrub(b, r, v(x - side * 0.86, y - depth - 0.38, -s0), r(0.82, 1.88), 3, 6)
}
function bank(g: Painter, paths: Paths, side: Side) {
  const r = random(952 + side)
  const segments = [
    SOUTH,
    NORTH,
    ...flights(side).flatMap((f) => [f.start, f.end]),
    ...bridges.flatMap((br) => [br.s - br.half, br.s + br.half]),
    0,
    14,
    66,
    quay.s - quay.half,
    quay.s + quay.half,
  ].sort((a, b) => a - b)
  let b = new Batch()
  for (let j = 1; j < segments.length; j++) {
    const a = segments[j - 1],
      z = segments[j]
    section(b, r, side, a, z, flights(side).find((f) => f.start === a)?.steps)
    if (j % 6 === 0) b.finish(g.materials, g.scene, 1, 'Terrace')
  }
  for (const [start, end] of [
    [SOUTH, -15.5],
    [-15.5, 0],
    [0, 26],
    [26, 50],
    [50, NORTH],
  ]) {
    const n = Math.round((end - start) / 7.94)
    for (let i = 0; i < n; i++) viaduct(b, r, side, lerp(start, end, i / n), lerp(start, end, (i + 1) / n))
  }
  for (const s of [SOUTH, NORTH]) {
    const y = level(side, s),
      lo = shore(side, s),
      hi = back(side, s)
    if (s === NORTH) {
      for (const [a, z] of [
        [lo, ridge.entry - ridge.half],
        [ridge.entry + ridge.half, hi],
      ])
        railLine(b, v(side * a, y, -s), v(side * z, y, -s))
    } else railLine(b, v(side * lo, y, -s), v(side * hi, y, -s))
    b.box(v(side * (lo + hi) * 0.5, y - 0.42, -s), hi - lo, 0.84, 0.46, ivory, 'stone')
  }
  for (const s of [-24.5, -12, 3.43, 19.8, 25.7, 33.25, 41.4, 49.2, 56, 62, 70.2]) {
    const x = side * (shore(side, s) + 0.34)
    standard(b, v(x, level(side, s), -s), 2.48)
    paths.disc(x, s, 0.125, 2.85, false)
  }
  for (const s of [-27, -16.25, -10.6, 8.5, 16.5, 22.74, 32.75, 40.6, 48.66, 63, 70.9]) {
    if (side === -1 && s === -27) continue
    const x = side * (shore(side, s) + 0.66)
    const p = v(x, level(side, s), -s)
    planter(b, r, p, 0.61, r.pick([0, 0, 0, 1]))
    paths.disc(x, s, 0.5, 1.4, false)
  }
  b.finish(g.materials, g.scene, 1, 'Arcades')
}

function crossing(g: Painter, paths: Paths, br: Bridge) {
  const r = random(br.s * 58)
  const b = new Batch(),
    s = br.s,
    w = br.half,
    tall = s === HIGH
  const L = -shore(-1, s),
    R = shore(1, s)
  const point = (u: number, off: number, height = 0) => {
    const x = lerp(L, R, u)
    return v(x, bridgeLevel(br, x) + height, -s + off)
  }
  const p = b.geo('paving')
  p.grid(72, 8, (u, t) => {
    const q = point(u, lerp(-w + 0.35, w - 0.35, t))
    return { p: q, c: tint(0xf8efe3, t === 0 || t === 1 ? 0.89 : 1), uv: [q.x / 3.35, q.z / 3.35] }
  })
  for (const d of [-1, 1]) {
    const arch = (u: number) =>
      (tall ? 1.12 : 0.84) + (tall ? 6.2 : 2.64) * (1 - Math.sqrt(max(0, 1 - (2 * u - 1) ** 2)))
    const face = (u: number, k: number, extra = 0) => point(u, d * (w + extra), -k)
    const line = []
    for (let j = 0; j <= 72; j++) {
      const u = j / 72,
        t = (j + 1) / 72,
        a = arch(u),
        z = arch(t)
      line.push(point(u, d * (w - 0.14)))
      if (j === 72) continue
      const edge = (a: number, h: number, i = 0) => point(a, d * (w + i), h)
      b.geo('stone').quad(edge(u, 0, -0.36), edge(t, 0, -0.36), edge(t, 0, 0.045), edge(u, 0, 0.045), ivory)
      b.geo('gold').quad(
        edge(u, 0.013, -0.373),
        edge(t, 0.013, -0.373),
        edge(t, 0.013, -0.31),
        edge(u, 0.013, -0.31),
        bronze,
      )
      b.geo('stone').quad(
        edge(u, -0.17, 0.09),
        edge(t, -0.17, 0.09),
        edge(t, 0, 0.045),
        edge(u, 0, 0.045),
        stucco,
        1,
        1,
        ivory,
      )
      b.geo('stone').quad(face(u, a), face(t, z), face(t, 0.14), face(u, 0.14), 0xa59c87, 1, 1, 0xccc3a8)
      b.geo('flat').quad(
        face(u, 0.41, 0.034),
        face(t, 0.41, 0.034),
        face(t, 0.265, 0.034),
        face(u, 0.265, 0.034),
        deep,
      )
      b.geo('gold').quad(
        face(u, 0.36, 0.04),
        face(t, 0.36, 0.04),
        face(t, 0.32, 0.04),
        face(u, 0.32, 0.04),
        bronze,
      )
      b.geo('stone').quad(
        face(u, a + 0.1, 0.14),
        face(t, z + 0.1, 0.14),
        face(t, z - 0.27, 0.14),
        face(u, a - 0.27, 0.14),
        j % 2 === 0 ? ivory : stucco,
      )
      b.geo('stone').quad(
        face(u, a + 0.1, 0.15),
        face(t, z + 0.1, 0.15),
        point(t, 0, -z - 0.1),
        point(u, 0, -a - 0.1),
        0xbcb499,
        1,
        1,
        0x817a65,
      )
      if (j % 3 === 0)
        b.rod(face(u, 0.55, 0.048), face(u, a - 0.29, 0.048), 0.05, 0.045, 0xb69e7a, 'gold', 6, false)
    }
    rail(b, line, 1.1, 1.47)
    const stations = [0.024, 0.22, 0.355, 0.654, 0.799, 0.976]
    for (let j = 0; j < stations.length; j++) {
      const u = stations[j]
      const p = point(u, d * (w - 0.251))
      b.box(p.clone().add(v(0, 0.455, 0)), 0.54, 0.91, 0.54, stucco, 'stone')
      b.box(p.clone().add(v(0, 0.94, 0)), 0.61, 0.12, 0.61, ivory, 'stone')
      if (j === 0 || j === stations.length - 1) standard(b, p.clone().add(v(0, 0.95, 0)), 2.72)
      else lantern(b, p.clone().add(v(0, 1.32, 0)), 0.94)
      paths.box(p.x, -p.z, 0.58, 0.58, 1.52, false)
      if (j > 0 && j < stations.length - 1) {
        const a = point(u + 0.05, d * (w - 0.21))
        b.box(a.clone().add(v(0, 0.316, 0)), 1.75, 0.59, 0.44, deep, 'stone')
        b.box(a.clone().add(v(0, 0.62, 0)), 1.8, 0.08, 0.48, bronze, 'gold')
        for (let k = 0; k < 4; k++)
          shrub(b, r, a.clone().add(v(-0.72 + 0.48 * k, 0.59, 0)), r(0.4, 0.79), r.pick([13, 2, 3, 14]), 4)
        paths.box(a.x, -a.z, 1.77, 0.45, 0.8)
      }
    }
    for (let i = 0; i < 16; i++) {
      const u = r(0.02, 0.98)
      hanging(
        b,
        r,
        point(u, d * (w + 0.195), 0.135),
        r(1.31, 3.77),
        r(0.69, 2.8),
        d > 0 ? 0 : PI,
        r.pick([4, 4, 5, 12]),
      )
      if (i % 2) shrub(b, r, point(u, d * (w + 0.086), -0.15), r(0.55, 0.93), 3, 5)
    }
  }
  for (const x of [L, R]) {
    b.box(v(x, br.y - 3.96, -s), 1.28, 7.48, w * 2 + 0.33, stucco, 'wall')
    b.box(v(x, br.y - 5.1, -s), 1.58, 0.51, w * 2 + 0.71, ivory, 'stone')
    b.box(v(x, br.y - 5.68, -s), 1.39, 0.37, w * 2 + 0.57, deep, 'stone')
  }
  b.finish(g.materials, g.scene, 1, br.name)
}
export function promenades(g: Painter, paths: Paths) {
  for (const side of banks) bank(g, paths, side)
  for (const br of bridges) crossing(g, paths, br)
}
