import { Batch, type Surface } from './geo.ts'
import { teaHouse } from './teahouse.ts'
import { passages } from './passages.ts'
import { stair } from './circuit.ts'
import { Paths, type Shop, shops, shore, back, entrance, level, banks, counterSign } from './layout.ts'
import { type RNG, v, PI, sin, cos, tint, rot, random } from './math.ts'
import { planter, shrub, hanging } from './botany.ts'
import { table, vase, flowers, cup, label, bench, framedPrint } from './furnish.ts'
import { lantern, bronze, ivory, iron, stucco, dark, deep } from './stonework.ts'
import type { Painter } from './render.ts'

const oak = 0x83441f,
  walnut = 0x532d1b,
  toffee = 0xbb7946
const glaze = [0x3a8c91, 0x1d515c, 0x16507c, 0xd57d3b, 0xeeeacb, 0x65ac97, 0xb0533a]
function retail(b: Batch, r: RNG, paths: Paths, sh: Shop, idx: number) {
  const { s, side, w, depth: d, id, color } = sh,
    F = entrance(sh),
    H = level(side, s)
  const half = w * 0.5,
    front = -side * PI * 0.5,
    door = 1.72
  const point = (u: number, y: number, inward: number) => v(side * (F + inward), H + y, -s + side * u)
  function box(
    u: number,
    y: number,
    a: number,
    width: number,
    h: number,
    depth: number,
    c: number,
    m: Surface = 'oak',
    solid = false,
  ) {
    const p = point(u, y, a)
    b.box(p, depth, h, width, c, m)
    if (solid) paths.box(p.x, -p.z, depth, width, y + h * 0.5)
  }
  function column(
    u: number,
    y: number,
    a: number,
    h: number,
    rad: number,
    c: number,
    m: Surface = 'gold',
    end = rad,
  ) {
    const p = point(u, y, a)
    b.col(p.x, p.y, p.z, h, rad, c, m, 10, end)
  }
  function pendant(u: number, a: number, y: number) {
    column(u, y + 0.19, a, 4.3 - y - 0.19, 0.015, iron)
    column(u, y + 0.025, a, 0.275, 0.361, 0xb17a47, 'gold', 0.089)
    column(u, y + 0.018, a, 0.042, 0.372, bronze)
    b.oval(point(u, y - 0.041, a), 0.165, 0.129, 0.165, 0xffb551, 'light')
  }
  function arch(u: number, rad: number, h: number, rise: number, a: number, dep: number) {
    const at = (i: number, offset: number, z: number) =>
      point(u + (rad + offset) * cos(i), h + (rise + offset) * sin(i), z)
    for (let j = 0; j < 20; j++) {
      const angle = (j * PI) / 20,
        next = ((j + 1) * PI) / 20
      const mat = j % 2 ? ivory : 0xdbceac
      b.geo('stone').quad(at(angle, 0, a), at(next, 0, a), at(next, 0.24, a), at(angle, 0.24, a), mat)
      b.geo('stone').quad(
        at(angle, 0, a),
        at(next, 0, a),
        at(next, 0, a + dep),
        at(angle, 0, a + dep),
        stucco,
      )
      const a1 = at(angle, 0.231, a + 0.045),
        a2 = at(next, 0.231, a + 0.045)
      b.geo('stone').quad(a1, a2, v(a2.x, H + 4.25, a2.z), v(a1.x, H + 4.25, a1.z), 0xb7ab8c, 1, 1, 0x948873)
      b.rod(at(angle, 0.024, a - 0.032), at(next, 0.024, a - 0.032), 0.035, 0.035, bronze, 'gold', 6, false)
      if (j % 2 === 0)
        b.rod(
          at(angle, 0.019, a - 0.02),
          at(angle, 0.235, a - 0.02),
          0.012,
          0.009,
          0x897d62,
          'stone',
          4,
          false,
        )
    }
    for (const dir of [-1, 1]) {
      box(u + dir * (rad + 0.125), h * 0.5, a + dep * 0.5, 0.259, h, dep, ivory, 'stone')
      box(u + dir * (rad + 0.125), h - 0.05, a + dep * 0.5, 0.325, 0.163, dep + 0.109, stucco, 'stone')
      box(u + dir * (rad + 0.125), 0.34, a + dep * 0.5, 0.335, 0.68, dep + 0.081, stucco, 'stone')
      box(u + dir * (rad + 0.125), 0.71, a + dep * 0.5, 0.345, 0.057, dep + 0.141, bronze, 'gold')
    }
  }
  // Interior envelope and the deep, arched shopfront.
  box(0, -0.083, d * 0.5, w, 0.201, d + 0.07, 0xb87847, 'oak')
  box(0, 4.366, d * 0.5 - 0.31, w + 0.63, 0.28, d + 1.9, 0x8a5533, 'oak')
  box(0, 2.15, d, w + 0.32, 4.4, 0.31, 0xc68e59, 'stone', true)
  for (let n = -half + 0.2; n < half; n += 0.4) box(n, 4.204, d * 0.5 - 0.31, 0.061, 0.099, d + 1.91, walnut)
  box(0, 4.014, -0.28, w + 0.32, 0.44, 0.61, walnut)
  box(0, 4.241, -0.615, w + 0.43, 0.067, 0.071, bronze, 'gold')
  arch(0, door, 2.33, 1.26, -0.407, 0.65)
  for (const dir of [-1, 1]) {
    const stairs = id === 'nube' && dir === -1
    if (stairs) {
      const a = stair.low - F
      for (const [l, r] of [
        [-0.185, a - stair.half],
        [a + stair.half, d + 0.185],
      ]) {
        box(-half, 2.13, (l + r) / 2, w * 0.024, 4.35, r - l, 0xbea681, 'stone', true)
        for (const y of [0.16, 0.95, 3.52]) box(-half + 0.16, y, (l + r) / 2, 0.09, 0.09, r - l, walnut)
      }
      box(-half, 3.64, a, 0.29, 1.35, stair.half * 2, 0xbea681, 'stone')
      for (const j of [-1, 1]) box(-half, 1.5, a + j * (stair.half + 0.045), 0.42, 3, 0.15, walnut)
      box(-half, 2.97, a, 0.46, 0.18, stair.half * 2 + 0.51, walnut)
      label(b, point(-half + 0.26, 3.43, a), 0, 13, 2.38, 0.59)
    } else box(dir * half, 2.13, d * 0.5, w * 0.024, 4.35, d + 0.37, 0xbea681, 'stone', true)
    box(dir * half, 2.08, -0.05, 0.527, 4.18, 0.97, stucco, 'stone', true)
    const rad = (half - door - 1.06) * 0.5,
      center = dir * (half + door) * 0.5
    arch(center, rad, 2.34, 0.87, -0.308, 0.51)
    box(center, 0.41, 0.018, rad * 2 + 0.03, 0.83, 0.56, color, 'stone')
    box(center, 0.856, 0.016, rad * 2 + 0.065, 0.099, 0.62, 0x955831)
    box(center, 2.12, 0.018, rad * 2 + 0.16, 2.616, 0.045, 0x829899, 'pane')
    for (let k = 0; k <= 4; k++) box(center + rad * (k / 2 - 1), 1.978, -0.094, 0.061, 2.23, 0.119, walnut)
    for (const y of [1.04, 2.57]) box(center, y, -0.107, rad * 2 + 0.04, 0.076, 0.138, walnut)
    const extent = half - door
    const mid = point(dir * (door + extent * 0.5), 0, 0)
    paths.box(mid.x, -mid.z, 0.71, extent, 4.38)
    for (const u of [dir * half, dir * (door + 0.24)]) {
      const pt = point(u, 2.42, -0.76)
      b.rod(point(u, 2.42, -0.28), pt, 0.044, 0.044, bronze, 'gold')
      lantern(b, pt, 0.72)
    }
    const corner = point(dir * (door + 0.75), 0.015, -0.9)
    planter(b, r, corner, 0.64, r.pick([0, 1, 2]))
    paths.disc(corner.x, -corner.z, 0.55, 1.33, false)
    const e = point(dir * half, 0.01, -0.84)
    planter(b, r, e, 0.69, 0)
    paths.disc(e.x, -e.z, 0.53, 1.21, false)
    hanging(b, r, point(dir * (half - 0.51), 4.53, -0.74), 1.9, 2.34, front, r.pick([4, 5, 11]))
    shrub(b, r, point(dir * (half - 0.63), 4.29, -0.718), 1.06, 3)
    if (stairs) continue
    // Counter lights and inset wall panelling.
    for (const y of [0.16, 0.83, 0.97, 3.51, 3.72])
      box(dir * (half - 0.16), y, d * 0.5, 0.093, 0.087, d, walnut)
    box(dir * (half - 0.18), 0.52, d * 0.5, 0.09, 0.77, d - 0.1, color, 'stone')
    box(dir * (half - 0.18), 3.68, d * 0.45, 0.14, 0.049, d - 0.77, 0xffb35b, 'light')
    pendant(dir * (half * 0.68), 1.76, 2.74)
    const wallYaw = side * dir > 0 ? PI : 0
    for (const offset of [1.16, d - 1.98]) {
      const stamp = offset === 1.16 ? (dir < 0 ? idx : 5) : dir < 0 ? 5 : idx
      framedPrint(b, point(dir * (half - 0.31), 2.23, offset), wallYaw, stamp, offset === 1.16 ? 1.39 : 1.72)
    }
  }
  // The eave projects 1.26 m. Mount the fascia in front of its rafters.
  box(0, 4.03, -1.01, 3.88, 0.39, 0.84, walnut)
  label(b, point(0, 3.93, -1.54), front, idx, 3.95, 0.928)
  // A projecting, double-sided trade sign, readable along the path.
  const bracket = -side * (half - 1.21)
  box(bracket, 3.47, -1.5, 0.099, 0.105, 3.02, iron, 'gold')
  for (const a of [-1.53, -2.79]) column(bracket, 2.89, a, 0.55, 0.018, bronze)
  b.box(point(bracket, 2.927, -2.16), 1.983, 0.685, 0.097, color, 'oak')
  for (const dir of [-1, 1]) {
    const q = point(bracket, 2.927, -2.16)
    q.z += dir * 0.054
    label(b, q, dir === 1 ? 0 : PI, idx, 1.907, 0.622, false)
  }

  // A long service counter leaves room to walk around either end.
  const counter = d - 2.02,
    cw = w * 0.55
  box(0, 0.548, counter, cw, 1.045, 1.03, color, 'stone', true)
  const service = point(0, 0, counter + 0.99)
  paths.box(service.x, -service.z, 2.02, cw, 1.15, false)
  box(0, 1.106, counter, cw + 0.142, 0.129, 1.21, 0xd69a60, 'oak')
  for (const h of [0.098, 0.966]) box(0, h, counter - 0.53, cw + 0.04, 0.061, 0.091, bronze, 'gold')
  for (let n = -cw * 0.5 + 0.099; n < cw * 0.5; n += 0.185)
    box(n, 0.54, counter - 0.532, 0.062, 0.786, 0.044, tint(color, 1.16), 'stone')
  for (const dir of [-1, 1]) {
    const q = point(dir * cw * 0.32, 0.55, counter - 0.566)
    b.ring(q, 0.218, 0.014, bronze, 'gold', rot(0, 0, PI * 0.5), 28)
    b.box(q, 0.035, 0.24, 0.24, bronze, 'gold', rot(PI * 0.25))
    b.box(point(dir * cw * 0.32, 0.55, counter - 0.589), 0.015, 0.177, 0.177, color, 'stone', rot(PI * 0.25))
  }
  const spot = point(0, 0, counter - 0.923)
  paths.spots.push({ x: spot.x, s: -spot.z, radius: 2.29, label: sh.action, shop: sh, kind: 'shop' })
  // Reserve a clear bay for the entire framed nameplate, even in the
  // narrower bookshop. Keep the pendant shades outside the same opening.
  const board = counterSign(sh)
  const rackInside = board.width * 0.5 + 0.36
  const rackOutside = half - 0.34
  for (const dir of [-1, 0, 1]) pendant(dir * (rackInside + 0.08), counter - 0.17, dir === 0 ? 3.26 : 2.65)
  const merchandise = (u: number, h: number, a: number, scale: number, kind = id) => {
    const p = point(u, h, a)
    if (kind === 'atlas') {
      const colors = [0x264752, 0x542a26, 0x354735, 0x983f2b, 0x2a393d, 0xc78738, 0x68413a, 0x255553]
      const ht = scale * r(0.27, 0.39),
        width = 0.104 * scale
      box(u, h + ht * 0.5, a, width, ht, 0.225 * scale, r.pick(colors))
      box(u, h + ht * 0.74, a - 0.115 * scale, width * 0.77, 0.018, 0.009, 0xe5bd6f, 'gold')
      box(u, h + ht * 0.24, a - 0.115 * scale, width * 0.85, 0.01, 0.009, 0xe5bd6f, 'gold')
    } else if (kind === 'azul') {
      vase(b, p, r(0.27, 0.395) * scale, r.pick(glaze), r.pick([0, 1, 2]))
    } else if (kind === 'sol') {
      b.oval(
        point(u, h + 0.065 * scale, a),
        0.13 * scale,
        0.08 * scale,
        0.184 * scale,
        r.pick([0xe9a355, 0xedbf74, 0xcb7836]),
        'flat',
        r(-0.29, 0.29),
        9,
        0.64,
      )
      for (let i = -1; i <= 1; i++)
        b.oval(
          point(u + i * 0.072 * scale, h + 0.134 * scale, a),
          0.088 * scale,
          0.008 * scale,
          0.017 * scale,
          0xf7cc82,
          'flat',
          -0.23,
          6,
        )
    } else {
      const rad = scale * r(0.065, 0.124),
        height = r(0.19, 0.31) * scale
      b.col(
        p.x,
        p.y,
        p.z,
        height,
        rad,
        r.pick(id === 'nube' ? glaze : [0x742e19, 0x844927, 0xf5d298, 0x51392d]),
        'gold',
        10,
      )
      b.col(p.x, p.y + height, p.z, 0.036, rad * 1.09, bronze, 'gold', 10)
      box(u, h + height * 0.54, a - rad, 0.107, 0.079, 0.014, ivory, 'flat')
    }
  }
  // The shelving is also visible through the two street windows.
  const rows = id === 'atlas' ? 6 : 4
  const shelves = (u: number, a: number, span: number, count: number, y0: number, scale: number) => {
    box(u, y0 + count * 0.235, a + 0.213, span, count * 0.47, 0.121, walnut)
    const stand = point(u, 0, a)
    paths.box(stand.x, -stand.z, 0.493, span + 0.082, y0 + count * 0.47)
    for (const dir of [-1, 1])
      box(u + dir * span * 0.5, y0 + count * 0.235, a, 0.084, count * 0.47, 0.456, oak)
    for (let j = 0; j <= count; j++) {
      const y = y0 + j * 0.471
      box(u, y, a, span, 0.066, 0.433, toffee)
      if (j === count) continue
      if (j % 2 === 0) box(u, y + 0.419, a - 0.116, span * 0.91, 0.029, 0.038, 0xffb35a, 'light')
      const gap = (id === 'atlas' ? 0.124 : id === 'sol' ? 0.395 : id === 'azul' ? 0.43 : 0.3) * scale
      for (let k = -span * 0.5 + gap * 0.66; k < span * 0.5 - gap * 0.49; k += gap) {
        if (r() > 0.088) merchandise(u + k, y + 0.038, a, scale)
      }
    }
  }
  for (const dir of [-1, 1]) {
    shelves(
      dir * (rackInside + rackOutside) * 0.5,
      d - 0.42,
      rackOutside - rackInside,
      rows,
      id === 'atlas' ? 0.236 : 0.75,
      1.05,
    )
    box(dir * half * 0.62, 0.48, 0.42, half * 0.51, 0.9, 0.51, walnut, 'oak', true)
    for (let j = -2; j <= 2; j++) merchandise(dir * half * 0.62 + j * 0.38, 0.953, 0.399, 1.01)
    const pl = point(dir * (half - 0.87), 0.022, d - 0.99)
    planter(b, r, pl, 0.53, 2)
    paths.disc(pl.x, -pl.z, 0.536, 1.9)
  }
  // A shallow wooden mounting block brings the board forward so its edges
  // are still visible when approaching from either end of the counter.
  box(0, board.y, d - 0.29, board.width - 0.08, 0.84, 0.28, walnut)
  const sign = point(0, board.y, board.depth)
  label(b, sign, front, [0, 8, 9, 11, 10][idx], board.width, board.height)
  for (let j = -2; j <= 2; j++)
    merchandise(j * (id === 'atlas' ? 0.124 : 0.415) - 0.363, 1.183, counter - 0.16, 1.05)
  // A sample of the same local find you take away from each counter.
  const frontEdge = counter - 0.327
  if (id === 'atlas') {
    box(1.01, 1.187, frontEdge, 0.691, 0.029, 0.405, 0x285858)
    for (const d of [-1, 1]) {
      box(1.01 + 0.162 * d, 1.215, frontEdge, 0.315, 0.027, 0.38, 0xf5ddac, 'flat')
      box(1.01 + 0.162 * d, 1.232, frontEdge, 0.29, 0.004, 0.332, 0xeac786, 'flat')
      for (let j = 0; j < 6; j++)
        box(
          1.01 + 0.173 * d,
          1.235,
          frontEdge + 0.036 * j - 0.1,
          0.143 + 0.043 * cos(j),
          0.003,
          0.008,
          0x7e7146,
          'flat',
        )
    }
    const river = Array.from({ length: 28 }, (_, i) =>
      point(1.01 + i * 0.022 - 0.308, 1.238, frontEdge + sin(i * 0.48) * 0.088),
    )
    b.tube(river, 0.012, 0x237e7f, 'flat', 5)
  } else if (id === 'azul') {
    column(1.1, 1.17, frontEdge, 0.051, 0.176, bronze)
    const blue = 0x2aa2a4
    b.oval(point(1.1, 1.31, frontEdge), 0.091, 0.088, 0.132, blue, 'gold', 0, 13)
    b.oval(point(1.197, 1.393, frontEdge), 0.068, 0.071, 0.067, blue, 'gold', 0, 12)
    b.rod(point(1.244, 1.389, frontEdge), point(1.326, 1.378, frontEdge), 0.026, 0.002, bronze, 'gold')
    for (const dir of [-1, 1]) {
      b.oval(point(1.222, 1.416, frontEdge + dir * 0.061), 0.011, 0.011, 0.011, iron, 'gold', 0, 8)
      b.geo('gold').tri(
        point(0.974, 1.298, frontEdge),
        point(0.841, 1.346, frontEdge + dir * 0.089),
        point(1.067, 1.367, frontEdge + dir * 0.042),
        blue,
      )
      b.geo('gold').tri(
        point(0.999, 1.291, frontEdge),
        point(0.961, 1.471, frontEdge + dir * 0.241),
        point(1.152, 1.341, frontEdge + dir * 0.052),
        0x196b81,
      )
    }
  } else if (id === 'sol') {
    column(1.06, 1.175, frontEdge, 0.029, 0.217, ivory, 'flat')
    b.oval(point(1.06, 1.253, frontEdge), 0.165, 0.061, 0.158, 0xd88e37, 'flat', 0, 14)
    const icing = Array.from({ length: 54 }, (_, i) => {
      const rad = 0.00253 * i,
        theta = i * 0.334
      return point(1.06 + sin(theta) * rad, 1.316 - 0.026 * (i / 54) ** 2, frontEdge + cos(theta) * rad)
    })
    b.tube(icing, 0.012, 0xf9cf81, 'flat', 6)
  } else {
    const tea = id === 'nube'
    cup(b, point(1.13, 1.178, frontEdge), 1.37, tea ? 0x95c4a1 : ivory, tea)
    if (tea) {
      const a = counter + 0.094
      b.oval(point(0.92, 1.318, a), 0.178, 0.147, 0.178, 0x729e8a, 'gold', 0, 16)
      column(0.92, 1.435, a, 0.031, 0.11, bronze, 'gold', 0.081)
      b.oval(point(0.92, 1.484, a), 0.036, 0.025, 0.036, bronze, 'gold', 0, 10)
      b.ring(point(1.117, 1.348, a), 0.104, 0.017, 0x729e8a, 'gold', rot(0, 0, PI / 2), 16)
      b.tube(
        [point(0.798, 1.277, a), point(0.725, 1.343, a), point(0.674, 1.453, a), point(0.622, 1.462, a)],
        0.047,
        0x729e8a,
        'gold',
        8,
        0.025,
      )
    }
  }
  flowers(b, r, point(-cw * 0.39, 1.178, counter - 0.19), 0.34)
  if (id === 'atlas') {
    for (let i = 0; i < 5; i++)
      box(1.92, 1.234 + i * 0.072, counter, 0.47, 0.065, 0.32, r.pick([ivory, toffee, deep, 0x822722]))
    // Brass desk globe.
    b.oval(point(-1.19, 1.526, counter), 0.269, 0.269, 0.269, 0x427d77, 'gold', 0, 18)
    b.ring(point(-1.19, 1.526, counter), 0.286, 0.014, bronze, 'gold', rot(0, 0, 1.18), 24)
    column(-1.19, 1.18, counter, 0.13, 0.17, bronze, 'gold', 0.06)
  } else if (id === 'lirio') {
    box(2.17, 1.48, counter, 0.932, 0.606, 0.561, 0x294e4b, 'gold')
    box(2.17, 1.587, counter - 0.28, 0.949, 0.177, 0.127, bronze, 'gold')
    for (const u of [1.9, 2.17, 2.44]) {
      const dial = point(u, 1.588, counter - 0.354)
      b.oval(dial, 0.013, 0.057, 0.057, 0xf2e3bb, 'flat', 0, 12)
      b.ring(dial, 0.06, 0.009, bronze, 'gold', rot(0, 0, PI / 2))
      b.rod(
        point(u, 1.588, counter - 0.369),
        point(u + 0.016, 1.624, counter - 0.369),
        0.004,
        0.005,
        walnut,
        'flat',
        4,
      )
    }
    box(2.17, 1.788, counter, 0.961, 0.043, 0.581, bronze, 'gold')
    for (const j of [-1, 0, 1]) cup(b, point(2.17 + 0.265 * j, 1.81, counter), 0.88)
    for (const x of [1.94, 2.36]) {
      column(x, 1.399, counter - 0.348, 0.135, 0.08, dark)
      cup(b, point(x, 1.178, counter - 0.382), 0.81)
    }
  } else if (id === 'nube' || id === 'azul') vase(b, point(2.081, 1.178, counter), 0.68, r.pick(glaze), 0)
  else {
    box(2.19, 1.42, counter, 1.39, 0.049, 0.882, oak)
    for (let j = 0; j < 3; j++) merchandise(1.74 + 0.45 * j, 1.46, counter, 1.08)
  }
  if (id === 'lirio' || id === 'nube' || id === 'sol') {
    for (const dir of id === 'nube' ? [1] : [-1, 1])
      table(b, r, paths, point((half - 1.64) * dir, 0.024, 2.36), false, PI / 2, color)
  } else {
    for (const dir of [-1, 1]) {
      const u = dir * (half - 1.04)
      box(u, 0.457, 2.33, 1.02, 0.87, 1.656, toffee, 'oak', true)
      for (const j of [-1, 0, 1]) merchandise(u, 0.9, 2.36 + j * 0.49, 1.28)
      if (id === 'atlas') shelves(dir * (half - 1.02), 2.796, 1.53, 3, 0.89, 1)
    }
  }
  // Woven runner, brass-edged and inlaid.
  box(0, 0.026, 1.72, 2.22, 0.014, 3.18, color, 'cloth')
  for (const i of [-1, 1]) {
    box(i * 1.014, 0.036, 1.72, 0.038, 0.009, 3.13, bronze, 'flat')
    box(0, 0.036, 1.72 + i * 1.47, 2.13, 0.009, 0.048, bronze, 'flat')
  }
  b.box(point(0, 0.039, 1.74), 0.82, 0.008, 0.82, bronze, 'flat', PI / 4)
  b.box(point(0, 0.044, 1.74), 0.73, 0.008, 0.73, tint(color, 0.85), 'flat', PI / 4)
  b.ring(point(0, 0.05, 1.74), 0.266, 0.018, bronze, 'flat', 0, 30)
}
export function markets(g: Painter, paths: Paths) {
  passages(g, paths)
  teaHouse(g, paths)
  const interiors = random(174)
  shops.forEach((sh, i) => {
    const b = new Batch()
    retail(b, interiors, paths, sh, i)
    b.finish(g.materials, g.scene, 1, sh.name)
  })
  // Preserve the outdoor furnishing sequence when tables move between floors.
  const r = random(3889764746)
  for (const side of banks) {
    const b = new Batch()
    // Public seating under parasols, with a generous through route behind it.
    for (const s of side === -1 ? [9.45, 15.86, 19.66] : [1.71, 8.46, 12.1, 62.08, 68.11]) {
      const x = side * (shore(side, s) + 1.77)
      table(b, r, paths, v(x, level(side, s), -s), true, 0, side === 1 ? 0xa2532d : deep, true)
    }
    for (const s of side === 1 ? [-23.32, -5.7, 13.37, 71.24] : [-24.66, 2.31, 22.37, 63.51, 69.71]) {
      const p = v(side * (back(side, s) - 1.49), level(side, s), -s)
      bench(b, paths, p, -side * PI * 0.5)
      for (const j of [-1, 1]) {
        const q = p.clone().add(v(0, 0, j * 1.59))
        planter(b, r, q, 0.57, j === 1 ? 1 : 0)
        paths.disc(q.x, -q.z, 0.48)
      }
    }
    b.finish(g.materials, g.scene, 1, 'Pavement café')
  }
}
