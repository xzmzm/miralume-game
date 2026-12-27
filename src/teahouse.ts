import type { Painter } from './render.ts'
import { Batch, type Surface } from './geo.ts'
import { Paths } from './layout.ts'
import { SUMMIT, tea, stair, teaFlights, tread } from './circuit.ts'
import { v, PI, sin, cos, lerp, random, rot, type RNG, type V } from './math.ts'
import { rail, lantern, ivory, bronze, deep, stucco } from './stonework.ts'
import { table, label, framedPrint, vase, cup, flowers } from './furnish.ts'
import { hanging, planter, shrub } from './botany.ts'

const oak = 0xad6940,
  walnut = 0x653624,
  green = 0x40634c,
  brass = 0xe5b568
function pendant(b: Batch, paths: Paths, p: V, ceiling: number, size = 1) {
  b.col(p.x, p.y + 0.19, p.z, ceiling - p.y - 0.16, 0.019, bronze, 'gold', 6)
  b.col(p.x, p.y + 0.28, p.z, 0.14, 0.34 * size, walnut, 'oak', 10, 0.14 * size)
  lantern(b, p, size)
  paths.lanterns.push({ x: p.x, s: -p.z, r: 4.56 * size })
}

// Preserve the rounded profile of the old cliff pavilion. The gallery
// opens toward the waterfall so the player can actually look out of it.
function veranda(b: Batch, r: RNG, paths: Paths) {
  const { center, radius, half, x, s, y } = tea,
    n = 36
  const point = (a: number, z: number, d = 0) =>
    v(center - (radius + d) * cos(a), y + z, -s - (half + d) * sin(a))
  const arc = (f: number, z: number, d = 0) => point((f - 0.5) * PI, z, d)
  const band = (lo: number, hi: number, d0: number, d1: number, c: number, m: Surface = 'stone') =>
    b.geo(m).grid(n, 1, (u, t) => ({ p: arc(u, lerp(lo, hi, t), lerp(d0, d1, t)), c }))
  for (const [low, high, d0, d1, c, m] of [
    [-0.98, -0.55, -0.95, -0.06, stucco, 'stone'],
    [-0.55, -0.42, -0.06, 0.05, deep, 'stone'],
    [-0.42, -0.36, 0.06, 0.08, bronze, 'gold'],
    [-0.36, 0, 0.08, 0.01, ivory, 'stone'],
    [0, 0.14, 0.01, -0.03, walnut, 'oak'],
    [3.41, 3.73, -0.04, 0.08, walnut, 'oak'],
    [3.73, 3.82, 0.08, 0.51, bronze, 'gold'],
    [3.82, 4.21, 0.51, 0.42, ivory, 'stone'],
    [4.21, 4.52, 0.42, -0.12, stucco, 'stone'],
    [4.52, 4.56, -0.12, -0.38, deep, 'gold'],
  ] as const)
    band(low, high, d0, d1, c, m)
  for (const [z, d, c, m] of [
    [0, 0.01, oak, 'oak'],
    [-0.98, -0.95, walnut, 'oak'],
    [3.89, 0.04, 0x916041, 'oak'],
    [4.56, -0.38, stucco, 'stone'],
  ] as const) {
    for (let i = 0; i < n; i++)
      b.geo(m).tri(v(center, y + z, -s), arc(i / n, z, d), arc((i + 1) / n, z, d), c)
  }
  b.box(v((x + center) / 2, y - 0.47, -s), x - center, 0.94, 2 * half, oak, 'oak')
  b.box(v((x + center) / 2, y + 4.22, -s), x - center + 0.01, 0.66, 2 * half + 0.4, 0x916041, 'oak')
  b.box(v(x - 0.08, y + 4.28, -s), 0.22, 0.86, 2 * half + 0.12, stucco, 'stone')
  const edge = Array.from({ length: n + 1 }, (_, i) => arc(i / n, 0.09, -0.11))
  rail(b, edge, 1.036, 1.1)
  for (let k = 0; k <= 6; k++) {
    const f = k / 6,
      foot = arc(f, 0, -0.124)
    b.col(foot.x, y, foot.z, 3.74, 0.121, walnut, 'oak', 12, 0.099)
    for (const z of [0.1, 0.31, 1.13, 3.11, 3.47])
      b.col(foot.x, y + z, foot.z, 0.091, 0.152, bronze, 'gold', 12)
    b.beam(arc(f, 3.57, 0), v(center, y + 3.74, -s), 0.13, 0.22, walnut, 'oak')
    shrub(b, r, arc(f, 4.19, 0.14), 1.62, r.pick([0, 2, 3, 13]), 6)
    hanging(b, r, arc(f, 4.27, 0.49), 1.16, r(1.1, 2.13), -PI * (1 - f), k % 2 === 0 ? 4 : 5)
    if (k === 6) break
    // Fanlights, a brass reveal and a shallow arch over each bay.
    for (let i = 0; i < 10; i++) {
      const frame = (j: number, dy: number) => arc(f + j / 60, 2.45 + sin((j * PI) / 10) * 0.86 + dy, -0.122)
      b.geo('oak').quad(
        frame(i, 0),
        frame(i + 1, 0),
        arc(f + (i + 1) / 60, 3.54, -0.122),
        arc(f + i / 60, 3.54, -0.122),
        walnut,
      )
      b.rod(frame(i, 0), frame(i + 1, 0), 0.039, 0.039, brass, 'gold', 5, false)
    }
    if (k % 2 === 0) {
      // The long axis follows the curved rail. The vines face the river.
      const f = (k + 0.5) / 6,
        mid = arc(f, 0.08, 0.16)
      b.box(mid, 1.76, 0.425, 0.394, deep, 'stone', -PI * f)
      for (const a of [0.33, 0.5, 0.67]) shrub(b, r, arc((k + a) / 6, 0.29, 0.29), 0.89, 13, 6)
      hanging(b, r, arc(f, 0.34, 0.35), 2.19, 1.49, -PI * f)
    }
  }
  // A central aisle connects the tunnel, the stair and the river rail.
  for (const dir of [-1, 1]) {
    const p = v(19.64, y + 0.005, -s + dir * 2.69)
    table(b, r, paths, p, false, PI / 2 + dir * 0.42, green, false, 1)
    pendant(b, paths, v(p.x, y + 2.69, p.z), y + 3.89, 1.03)
    const pot = v(21.74, y + 0.005, -s + dir * 4.86)
    planter(b, r, pot, 0.61, 0)
    paths.disc(pot.x, -pot.z, 0.52, 1.34, false, 1)
    // Keep the sightline from the river seats to the stair sign open.
    pendant(b, paths, v(pot.x + 0.18, y + 3.14, pot.z - dir * 0.36), y + 3.89, 0.87)
  }
  b.box(v(22.68, y + 0.013, -s), 6.84, 0.023, 2.3, green, 'cloth')
  for (const dir of [-1, 1]) {
    b.box(v(22.68, y + 0.029, -s + dir * 1.03), 6.64, 0.009, 0.042, brass)
    b.box(v(22.68 + dir * 3.25, y + 0.029, -s), 0.042, 0.009, 2.1, brass)
  }
  for (const d of [0, PI / 4]) b.box(v(22.68, y + 0.033, -s), 1.31, 0.006, 1.31, brass, 'flat', d)
  b.col(22.68, y + 0.038, -s, 0.006, 0.69, green, 'flat', 24)
  b.ring(v(22.68, y + 0.044, -s), 0.54, 0.018, bronze, 'gold', 0, 32)
}
// A framed inlay above the landing ties the switchback to the view
// outside. Raised ridges and fine brass lines share the existing materials.
function landscape(b: Batch, x: number, y: number, z: number, dir: number, scale = 1) {
  const at = (u: number, k: number, d: number) => v(x + u * dir * scale, y + k * scale, z + dir * d)
  b.box(at(0, 0, -0.081), 4.08 * scale, 2.14 * scale, 0.125, walnut, 'oak')
  b.box(at(0, 0, -0.024), 3.94 * scale, 2.01 * scale, 0.042, bronze, 'gold')
  const paint = b.geo('flat')
  paint.quad(
    at(-1.92, -0.96, 0),
    at(1.92, -0.96, 0),
    at(1.92, 0.96, 0),
    at(-1.92, 0.96, 0),
    0xf9e6b2,
    1,
    1,
    0x9ac0ae,
  )
  b.oval(at(0.49, 0.46, 0.012), 0.295 * scale, 0.295 * scale, 0.007, 0xf8cc75, 'flat', 0, 24)
  for (const [layer, color] of [0x8aa28e, 0x567e73, 0x28554c].entries()) {
    const depth = 0.025 + layer * 0.014
    const ridge = (u: number) =>
      0.63 * Math.pow(Math.abs(u / 1.92), 1.4) +
      0.14 * sin(8 * u + layer * 3) +
      0.06 * cos(17 * u) -
      0.12 -
      0.24 * layer
    paint.grid(48, 1, (f, t) => {
      const u = lerp(-1.92, 1.92, f)
      return { p: at(u, lerp(-0.96, ridge(u), t), depth), c: color }
    })
  }
  paint.grid(22, 1, (f, t) => ({
    p: at(sin(f * 6) * 0.45 + (0.064 + f * f * 0.48) * (2 * t - 1), -0.35 - 0.61 * f, 0.071),
    c: 0x5da69a,
  }))
  const arch = (i: number, d: number) =>
    at(lerp(-1.18, 1.18, i / 24), -0.496 + 0.462 * sin((i * PI) / 24) + d, 0.084)
  for (let i = 0; i < 24; i++) {
    b.rod(arch(i, 0), arch(i + 1, 0), 0.025, 0.025, brass, 'gold', 5, false)
    if (i % 3 === 0) b.rod(arch(i, 0), arch(i, 0.108), 0.012, 0.012, brass, 'gold', 4, false)
    b.rod(arch(i, 0.105), arch(i + 1, 0.105), 0.009, 0.009, brass, 'gold', 4, false)
  }
  for (const i of [-1, 1])
    for (const j of [0, 1, 2]) {
      const u = i * (1.33 + j * 0.19),
        k = 0.014 + 0.12 * j
      b.rod(at(u, k - 0.59, 0.09), at(u, k + 0.22, 0.09), 0.012, 0.004, 0x163f37, 'flat', 4)
      for (const h of [0, 0.15, 0.27])
        paint.tri(
          at(u - 0.16, k - h, 0.096),
          at(u, k + 0.35 - h, 0.096),
          at(u + 0.16, k - h, 0.096),
          0x163f37,
        )
    }
}

function salon(b: Batch, r: RNG, paths: Paths) {
  const north = stair.door,
    south = tea.s - tea.half,
    y = tea.y,
    left = stair.high - stair.half,
    right = stair.high + stair.half
  for (const [s, l, h] of [
    [north, tea.center, left],
    [north, right, tea.x],
    [south, tea.center, tea.x],
  ]) {
    const x = (l + h) / 2,
      span = h - l
    b.box(v(x, y + 1.94, -s), span, 4.12, 0.23, 0xc19466, 'stone')
    b.box(v(x, y + 0.52, -s), span, 1.02, 0.33, green, 'stone')
    for (const z of [0.14, 1.04, 3.47, 3.84]) b.box(v(x, y + z, -s), span, 0.106, 0.4, walnut, 'oak')
    b.box(v(x, y + 3.53, -s), span, 0.036, 0.38, brass, 'gold')
  }
  for (const x of [left, right]) b.box(v(x, y + 1.61, -north), 0.13, 3.22, 0.44, walnut, 'oak')
  b.box(v(stair.high, y + 3.56, -north), stair.half * 2, 1.12, 0.29, 0x966443, 'stone')
  b.box(v(stair.high, y + 3.01, -north), stair.half * 2 + 0.41, 0.16, 0.48, walnut, 'oak')
  label(b, v(stair.high, y + 3.46, -north + 0.25), 0, 14, 2.42, 0.599)
  label(b, v(stair.high, y + 3.46, -north - 0.25), PI, 13, 2.42, 0.599)
  framedPrint(b, v(22.91, y + 2.25, -north + 0.31), 0, 4, 1.63)
  const x = 24.18,
    z = -south - 0.56
  b.box(v(x, y + 0.47, z), 3.97, 0.86, 0.76, green, 'oak')
  paths.box(x, -z, 3.97, 0.76, 0.96, false, 1)
  b.box(v(x, y + 0.922, z), 4.12, 0.106, 0.83, oak, 'oak')
  for (let i = -1; i <= 1; i++) {
    const q = x + i * 1.3
    b.box(v(q, y + 0.46, z - 0.398), 1.19, 0.691, 0.03, walnut, 'oak')
    b.ring(v(q, y + 0.46, z - 0.42), 0.136, 0.01, bronze, 'gold', rot(PI / 2), 19)
    if (i === 0) landscape(b, q, y + 2.43, -south - 0.26, -1, 0.82)
    if (i !== 0) vase(b, v(q, y + 0.993, z), 0.69, i > 0 ? 0x608f86 : ivory, i > 0 ? 1 : 0)
    else flowers(b, r, v(q, y + 0.993, z), 0.57)
    cup(b, v(q + 0.36, y + 0.99, z - 0.18), 1.1, ivory, true)
  }
  for (const d of [-1, 1]) {
    const p = v(26.35, y + 2.68, -tea.s + d * 3.41)
    framedPrint(b, p, -PI / 2, d < 0 ? 4 : 5, 1.55)
  }
}
// Both runs share an open landing. Keep the risers, centre stringer and
// handrails on the same two flight descriptions as the controller.
function stairwell(b: Batch, paths: Paths) {
  const { low, high, half, turn, end, door, start, mid } = stair,
    left = low - half,
    right = high + half,
    cx = (low + high) / 2,
    width = right - left,
    ceiling = tea.y + 4
  const slab = (x: number, l: number, h: number, w: number, y: number) => {
    b.box(v(x, y - 0.173, -(l + h) / 2), w, 0.346, h - l, oak, 'oak')
  }
  slab(cx, turn, end, width, mid)
  for (const [i, x] of [low, high].entries()) {
    const f = teaFlights[i],
      y = i ? tea.y : SUMMIT
    slab(x, door, start, 2 * half, y)
    for (let j = 0; j <= f.steps; j++) {
      const s = lerp(start, turn, j / f.steps),
        height = tread(f, s, true)
      const l = j === 0 ? start : s - ((turn - start) * 0.5) / f.steps,
        h = j === f.steps ? turn : s + ((turn - start) * 0.5) / f.steps
      slab(x, l, h, half * 2, height)
      if ((i === 0 && j > 0) || (i === 1 && j < f.steps))
        b.box(v(x, height - 0.008, i === 0 ? -l - 0.024 : -h + 0.024), half * 2, 0.035, 0.057, brass, 'gold')
    }
    const inner = i === 0 ? 1 : -1
    for (const j of [-1, 1]) {
      const points: V[] = []
      for (const s of [door, start, ...Array.from({ length: 8 }, (_, k) => lerp(start, turn, (k + 1) / 8))]) {
        const h = tread(f, s)
        points.push(v(x + j * (half - 0.042), h, -s))
      }
      if (j === inner) {
        rail(b, points, 1.04, 0.87)
        for (const p of [points[0], points[1], points.at(-1)!]) {
          b.col(p.x, p.y, p.z, 1.14, 0.083, walnut, 'oak', 8)
          b.oval(v(p.x, p.y + 1.15, p.z), 0.101, 0.099, 0.101, bronze, 'gold')
        }
      } else
        b.tube(
          points.map((p) => p.add(v(0, 1.01, 0))),
          0.054,
          walnut,
          'oak',
          7,
        )
    }
    pendant(b, paths, v(x, y + 3.16, -(start + 0.4)), ceiling, 1.04)
  }
  // Close the narrow space between runs below their upper stringer.
  const core = high - low - 2 * half
  b.box(
    v(cx, (SUMMIT + tea.y) / 2 - 0.19, -(door + start) / 2),
    core,
    tea.y - SUMMIT + 0.34,
    start - door,
    walnut,
    'oak',
  )
  for (const j of [-1, 1]) {
    const x = cx + (j * core) / 2
    b.geo('oak').quad(
      v(x, SUMMIT - 0.25, -start),
      v(x, mid - 0.25, -turn),
      v(x, mid, -turn),
      v(x, tea.y, -start),
      walnut,
    )
    b.beam(v(x, tea.y, -start), v(x, mid, -turn), 0.078, 0.126, oak, 'oak')
  }
  b.geo('oak').quad(
    v(cx - core / 2, tea.y, -start),
    v(cx + core / 2, tea.y, -start),
    v(cx + core / 2, mid, -turn),
    v(cx - core / 2, mid, -turn),
    oak,
  )
  const center = (door + end) / 2,
    height = ceiling - SUMMIT,
    span = end - door
  // Step the footing back into the cliff below the glazed stair landing.
  b.box(v(cx + 0.57, SUMMIT - 0.53, -center), width + 1.43, 0.98, span + 0.42, stucco, 'stone')
  b.box(v(cx + 0.48, SUMMIT - 0.71, -center), width + 1.72, 0.11, span + 0.61, bronze, 'gold')
  b.box(v(cx + 1.25, SUMMIT - 2.85, -center), width + 1.8, 3.72, span, 0x888574, 'wall')
  const r = random(1347)
  for (let i = 0; i < 8; i++) {
    const z = -door - ((i + 0.5) * span) / 8
    shrub(b, r, v(left - 0.52, SUMMIT - 0.19, z), r(0.84, 1.4), i % 3 ? 3 : 13, 6)
    if (i % 2 === 0) hanging(b, r, v(left - 0.61, SUMMIT - 0.09, z), 1.53, r(2.1, 3.91), -PI / 2, 4)
  }
  b.trim(['leaf'], (x, y, z) => x > left - 0.16 && y < stair.mid && -z > door - 0.6)
  b.box(v(cx, ceiling + 0.08, -center), width + 0.39, 0.39, span + 0.21, walnut, 'oak')
  b.box(v(right + 0.125, SUMMIT + height / 2, -center), 0.25, height, span, 0xc99a6b, 'stone')
  b.box(v(cx, SUMMIT + height / 2, -end - 0.13), width + 0.54, height, 0.26, 0xc7aa7e, 'stone')
  for (const h of [0.28, 1.07, 4.87, 5.19]) {
    b.box(v(cx, mid + h, -end), width, 0.096, 0.16, walnut, 'oak')
    b.box(v(right, mid + h, -center), 0.16, 0.096, span, walnut, 'oak')
  }
  landscape(b, cx, mid + 2.96, -end + 0.14, 1)
  for (const s of [73.56, 77.4])
    framedPrint(b, v(right - 0.2, tea.y + 1.54, -s), -PI / 2, s > 74 ? 5 : 4, 1.74)
  for (const x of [left + 0.56, right - 0.56])
    pendant(b, paths, v(x, mid + 4.14, -turn - 0.96), ceiling, 1.12)
  // Tall timber-framed stair windows look west, out over the gorge.
  const outer = left - 0.13
  b.box(v((outer + tea.center) / 2, tea.y + 1.52, -door), tea.center - outer, 4.95, 0.25, walnut, 'oak')
  b.box(v(outer, SUMMIT + 0.51, -center), 0.26, 1.15, span + 0.35, green, 'stone')
  b.box(v(outer, ceiling - 0.27, -center), 0.26, 0.74, span + 0.35, walnut, 'oak')
  b.box(v(outer, (SUMMIT + ceiling) / 2, -center), 0.028, height - 1, span, 0x56837a, 'pane')
  for (let k = 0; k <= 8; k++) {
    const s = lerp(door, end, k / 8)
    b.box(v(outer, (SUMMIT + ceiling) / 2, -s), 0.241, height, k % 2 === 0 ? 0.14 : 0.066, walnut, 'oak')
  }
  for (const y of [SUMMIT + 1.09, mid, mid + 0.33, tea.y, tea.y + 2.62]) {
    b.box(v(outer, y, -center), 0.285, 0.138, span, walnut, 'oak')
    b.box(v(outer, y + 0.075, -center), 0.29, 0.022, span, bronze, 'gold')
  }
}
export function teaHouse(g: Painter, paths: Paths) {
  const b = new Batch(),
    r = random(21247)
  veranda(b, r, paths)
  salon(b, r, paths)
  stairwell(b, paths)
  b.finish(g.materials, g.scene, 1, 'Nube upstairs')
}
