import { Batch, type Surface } from './geo.ts'
import { type RNG, PI, v, cos, sin, tint, lerp, random } from './math.ts'
import { back, level, banks, shops, entrance, type Side } from './layout.ts'
import { cascade, galleryHeight, tea } from './circuit.ts'
import { climbs, flightLevel, ridge } from './trails.ts'
import { excavate, clearTrails, rockX } from './terrain.ts'
import { tree, hanging, rosette, shrub, clearRooms } from './botany.ts'
import { rail, ivory, stucco, deep, bronze, iron } from './stonework.ts'
import type { Painter } from './render.ts'

// Buildings need an intact rim, roof and balustrade. Fit the whole
// footprint behind the uphill rail and only prune overhanging plants.
const plants: Surface[] = ['leaf', 'bark', 'moss']
function villageTip(s: number, y: number, extent: number, tip: number) {
  if (s - extent > ridge.turn + ridge.half || y + 5 < flightLevel(climbs.lower, s - extent)) return tip
  const lane = y > climbs.bend[0].to ? ridge.returnX : ridge.entry
  return lane + ridge.half + 0.87
}

// Elliptical galleries are built from a revolved section.
// The frontmost part of the terrace lies at radius "tip" from midriver.
function pavilion(
  b: Batch,
  r: RNG,
  side: Side,
  s: number,
  y: number,
  tip: number,
  extent: number,
  depth: number,
  style: number,
  rich: boolean,
) {
  const h = rich ? r(3.12, 3.89) : r(2.83, 3.57)
  const wall = tip + depth,
    arc = PI * 0.58,
    n = rich ? 32 : 22
  const pt = (a: number, dy: number, d = 0) =>
    v(side * (wall - (depth + d) * cos(a)), y + dy, -s + (extent + d) * sin(a))
  const coating = r.pick([0xe6dfc8, 0xded6c5, 0xe7e5da, 0xd9d0b1])
  function band(lo: number, hi: number, r0: number, r1: number, c: number, m: Surface = 'stone', top = c) {
    b.geo(m).grid(n, 1, (u, t) => ({
      p: pt(lerp(-arc, arc, u), lerp(lo, hi, t), lerp(r0, r1, t)),
      c: t ? top : c,
    }))
    // The upper paths can look behind a gallery where the rock recedes.
    // Close the chord between its ends, following each change of radius.
    b.geo(m === 'window' ? 'wall' : m).quad(
      pt(-arc, lo, r0),
      pt(arc, lo, r0),
      pt(arc, hi, r1),
      pt(-arc, hi, r1),
      c,
      1,
      1,
      top,
    )
  }
  function soffit(dy: number, radius: number, c: number, m: Surface) {
    const origin = v(side * wall, y + dy, -s)
    for (let i = 0; i < n; i++) {
      const a = lerp(-arc, arc, i / n),
        a1 = lerp(-arc, arc, (i + 1) / n)
      b.geo(m).tri(origin, pt(a, dy, radius), pt(a1, dy, radius), tint(c, 0.58), c, c)
    }
    b.geo(m).tri(origin, pt(arc, dy, radius), pt(-arc, dy, radius), tint(c, 0.58), c, c)
  }
  // Limestone deck, soffit and a continuous oxidised-brass reveal.
  const bands: [number, number, number, number, number, Surface][] = [
    [-1.14, -0.69, -1.32, -0.34, 0xab9f82, 'stone'],
    [-0.69, -0.58, -0.34, -0.08, stucco, 'stone'],
    [-0.58, -0.44, -0.08, 0.012, deep, 'flat'],
    [-0.44, -0.39, 0.02, 0.031, bronze, 'gold'],
    [-0.44, 0.024, 0.012, 0.02, coating, 'stone'],
    [0.024, 0.075, 0.02, -0.065, ivory, 'stone'],
  ]
  for (const part of bands) band(...part)
  soffit(-1.14, -1.32, 0x86704e, 'stone')
  soffit(0.075, -0.062, 0x998265, 'stone')
  // A recessed core and three sweeping stone ribs carry the floor back into
  // the wall. Keep sufficient clearance above each public stair flight.
  const onPath = s > -32 && s < 77
  const reach = Math.max(3.2, side * rockX(side, s, y) - wall + 2.4)
  b.box(v(side * (wall + reach * 0.5), y - 0.78, -s), reach + 2.2, 0.77, extent * 1.43, 0x928670, 'wall')
  for (const a of [-0.8, 0, 0.8]) {
    const start = pt(a, -0.79, -0.91)
    const aboveTea = side === 1 && Math.abs(-start.z - tea.s) < tea.half + 0.5 && y > tea.y
    let floor = aboveTea ? tea.y + 4.55 : onPath ? level(side, -start.z) + 4.46 : y - 6.8
    // Terminate the ribs above Cascade Bridge's approaches instead of
    // cutting through the stone and the brass trim halfway down a rib.
    if (Math.abs(-start.z - cascade.s) < cascade.half + 1.3)
      floor = Math.max(floor, galleryHeight(start.x, -start.z) + 5.24)
    const drop = Math.min(5.46, start.y - floor)
    if (drop < 0.53) continue
    const end =
      side *
      Math.max(
        onPath ? back(side, -start.z) + 0.32 : tip + 4,
        side * rockX(side, -start.z, start.y - drop) + 0.63,
      )
    const width = rich ? 0.61 : 0.47
    const profile = (t: number, d: number, layer: number) => {
      const x = lerp(start.x, end, sin(t * PI * 0.5)) + side * d
      const y = start.y - drop * (1 - cos(t * PI * 0.5))
      return v(x, y + d, start.z + layer * width * 0.5)
    }
    for (const k of [-1, 1])
      b.geo('stone').grid(11, 1, (u, t) => ({ p: profile(u, t * 0.91, k), c: t ? 0x9b9075 : 0xb9ae94 }))
    b.geo('stone').grid(11, 1, (u, t) => ({ p: profile(u, 0, t * 2 - 1), c: 0xd2c7b2 }))
    b.tube(
      Array.from({ length: 12 }, (_, i) => profile(i / 11, -0.034, 0)),
      0.045,
      bronze,
      'gold',
      5,
    )
  }
  const points = Array.from({ length: n + 1 }, (_, i) =>
    pt(lerp(-arc + 0.032, arc - 0.032, i / n), 0.075, -0.14),
  )
  rail(b, points, 0.98, rich ? 1.6 : 2, false)
  const inset = rich ? -1.72 : -1.22
  const edge = style === 1 ? -0.79 : inset + 0.42
  band(0.07, 0.44, inset, inset - 0.05, 0x876f51, 'oak')
  band(0.44, 0.58, inset - 0.04, inset - 0.09, deep, 'gold')
  band(0.58, h - 0.56, inset - 0.12, inset - 0.12, 0x244145, 'window', 0x518997)
  band(h - 0.56, h - 0.49, inset - 0.094, inset - 0.094, iron, 'gold')
  band(h - 0.49, h - 0.16, inset - 0.12, inset - 0.12, 0x2f4848, 'window', 0x3a565b)
  // Behind the panes, a few individual rooms catch the light.
  const cols = rich ? 16 : 11
  for (let i = 0; i < cols; i++) {
    const a = lerp(-arc, arc, i / cols),
      a1 = lerp(-arc, arc, (i + 1) / cols)
    const post = i % 4 === 0
    const x = pt(a, 0.14, inset - 0.028)
    b.col(x.x, x.y, x.z, h - 0.27, post ? 0.129 : 0.047, post ? 0x724728 : iron, post ? 'oak' : 'gold', 6)
    if (r() < 0.39) {
      b.geo('window').quad(
        pt(a, 0.59, inset - 0.031),
        pt(a1, 0.59, inset - 0.031),
        pt(a1, h - 0.68, inset - 0.031),
        pt(a, h - 0.68, inset - 0.031),
        0x774421,
        1,
        1,
        0xffac54,
      )
      const l = pt((a + a1) / 2, h - 0.89, inset)
      b.col(l.x, l.y, l.z, 0.22, 0.103, 0xffbe68, 'light', 8, 0.06)
      b.col(l.x, l.y + 0.21, l.z, 0.56, 0.014, iron, 'gold', 5)
    }
  }
  if (style === 1) {
    band(h - 0.16, h - 0.15, inset - 0.12, inset + 0.24, deep)
    band(h - 0.15, h + 0.09, inset + 0.24, inset + 0.98, coating, 'stone')
    band(h + 0.09, h + 0.44, inset + 0.98, inset + 0.99, coating)
    band(h + 0.44, h + 0.73, inset + 0.99, inset + 0.7, 0xf1eee3)
    band(h + 0.73, h + 1.17, inset + 0.7, inset - 0.16, coating)
    soffit(h + 1.17, inset - 0.16, deep, 'stone')
  } else {
    band(h - 0.16, h - 0.19, inset - 0.12, inset + 0.05, deep)
    band(h - 0.19, h - 0.07, inset + 0.05, edge, 0x643c20, 'oak')
    band(h - 0.06, h + 0.16, edge, edge + 0.28, deep)
    band(h + 0.16, h + 0.28, edge + 0.28, edge + 0.31, 0xca9e57, 'gold')
    band(h + 0.28, h + 0.67, edge + 0.31, edge + 0.21, coating)
    soffit(h + 0.67, edge + 0.21, deep, 'stone')
  }
  if (rich) {
    for (let j = -5; j <= 5; j++) {
      const a = j * 0.268,
        l = pt(a, h - 0.29, inset + 0.12)
      b.rod(l, pt(a, h - 0.29, edge), 0.039, 0.039, 0xffac4d, 'light', 4, false)
    }
  }
  for (let i = 0; i < (rich ? 24 : 12); i++) {
    const a = r(-1.63, 1.63),
      p = pt(a, 0.03, -0.17)
    const size = r(0.53, 1.55)
    shrub(b, r, p, size, r.pick([0, 2, 3, 3, 5, 13]), rich ? 5 : 3)
    if (r() < 0.69)
      hanging(
        b,
        r,
        pt(a, 0.16, 0.13),
        r(0.7, 2.89),
        r(0.71, 3.4),
        -side * (PI * 0.5 - a),
        r.pick([4, 4, 12, 5]),
      )
    if (i % 2 === 0) {
      const top = pt(a, h + 0.52, edge - 0.21)
      shrub(b, r, top, r(0.85, 2.1), r.pick([0, 2, 3]), 4)
      if (i % 4 === 0)
        hanging(b, r, pt(a, h + 0.6, edge + 0.38), r(0.9, 2.6), r(0.6, 2.4), -side * (PI * 0.5 - a))
    }
  }
  if (rich) {
    for (let j = 0; j < 3; j++)
      tree(b, r, pt(r(-1.24, 1.24), h + 0.52, edge - 1.3), r(2.3, 4.3), 0, -side * 0.12)
    for (const sign of [-1, 1]) {
      const a = r(0.34, 1.2) * sign
      rosette(b, r, pt(a, 0.155, -0.49), 1.25, 9, 7)
    }
  }
}
export function galleries(g: Painter) {
  let r = random(4315)
  for (const side of banks) {
    let b = new Batch()
    for (const sh of shops.filter((s) => s.side === side)) {
      if (sh.id === 'nube') continue // The tea room has its own walkable gallery.
      const y = level(side, sh.s) + 5.47
      pavilion(b, r, side, sh.s, y, entrance(sh) - r(3.4, 4.5), sh.w * 0.59, 7.4, r.pick([0, 1]), true)
    }
    clearTrails(b, plants)
    clearRooms(b)
    b.finish(g.materials, g.scene, 1, 'Garden terrace')
    // Keep the original eastern skyline independent of the replaced tea pavilion.
    if (side === 1) r = random(4189351340)
    const layouts =
      side < 0
        ? [
            [-24, 12, 13, 6.8],
            [-11, 22, 14.2, 6],
            [6, 20.9, 12.7, 8.1],
            [13, 31, 16.6, 5.6],
            [23, 13, 13.8, 5.13],
            [31, 20.8, 12, 5.5],
            [38, 29, 15.9, 6.5],
            [47, 39, 19.8, 6],
            [55, 28.8, 13.6, 6.9],
            [65, 37.7, 14.9, 7.6],
          ]
        : [
            [-19, 12, 14.1, 7.7],
            [-8, 19.1, 12.5, 6.6],
            [5, 16.8, 12.8, 6.2],
            [8, 28.7, 17.9, 7.1],
            [18, 22.1, 15.3, 7.4],
            [26, 16.2, 11, 6.7],
            [32, 32.6, 16, 5.8],
            [48, 27.5, 12.8, 6.4],
            [51, 40, 16.5, 8.5],
            [60, 35.7, 13.7, 6.4],
            [71, 41.5, 17.2, 5.8],
          ]
    let index = 0
    for (const [s, y, tip, extent] of layouts) {
      pavilion(b, r, side, s, y, tip, extent, r(6.9, 9.5), index % 3, y < 21)
      if (++index % 4 === 0) {
        clearTrails(b, plants)
        clearRooms(b)
        b.finish(g.materials, g.scene, 1, 'Cliff houses')
      }
    }
    clearTrails(b, plants)
    clearRooms(b)
    b.finish(g.materials, g.scene, 1, 'Cliff houses')
    for (const dir of [-1, 1]) {
      b = new Batch()
      for (let j = 0; j < 8; j++) {
        const s = (dir === 1 ? 85 : -40) + dir * r(0, 46),
          y = r(7, 42)
        const cliff = rockX(side, s, y)
        const tip = cliff * side - r(2, 5)
        if (dir > 0 && s < 92 && side > 0) continue
        const extent = r(3.8, 6.1)
        const front = dir > 0 ? villageTip(s, y, extent, tip) : tip
        pavilion(b, r, side, s, y, front, extent, 6.5, j % 3, false)
      }
      if (dir > 0) excavate(b, true, plants)
      b.finish(g.materials, g.scene, 0, 'Upper village')
    }
  }
  // Distant crossings beyond the public paths.
  r = random(2193125616)
  for (const [s, y] of [
    [120, 27.5],
    [-73, 23.9],
  ]) {
    const b = new Batch(),
      L = rockX(-1, s, y) - 9,
      R = rockX(1, s, y) + 9
    const pos = (t: number, h: number, z = 0) => v(lerp(L, R, t), y + sin(t * PI) * 1.3 + h, -s + z)
    const line = []
    for (let k = 0; k < 26; k++) {
      const a = k / 26,
        z = (k + 1) / 26,
        d = (f: number) => -1 - Math.pow(2 * f - 1, 4) * 4.6
      b.geo('stone').quad(pos(a, d(a)), pos(z, d(z)), pos(z, 0), pos(a, 0), 0xbab39a)
      b.beam(pos(a, -0.46), pos(z, -0.46), 2.3, 0.86, 0xc8c1a8, 'stone')
      line.push(pos(a, 0, 1))
      if (k % 6 === 0) shrub(b, r, pos(a, -0.29, 1.13), 1.7, 0, 5)
    }
    rail(b, line, 1.1, 1.9, false)
    b.finish(g.materials, g.scene, 0, 'Far bridge')
  }
}
