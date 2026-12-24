import { Batch } from './geo.ts'
import { entrance, shopAt, level } from './layout.ts'
import { type V, type RNG, v, sin, cos, PI, TAU, tint, lerp } from './math.ts'
import { tileUV } from './atlas.ts'

const tiles = Array.from({ length: 16 }, (_, i) => tileUV(i, 4, 4, 0.0019))
const tints = [0xa3bc90, 0xe1e6bf, 0xb6c58d, 0xdcefc8, 0xfff2ce, 0xe6e5b0, 0xafd8be]
export function sprig(b: Batch, base: V, dir: V, width: V, tile: number, c = 0xffffff, ao = 0.67) {
  const [u, w, U, W] = tiles[tile]
  const a = base.clone().addScaledVector(width, -0.5),
    e = a.clone().add(width)
  b.geo('leaf').quad(a, e, e.clone().add(dir), a.clone().add(dir), tint(c, ao), U, W, c, u, w)
}
export function shrub(b: Batch, r: RNG, p: V, size: number, style = 0, many = 6, color = r.pick(tints)) {
  const start = r(0, 6.28)
  for (let i = 0; i < many; i++) {
    const a = start + i * 2.4,
      radius = r(0.12, 0.49) * size,
      l = r(0.61, 1.15) * size
    const base = p.clone().add(v(sin(a) * radius * 0.34, r(-0.05, 0.11) * size, cos(a) * radius * 0.34))
    const wid = l * r(0.84, 1.43)
    sprig(
      b,
      base,
      v(radius * sin(a), l, cos(a) * radius),
      v(wid * cos(a), r(-0.14, 0.14) * l, -wid * sin(a)),
      style,
      tint(color, r(0.76, 1.09)),
      0.48,
    )
  }
}
export function hanging(
  b: Batch,
  r: RNG,
  p: V,
  w: number,
  len: number,
  yaw: number,
  style = 4,
  thickness = 2,
) {
  for (let i = 0; i < thickness; i++) {
    const a = yaw + r(-0.22, 0.22),
      k = r(0.48, 1.06) * w,
      h = r(0.76, 1.17) * len
    const shift = r(-0.21, 0.21) * w
    const top = p
      .clone()
      .add(v(sin(a) * 0.062 + cos(a) * shift, r(-0.07, 0.07), cos(a) * 0.062 - sin(a) * shift))
    const down = v(sin(a) * r(0.06, 0.26), -h, cos(a) * r(0.06, 0.26))
    const [u, y, U, Y] = tiles[style]
    const left = top.clone().add(v(-cos(a) * k * 0.5, 0, sin(a) * k * 0.5)),
      right = top.clone().multiplyScalar(2).sub(left)
    const c = r.pick(tints)
    b.geo('leaf').quad(
      left.clone().add(down),
      right.clone().add(down),
      right,
      left,
      tint(c, 0.85),
      U,
      Y,
      c,
      u,
      y,
    )
  }
}
export function rosette(b: Batch, r: RNG, p: V, size: number, style = 8, n = 11) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r(-0.2, 0.2),
      h = lerp(0.17, 0.95, i / n),
      l = size * r(0.61, 1.16),
      out = l * Math.sqrt(1 - h * h)
    const w = (style === 7 ? 0.42 : style === 9 ? 0.48 : r(0.21, 0.38)) * l
    const base = p.clone().add(v(sin(a) * 0.03, 0, cos(a) * 0.03))
    const dir = v(out * sin(a), h * l, cos(a) * out)
    const right = v(cos(a) * w, r(-0.31, 0.31) * w, -sin(a) * w)
    const [u, y, U, Y] = tiles[style]
    const c = tint(r.pick(tints), lerp(0.74, 1.1, i / n))
    const bend = l * r(0.17, 0.315) * (1 - h * 0.58)
    const g = b.geo('leaf')
    const k = g.count
    for (let j = 0; j <= 4; j++) {
      const f = j / 4
      const q = base.clone().addScaledVector(dir, f)
      q.y += sin(f * PI) * bend
      const norm = v(
        sin(a) * (h + cos(PI * f) * bend),
        -out / l,
        cos(a) * (h + cos(PI * f) * bend),
      ).normalize()
      const col = tint(c, 0.56 + 0.44 * f)
      g.add(q.clone().addScaledVector(right, -0.5), norm, col, u, lerp(y, Y, f))
      g.add(q.clone().addScaledVector(right, 0.5), norm, col, U, lerp(y, Y, f))
      if (j !== 4) g.face(k + j * 2, k + j * 2 + 1, k + j * 2 + 3, k + j * 2 + 2)
    }
  }
}
export function tree(b: Batch, r: RNG, p: V, height: number, detail = 1, lean = 0) {
  const a = r(0, TAU),
    radius = height * r(0.028, 0.058),
    tintTree = r.pick([0x594831, 0x755535, 0x665538, 0x6c624a])
  const bend = v(r(-0.075, 0.075) + lean, 0, r(-0.07, 0.07)).multiplyScalar(height)
  const origin = p.clone(),
    trunk = [origin]
  for (let j = 1; j <= 4; j++) {
    const f = j / 4,
      top = p.clone().addScaledVector(bend, f)
    top.x += sin(a + f * 3) * height * 0.06
    top.z += cos(a + f * 3) * height * 0.05
    top.y += height * 0.73 * f
    b.rod(
      trunk[j - 1],
      top,
      radius * (1.26 - 0.21 * (j - 1)),
      radius * (1.26 - 0.21 * j),
      tintTree,
      'bark',
      detail === 2 ? 10 : 6,
      false,
    )
    trunk.push(top)
  }
  if (detail === 2) {
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4
      b.rod(
        p.clone().add(v(sin(a) * radius * 2.2, 0, cos(a) * radius * 2.2)),
        trunk[1],
        radius * 0.47,
        radius * 0.56,
        tintTree,
        'bark',
        6,
        false,
      )
    }
  }
  const count = detail === 2 ? 12 : detail ? 7 : 4
  for (let j = 0; j < count; j++) {
    const k = j / count,
      angle = a + j * 2.4,
      span = (1 - 0.66 * k) * height * r(0.29, 0.52)
    const from = trunk[2 + Math.floor(k * 3)]
    const to = trunk[4]
      .clone()
      .add(v(sin(angle) * span, (k * 0.22 + r(-0.23, 0.06)) * height, cos(angle) * span))
    const knee = from
      .clone()
      .lerp(to, 0.56)
      .add(v(0, -height * 0.067, 0))
    if (detail) {
      b.rod(from, knee, radius * 0.58, radius * 0.32, tintTree, 'bark', 6, false)
      b.rod(knee, to, radius * 0.32, 0.009, tintTree, 'bark', 5, false)
    } else b.rod(from, to, radius * 0.52, 0.025, tintTree, 'bark', 4, false)
    const size = r(0.31, 0.54) * height
    shrub(
      b,
      r,
      to.clone().add(v(0, -size * 0.25, 0)),
      size,
      r.pick([0, 2, 3]),
      detail === 2 ? 10 : detail ? 6 : 3,
    )
    if (detail === 2)
      for (let t = 0; t < 3; t++) {
        const az = angle + r(-1.4, 1.4)
        const end = to.clone().add(v(sin(az) * size * 0.45, r(-0.2, 0.24) * size, cos(az) * size * 0.45))
        b.rod(knee, end, radius * 0.21, 0.008, tintTree, 'bark', 5, false)
        shrub(b, r, end, size * 0.55, 1, 4)
      }
  }
}
export function clayPot(b: Batch, p: V, size: number, c: number) {
  const z = size
  b.lathe(
    p,
    [
      [0, z * 0.59],
      [z * 0.1, z * 0.61],
      [z * 0.14, z * 0.56],
      [z * 0.77, z * 0.77],
      [z * 0.81, z * 0.82],
      [z * 0.97, z * 0.82],
      [z, z * 0.78],
      [z, z * 0.665],
      [z * 0.86, z * 0.65],
    ],
    c,
    'stone',
    14,
  )
  b.col(p.x, p.y + 0.89 * z, p.z, z * 0.025, 0.682 * z, 0x382618, 'flat')
  b.col(p.x, p.y + 0.71 * z, p.z, z * 0.033, 0.78 * z, 0xc89148, 'gold', 14)
}
export function planter(b: Batch, r: RNG, p: V, h: number, variety = 0) {
  clayPot(b, p, h, r.pick([0xc76e43, 0xb8805c, 0x30827b, 0xe5d8b7, 0x895d47]))
  const top = p.clone().add(v(0, h * 0.92, 0))
  if (variety === 1) {
    shrub(b, r, top, h * 1.75, r.pick([14, 13]))
    rosette(b, r, top, h, 15, 8)
  } else if (variety === 2) {
    tree(b, r, top, h * 3.5, 1)
    rosette(b, r, top, h * 0.84, 7, 8)
  } else rosette(b, r, top, h * 1.9, r.pick([7, 8, 9, 15]), 14)
}

// Prune outdoor branches after they grow. Their source planter can be on
// another floor or around the corner from a window.
export function clearRooms(b: Batch) {
  b.trim(['leaf', 'bark', 'moss'], (x, y, z) => {
    if (Math.abs(x) < 11) return false
    const side = x < 0 ? -1 : 1
    const sh = shopAt(side, -z)
    if (!sh) return false
    const h = y - level(side, sh.s),
      a = side * x - entrance(sh)
    // Leave a sightline from the promenade to the board over the door.
    // This also catches vines that start on a balcony one storey above.
    if (a > -7.5 && a < -1.08 && Math.abs(z + sh.s) < 2.35 && h > 1.38 && h < 4.68) return true
    return h > -0.08 && h < 4.35 && a > 0.013 && a < sh.depth + 0.15
  })
}
