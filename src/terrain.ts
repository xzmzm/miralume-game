import { cascade, galleryMargin, galleryHeight, loftMargin, stair, tea } from './circuit.ts'
import {
  reef,
  reefGate,
  ridge,
  ridgeHeight,
  ridgeMargin,
  reefHeight,
  reefMargin,
  climbs,
  flightLevel,
} from './trails.ts'
import { Batch, type Surface } from './geo.ts'
import {
  v,
  sin,
  cos,
  noise,
  clamp,
  max,
  min,
  mix,
  lerp,
  ease,
  TAU,
  PI,
  tint,
  random,
  abs,
  type V,
  type RNG,
} from './math.ts'
import { hanging, tree, shrub, rosette } from './botany.ts'
import { SOUTH, NORTH, HIGH, LOW, level, back, shore, shopAt, entrance, banks, type Side } from './layout.ts'
import type { Painter } from './render.ts'

// Strong vertical forms in the foreground give way to successive, offset
// ridgelines. The gorge continues past both ends of the public promenade.
export function thalweg(s: number) {
  const t = max(0, s - NORTH),
    b = max(0, SOUTH - s)
  return -6 * sin(t * 0.036) * ease(0, 46, t) + 16 * sin(b * 0.038) * ease(0, 64, b)
}
export function rim(side: Side, s: number) {
  const q = s + side * 34
  const k = 2.9 * noise(q * 0.063, 2.4) + 9.2 * noise(q * 0.038, 1.6) + 5.7 * noise(q * 0.12, side)
  const natural = 53 + side * 3.6 + 9.3 * sin(q * 0.048) + k + 6 * ease(48, 150, s) + 13 * ease(25, 90, -s)
  const meadow = ease(17, 26, s) * ease(68, 57, s)
  return lerp(natural, ridge.y - 1.46 + noise(s * 0.18, side) * 0.56, meadow)
}
// On the return flights the natural ridge sometimes drops below the
// joists. Carry the rock up to their sockets, fading into the meadow.
function crest(side: Side, s: number) {
  const height = rim(side, s)
  if (s < ridge.north || s > ridge.turn) return height
  const top = flightLevel(climbs.upper, s) + 3.62 + noise(s * 0.21, side) * 0.92
  return lerp(height, max(height, top), ease(ridge.north, ridge.north + 2, s))
}
// Leave a full-height alcove for each row of houses by the switchback.
// A boulder can reach the windows even if its centre is below the ledge.
function villageWall(side: Side, s: number, y: number, ry = 0, rz = 0) {
  const span = ease(78, 83, s + rz) * ease(104, 99, s - rz)
  const lower = ease(20, 25, y + ry) * ease(40, 36, y - ry)
  const upper = side > 0 ? ease(37, 41, y + ry) * ease(50, 46, y - ry) : 0
  return span * max((ridge.entry + 6.7) * lower, (ridge.returnX + 6.7) * upper)
}
export function rockX(side: Side, s: number, y: number) {
  const ly = level(side, s),
    f = y - ly
  const far = max(0, s - NORTH, SOUTH - s)
  const fade = ease(1, 17, far)
  const basin = 14.3 + sin(s * 0.082 + side) * 3.6 + sin(s * 0.033) * 4.6
  const stria =
    noise(s * 0.4 + y * 0.047, side * 1.2 + y * 0.078) * 1.16 +
    noise(s * 0.92 - y * 0.047, side * 5 + y * 0.176) * 0.6 +
    noise(s * 2.4 + y * 0.29, y * 0.6) * 0.28
  const shelf = 1.65 * noise(s * 0.099 + side * 2.6, y * 0.13) + 0.5 * noise(s * 0.17, y * 0.77)
  const wide = noise(s * 0.069 + side * 8, y * 0.021) * 5 + sin(s * 0.18 + y * 0.117) * 0.83
  const normal = 18.6 + stria * 1.48 + shelf + wide + 6.9 * ease(5, 43, y) + max(0, y - 33) * 0.11
  const base = shore(side, s) + 2.45 + stria + shelf * 1.1 + wide * 0.39
  let r = lerp(base, normal, ease(-1.5, 7.6, f))
  const sh = shopAt(side, s, 1.6)
  const safety = (sh ? entrance(sh) + sh.depth + 1 : back(side, s) + 0.32) + 0.45 + stria * 0.36
  const open = ease(-2.05, -0.33, f) * (1 - ease(4.9, 9.4, f))
  r = lerp(r, max(r, safety), open)
  r += ease(20, 47, y) * ease(8, 43, s) * 8.4
  r = lerp(r, basin + stria * 1.45 + shelf + wide + max(0, y - 17) * 0.43, fade)
  // Recess the continuous rock face behind the tea-house windows. This
  // leaves a solid backdrop between the stair wing and the waterfall.
  if (side > 0 && s > 58 && s < 84) {
    const alcove = ease(58, 61, s) * ease(84, 79.8, s) * ease(18, 21, y) * ease(34, 31, y)
    r = lerp(r, max(r, 28.42 + stria * 0.24), alcove)
  }
  // Set the karst behind the dry entry stair and the two open cliff
  // flights. Keep the thin waterfall shelves in front of the lower walk.
  const door = reefGate(side)
  const arch =
    ease(6.9, 5.35, abs(s - door.s)) * ease(door.y - 8, door.y - 6, y) * ease(door.y + 6.1, door.y + 4.65, y)
  const passage =
    ease(door.s, door.s + 2, s) * ease(33, 30.6, s) * ease(6.8, 5.3, y - flightLevel(door.descent, s))
  r = lerp(r, max(r, reef.bend + 3.84), max(arch, passage))
  let natural = thalweg(s) + side * max(6, r)
  if (s > ridge.north - 1 && s < ridge.turn + 7 && y > 18) {
    const up = y - flightLevel(climbs.lower, s)
    const down = y - flightLevel(climbs.upper, s)
    const first = ease(71, 74, s) * ease(-4, -1.2, up) * ease(9, 5.25, up)
    const high = ease(-4.8, -1.6, down) * ease(13.35, 7.12, down)
    const landing = ease(5.3, 2.76, abs(s - ridge.turn)) * ease(-4, -1.4, up) * ease(14, 10, up)
    const off = max(
      (ridge.entry + 3.56) * first,
      (ridge.returnX + 3.78) * max(high, landing),
      villageWall(side, s, y),
    )
    natural = side * max(side * natural, off * ease(107, 103, s) + 0.38 * stria)
  }
  // Keep each of the two bridge abutments bedded in the rock.
  const ledge = (side === -1 ? cascade.left : cascade.right) + side * (0.94 + 0.34 * stria)
  const boundary = ease(2.7, 5.45, abs(s - cascade.s)) + ease(2.35, 6.18, abs(y - cascade.y - 2.2))
  return lerp(ledge, natural, clamp(boundary))
}
export const falls = [
  { x: 12.2, s: 38.6, h: 49, w: 3.3, side: 1 },
  { x: 12.85, s: 42.1, h: 48.5, w: 0.89, side: 1 },
  { x: 13.35, s: 34.75, h: 37, w: 0.63, side: 1 },
  { x: -11.2, s: 47.6, h: 36, w: 1.42, side: -1 },
  { x: 8.9, s: 84, h: 61, w: 2.3, side: 1 },
  { x: 6.7, s: 93.3, h: 41, w: 1.64, side: 1 },
  { x: -11.1, s: 101, h: 52, w: 3.6, side: -1 },
  { x: -7.8, s: -46, h: 46, w: 3.1, side: -1 },
  { x: 11, s: -62, h: 55, w: 2.45, side: 1 },
] as const

export function boulder(
  b: Batch,
  r: RNG,
  p: V,
  rx: number,
  ry: number,
  rz: number,
  green = false,
  detail = 1,
) {
  const a = r(0, TAU),
    s = r(0, 10),
    c = green
      ? r.pick([0xabc287, 0xc1c492, 0xbfcdab, 0xf4eddf])
      : r.pick([0xd4e1dd, 0xc8cec3, 0xc7d6d2, 0xccdbc8, 0xcbc6b4, 0xdaf2ed])
  const ge = b.geo(green ? 'moss' : 'cliff'),
    n = detail === 2 ? 13 : detail === 1 ? 8 : 6
  const lean = r(-0.21, 0.19)
  const start = ge.count,
    rows = detail === 2 ? 8 : 4
  ge.grid(
    n,
    rows,
    (u, f) => {
      const t = TAU * u,
        x = cos(t + a),
        z = sin(t + a)
      const width =
        (0.6 + 0.4 * Math.pow(sin(PI * f), 0.4)) *
        (1 + 0.29 * noise(2 * x + s, 3 * z + f * 0.92) + 0.115 * noise(3 * x + 2 * z + s, f * 5))
      const X = rx * (x * width + lean * f),
        Z = rz * z * width
      const Y = ry * (2 * f - 1 + 0.21 * noise(x + s, z * 2 + f * 0.31))
      const shade = lerp(0.48, 1, f) * (0.91 + 0.11 * noise(x + s, z + f))
      return {
        p: v(p.x + X, p.y + Y, p.z + Z),
        c: tint(c, shade),
        uv: [u * (rx + rz) * 0.37 + s, Y * 0.162 + s],
      }
    },
    c,
    true,
  )
  // Both ends can be seen from the high paths. Follow the actual noisy
  // rims so the caps meet the sides even on the most tilted outcrops.
  for (const d of banks) {
    const top = d === 1,
      edge = start + (top ? rows * (n + 1) : 0),
      pole = v(p.x + (top ? lean * rx : 0), p.y + d * ry * 1.09, p.z)
    const cap = ge.count
    for (let i = 0; i <= n; i++) {
      const q = i === n ? pole : v().fromArray(ge.pos, (edge + i) * 3)
      ge.add(q, v(0, d, 0), tint(c, top ? 0.96 : 0.47), q.x * 0.18, q.z * 0.18)
      if (i < n) ge.idx.push(cap + n, cap + i, cap + ((i + 1) % n))
    }
  }
  ge.solids.push([start, ge.count])
}
function face(b: Batch, side: Side, s0: number, s1: number, far: boolean) {
  const col = side === -1 ? 0xa8b8b2 : 0xc1cbc4
  const steps = Math.ceil((s1 - s0) / (far ? 1.36 : 0.57))
  b.geo('cliff').grid(steps, far ? 54 : 100, (u, t) => {
    const s = lerp(s0, s1, u),
      height = crest(side, s)
    const y = lerp(-5, height, t)
    const x = rockX(side, s, y)
    const crag = noise(s * 0.44, y * 0.24) + noise(s * 1.33, y * 0.53) * 0.4
    const lip = smoothClamp(rockX(side, s, y + 1.4) - x, side)
    const damp = clamp(0.25 - 0.24 * crag - 0.35 * lip + 0.34 * noise(s * 0.077, y * 0.07), 0, 1)
    const shade = 0.97 + 0.074 * crag + 0.083 * lip
    const c = tint(mix(col, 0x65954c, damp), shade * lerp(0.68, 1, ease(-0.3, 3.5, y)))
    return {
      p: v(x, y, -s),
      c,
      uv: [
        s / 9.2 + sin(y * 0.23) * 0.049 + noise(0.07 * s, y * 0.074) * 0.087,
        y / 12.4 + sin(s * 0.24) * 0.047 + side * 0.37,
      ],
    }
  })
  b.geo('moss').grid(steps, 14, (u, t) => {
    const s = lerp(s0, s1, u),
      height = crest(side, s),
      x = rockX(side, s, height)
    const r = side * x + t * 118
    const hills = (23 + noise(s * 0.035, r * 0.062) * 15 + 9 * sin(s * 0.07 + side)) * ease(57, 100, r)
    const crown = height + hills + t * 2
    return { p: v(side * r, crown, -s), c: 0x8ea365, uv: [s / 8, r / 8] }
  })
}
// The main rock face recedes behind the enclosed stairs. Keep a second
// layer of stone between the river and the descent, under the viaduct.
// Both ends sink into the unexcavated bank and the top meets the paving.
// Extend both banks to the downstream gate. At a shallow angle the
// bookshop floor is visible under the arches before the west stair.
const bankStart = min(reefGate(-1).s, reefGate(1).s) - 9
const bankEnd = reef.hall + 7
function riverRock(side: Side, s: number, y: number) {
  const grain = noise(0.72 * s, 0.57 * y + side) + 0.32 * noise(s * 1.92, y * 1.21)
  const ledge = shore(side, s) + 4.8 + 1.16 * grain + 0.85 * sin(0.91 * s + side)
  const join = ease(0, 3.5, min(s - bankStart, bankEnd - s))
  const x = side * lerp(back(side, s) + 5, min(back(side, s) - 0.5, ledge), join)
  return { x, grain }
}
function riverBank(b: Batch, side: Side, s0: number, s1: number) {
  const start = max(s0, bankStart),
    end = min(s1, bankEnd)
  if (end <= start) return
  b.geo('cliff').grid(Math.ceil((end - start) * 2), 16, (u, t) => {
    const s = lerp(start, end, u)
    // The smooth grade can sit above the low edge of a stair tread.
    const y = lerp(-1.8, level(side, s) - 0.32, t)
    const { x, grain } = riverRock(side, s, y)
    const damp = clamp(0.42 - 0.74 * grain + 0.32 * sin(s * 0.67))
    const c = tint(mix(0xa4ae9e, 0x668446, damp), 0.56 + 0.19 * ease(0, 1.73, y) + grain * 0.14)
    return { p: v(x, y, -s), c, uv: [s / 7.6 + grain * 0.04, y / 8.2 + side * 0.17] }
  })
}
function smoothClamp(value: number, side: number) {
  return clamp(value * side, -1, 1)
}
function hillside(b: Batch, r: RNG, side: Side, s0: number, s1: number, far: boolean) {
  const yaw = -side * PI * 0.5
  for (let i = 0; i < (s1 - s0) * (far ? 0.56 : 1.72); i++) {
    const s = r(s0, s1),
      y = r(0.35, rim(side, s) - 1),
      ly = level(side, s)
    const dy = y - ly
    if (!far && dy > -3.5 && dy < 7.5) continue
    const at = rockX(side, s, y)
    const rx = r(0.87, 3.64),
      ry = rx * r(1.5, 4.4),
      rz = rx * r(0.83, 1.89)
    const wall = villageWall(side, s, y, ry, rz)
    let x = at + side * r(-0.75, rx * 0.89)
    if (wall) x = side * max(side * x, wall + rx * 0.84)
    if (!far && ((dy > 0 && dy - ry < 7.85) || (dy < 0 && dy + ry > -0.95))) continue
    // Keep a whole rock below the promenade or behind a flight. Testing
    // just the centre misses tall tips and the downhill end of a stair.
    const reach = rz * 1.42,
      crown = ry * 1.22
    let base = y
    if (!far && dy < 0) base = min(base, min(level(side, s - reach), level(side, s + reach)) - crown - 0.4)
    if (s - reach < SOUTH && y - ry < 2.4) base = min(base, ry * 0.78 - 0.26)
    if (s - reach < ridge.north + 2 && s + reach > ridge.south - 3 && abs(x) > 22)
      base = min(base, ridge.y - 3.5 - crown)
    if (s + reach > ridge.north && s - reach < ridge.turn + 4) {
      if (base + crown > flightLevel(climbs.upper, s + reach) - 1.35)
        x = side * max(side * x, ridge.returnX + 3.1 + rx * 1.5)
      else if (s + reach > ridge.gate && base + crown > flightLevel(climbs.lower, s - reach) - 1.35)
        x = side * max(side * x, ridge.entry + 3.1 + rx * 1.5)
    }
    const p = v(x, base, -s)
    boulder(b, r, p, rx, ry, rz, r() < 0.4, far ? 0 : 1)
    if (r() < 0.8) {
      const top = p.clone().add(v(-side * rx * 0.3, ry * 0.78, 0))
      shrub(b, r, top, r(1.55, 3.85), 2, far ? 3 : 6)
      hanging(b, r, p.clone().add(v(-side * rx * 0.9, ry * 0.55, 0)), rz * r(1, 2.75), r(2.6, 7.8), yaw, 4, 2)
    }
  }
  for (let i = 0; i < (s1 - s0) * (far ? 2.05 : 4.8); i++) {
    const s = r(s0, s1),
      y = r(1.2, rim(side, s) + 0.3),
      ly = level(side, s)
    if (!far && y - ly < 12 && y - ly > -2) continue
    const x = rockX(side, s, y)
    const p = v(x - side * 0.72, y, -s)
    const w = r(1.9, 5.2)
    hanging(b, r, p, w, r(2.3, 10.5), yaw, r() < 0.78 ? 4 : 12, far ? 1 : 2)
    if (r() < 0.66) {
      shrub(b, r, p, r(1.15, 3.77), r.pick([0, 2, 3]), far ? 3 : 6)
      if (r() < 0.3) tree(b, r, v(x + side * 0.39, y, -s), r(2, 6.4), 0, -side * 0.19)
    }
  }
  for (let s = s0; s < s1; s += r(1.1, 3.1)) {
    const y = crest(side, s),
      x = rockX(side, s, y)
    shrub(b, r, v(x, y - 0.56, -s), r(1.9, 5), 2, 4)
    if (r() < 0.73) tree(b, r, v(x + side, y - 0.42, -s), r(3, 10), 0, -side * 0.12)
  }
  for (let s = s0; s < s1; s += r(0.64, 2.11)) {
    const size = r(0.46, 1.8)
    let bank = side * rockX(side, s, 0.78)
    if (s > bankStart && s < bankEnd) bank = min(bank, side * riverRock(side, s, 0.78).x)
    const x = side * (bank - r(0.1, 2))
    const p = v(x, r(-0.52, 0.86), -s)
    boulder(b, r, p, size * r(0.8, 1.68), size * r(0.7, 1.52), size * r(0.8, 1.51), true, far ? 0 : 1)
    if (r() < 0.8) shrub(b, r, v(x, p.y + size * 0.66, -s), size * 1.6, 3, 4)
    if (!far && r() < 0.33) rosette(b, r, v(x, p.y + size * 0.79, -s), size * 1.33, 7, 7)
  }
}
function peaks(b: Batch, r: RNG, dir: number) {
  for (let n = 0; n < 4; n++) {
    const z = dir * (132 + 53 * n)
    const center = thalweg(-z)
    const rise = r(0.02, 0.26)
    b.geo('cliff').grid(124, 48, (u, t) => {
      const x = (u - 0.5) * 232
      const bend = noise(x * 0.036, n + dir * 333) * 18 + noise(x * 0.115, n + dir) * 5
      const peak = 26 + abs(x + 13 * sin(n * 3.9)) * 0.54 + 22 * n + bend + sin(x * 0.093 + n * 4) * 9
      // Sink the ends behind the hills rather than exposing a vertical
      // cut in the skyline when looking out from a summit.
      const ridge = lerp(peak, 12, ease(81, 116, abs(x)))
      const y = lerp(-6, ridge, t)
      const d = noise(x * 0.082 + n, y * 0.041) * 12 + noise(x * 0.23, y * 0.193) * 2.5
      const c = mix(0x658750, 0xe2e7de, clamp(noise(x * 0.085, y * 0.19) + 0.37))
      return { p: v(x + center, y, z + dir * (d + abs(x) * rise + y * 0.32)), c, uv: [x * 0.09, y * 0.047] }
    })
  }
}
// Wild trees and boulders are grown in world space. Do not let roots on the
// cliff below, or the canopies of a distant outcrop, enter a public path.
// Cut the walkable volume out of the actual karst, including the two
// waterfall shelves and the planted retaining walls in front of it.
// Also trim overhanging branches and boulders. Keep the roof
// and floor of the original tea house independent of the paths above it.
export function clearTrails(b: Batch, surfaces: Surface[] = [...b.buffers.keys()]) {
  b.trim(surfaces, (x, y, z) => {
    const s = -z,
      r = abs(x)
    if (y < 12 && r > 14 && s > -9 && s < 32) {
      const door = reefGate(x < 0 ? -1 : 1)
      if (abs(s - door.s) < reef.half + 0.62 && r > door.gate - 4.6 && y < door.y + 4.76 && y > door.y - 4.98)
        return true
      if (reefMargin(x, s) > -0.73) {
        const h = y - reefHeight(x, s)
        if (h > -1 && h < 4.7) return true
      }
    }
    if (y < 19.9 || s < 25 || s > 104) return false
    if (s < 58 && y > 56.7 && r > 24) return true
    if (ridgeMargin(x, s) < -2.4) return false
    const dy = y - ridgeHeight(x, s)
    return dy > -1.38 && dy < 5.64
  })
}
export function excavate(b: Batch, trimTrails = true, surfaces: Surface[] = [...b.buffers.keys()]) {
  if (trimTrails) clearTrails(b, surfaces)
  b.trim(surfaces, (x, y, z) => {
    const s = -z
    if (s < 56 || s > 92.1 || y < 11.5 || y > tea.y + 4.76) return false
    if (x > 14 && y > tea.y - 0.56 && loftMargin(x, s) > -0.46) return true
    if (
      s > stair.door - 0.32 &&
      s < stair.end + 0.96 &&
      x > stair.low - stair.half - 0.91 &&
      x < stair.high + stair.half + 0.28 &&
      y > 20.46
    )
      return true
    if (galleryMargin(x, s) < (s > 85 ? -1 : -0.83)) return false
    const h = y - galleryHeight(x, s)
    return h > -1.17 && h < 5.02
  })
}
function clearPath(b: Batch, side: Side) {
  b.trim(['leaf', 'bark', 'moss', 'cliff', 'stone'], (x, y, z) => {
    const s = -z,
      r = side * x
    if (s < SOUTH - 1.5 || s > NORTH + 1.4 || r > 30) return false
    const h = y - level(side, s)
    if (h < -0.66 || h > 4.38) return false
    const deck = abs(s - HIGH) < 3.24 || abs(s - LOW) < 2.76
    const shop = shopAt(side, s, 0.21)
    const outer = shop ? entrance(shop) + shop.depth + 0.18 : back(side, s) + 0.37
    return (r > shore(side, s) - 0.32 || deck) && r < outer
  })
}
function spring(b: Batch, f: (typeof falls)[number]) {
  const { x, s, h, w, side } = f,
    r = random(751 + Math.floor(s * 11))
  const near = s > NORTH || s < SOUTH ? false : true
  const start = near ? level(side, s) + 5.9 : -2
  const width = w + 3.5
  // Above the town the footpath runs between the waterfall and the
  // main wall. Give the falls their own continuous, two-sided stacks
  // instead of punching stair-shaped gaps through a broad rock shelf.
  const stack = s > NORTH
  function bank(u: number, t: number, rear = false) {
    const k = u * 2 - 1
    if (stack) {
      const shape = sin(k * PI * 0.5),
        arc = cos(k * PI * 0.5),
        y = lerp(start, h + 0.32 - shape * shape * 2.6 + noise(k, s) * 0.82, t)
      const grain = noise(k * 3.3, y * 0.22) * 0.63 + noise(k * 6.7, y * 0.48) * 0.37
      // Leave the waterfall bridge open, including its approach arches.
      const room = abs(s - cascade.s) - cascade.half - 0.58
      const span = min(room, w + 2.5) * (0.96 + 0.12 * grain - 0.24 * t ** 9)
      const front = abs(x) + 0.91 + 0.59 * grain,
        back = ridge.entry - ridge.half - 1.09 + 0.65 * grain
      const r = lerp(front, back, (1 + (rear ? arc : -arc)) * 0.5)
      return v(side * r, y, -s - shape * span)
    }
    const a = s + k * width
    const top = h + 0.12 + noise(a * 0.65, s) * 1.34 - 5.2 * k * k
    const y = lerp(start, top, t)
    const wall = rockX(side, a, y)
    const striae =
      noise(a * 0.72, y * 0.19) + noise(a * 2, y * 0.111) * 0.48 + noise(a * 3.3, y * 0.71) * 0.26
    const front = x + side * (1.86 + (1 - t) * 4.1 + striae * 1.21)
    const join = max(ease(0.34, 1, abs(k)), near ? 1 - ease(0, 0.52, t) : 0)
    const X = lerp(front, wall + side * 2.48, join)
    return v(X, y, -a)
  }
  for (const rear of stack ? [false, true] : [false])
    b.geo('cliff').grid(35, 38, (u, t) => {
      const p = bank(u, t, rear)
      const c = mix(0xb5cccb, 0x65994c, ease(-0.18, 0.71, noise(p.z * 0.3, p.y * 0.39)))
      return { p, c, uv: [stack ? u * 1.34 : (p.x * 0.43 + p.z) / 8.62, p.y / 11.3] }
    })
  b.geo('moss').grid(35, 10, (u, t) => {
    const p = bank(u, 1)
    if (stack) p.lerp(bank(u, 1, true), t)
    else {
      p.x += side * t * 25
      p.y += t * (noise(p.z * 0.41, s) * 2 - 2)
    }
    return { p, c: 0x839656, uv: [p.z * 0.24, p.x * 0.17] }
  })
  for (let i = 0; i < 38; i++) {
    const u = r(),
      t = r(0.38, 1)
    const p = bank(u, t)
    p.x -= side * 0.46
    shrub(b, r, p, r(1.1, 3.26), r.pick([0, 2, 3]), 4)
    if (i % 2 === 0) hanging(b, r, p, r(1.7, 5.6), r(2.5, 7.94), (-side * PI) / 2)
    if (i % 7 === 0) tree(b, r, p.clone().add(v(side * 0.77, 0, 0)), r(2.3, 5.6), 0, -side * 0.2)
  }
  for (let i = 0; i < 7; i++) tree(b, r, bank(r(0.1, 0.9), 1), r(2.4, 5.9), 0, -side * 0.13)
}
export function buildLand(g: Painter) {
  const r = random(72925)
  for (const side of banks) {
    for (const [a, end] of [
      [-176, -82],
      [-82, SOUTH],
      [SOUTH, 0],
      [0, 25],
      [25, 52],
      [52, NORTH],
      [NORTH, 111],
      [111, 185],
    ]) {
      const b = new Batch(),
        far = end <= SOUTH || a >= NORTH
      // Keep matching edge samples at both ends of the promenade and
      // across the falls beside the exposed return flights.
      face(b, side, a, end, end <= -82 || a >= 111)
      riverBank(b, side, a, end)
      if (end >= 52 && a < 111) excavate(b, false)
      // Keep the continuous skin intact when pruning adjacent vegetation.
      b.finish(g.materials, g.scene, far ? 0 : 1, 'Karst')
      if (a > -110 && end < 150) hillside(b, r, side, a, end, far)
      if (end >= 52 && a < 111) excavate(b)
      else if (end >= -9 && a < 52) clearTrails(b)
      clearPath(b, side)
      b.finish(g.materials, g.scene, far ? 0 : 1, 'Karst')
    }
  }
  for (const dir of [-1, 1]) {
    const b = new Batch()
    peaks(b, r, dir)
    b.finish(g.materials, g.scene, 0, 'Ridge')
  }
  for (const f of falls) {
    const b = new Batch()
    const { x, s, h, w, side } = f
    // The water pours over a shelf. On the main stair the visitor passes behind it.
    if (w > 1) spring(b, f)
    for (let j = 0; j < 4; j++) {
      const p = v(x + side * (3.75 + j * 2.15), h - 2.6 - j * 1.07, -s + r(-1.2, 1.2))
      if (s > NORTH) {
        p.x = lerp(x, side * (ridge.entry - ridge.half - 1.68), 0.3 + j * 0.22)
        boulder(b, r, p, 1.32, 3.06 + j * 1.4, w + 0.41, true, 2)
      } else boulder(b, r, p, 3.6, 3.06 + j * 1.4, w + 1, true, 2)
      shrub(b, r, p.clone().add(v(0, 2.3, 0)), r(2, 5), 2, 5)
    }
    for (const dir of [-1, 1]) {
      shrub(b, r, v(x + side * 0.74, h - 0.35, -s + dir * w * 0.84), 1.9, 3, 5)
      hanging(b, r, v(x + side * 0.54, h - 0.36, -s + dir * w * 0.91), w * 1.2, r(2, 9), (-side * PI) / 2)
    }
    if (s > NORTH) excavate(b, true, ['leaf', 'bark'])
    else clearTrails(b)
    b.finish(g.materials, g.scene, 1, 'Water source')
  }
}
