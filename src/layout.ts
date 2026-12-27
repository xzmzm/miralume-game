// Map coordinates are x (east) and s (upstream, i.e. -z). All units are metres.
import type { Observation } from './observations.ts'
import { abs, clamp, curve, ease, hypot, lerp, PI, sin, min, max } from './math.ts'
import {
  HIGH,
  SUMMIT,
  tea,
  stair,
  cascade,
  westGate,
  onSpan,
  circuitSolid,
  layerAt,
  loftMargin,
  galleryMargin,
  galleryHeight,
  stairMargin,
  stairHeight,
  type Layer,
} from './circuit.ts'
import {
  REEF,
  RIDGE,
  reef,
  reefGate,
  lobbyMargin,
  reefHeight,
  reefMargin,
  reefDistrict,
  ridge,
  inSummitRoom,
  trailhead,
  ridgeHeight,
  ridgeMargin,
  ridgeDistrict,
} from './trails.ts'
export { HIGH, SUMMIT }
export type Side = -1 | 1
export const banks: Side[] = [-1, 1]
export const SOUTH = -29,
  NORTH = ridge.gate,
  LOW = -19
export const quay = { s: -26.61, half: 1.56, x: -6.89, edge: -4.32, deck: 0.67, treads: 23 }
export function quayLevel(x: number, s: number, stepped = false) {
  const from = -shore(-1, clamp(s, quay.s - quay.half, quay.s + quay.half))
  const f = clamp((x - from) / (quay.x - from))
  return lerp(5, quay.deck, stepped ? Math.round(f * quay.treads) / quay.treads : f)
}
export const bridges = [
  { s: LOW, half: 2.05, y: 5.0, rise: 1.0, name: 'Willow Bridge' },
  { s: HIGH, half: 2.65, y: SUMMIT, rise: 1.65, name: 'Sunspire Bridge' },
]
export type Bridge = (typeof bridges)[number]
const west = [
  [-35, 15],
  [-24, 13],
  [-21, 12],
  [-17, 12],
  [-12, 13.8],
  [-7, 12.4],
  [0, 9.3],
  [4, 9.6],
  [11, 11.8],
  [17, 11.3],
  [24, 14.4],
  [31, 13.5],
  [40, 15.7],
  [48, 15.3],
  [54, 13.7],
  [56, 13.7],
  [62, 13.7],
  [66, 13.4],
  [73, 10.7],
]
const east = [
  [-35, 14],
  [-24, 14],
  [-21, 12.7],
  [-17, 12.7],
  [-10, 15.6],
  [0, 13.6],
  [7, 10.2],
  [14, 11.4],
  [19, 13.3],
  [23, 12.1],
  [27, 12.5],
  [32, 16],
  [42, 17.2],
  [50, 15.2],
  [56, 12.7],
  [62, 12.7],
  [67, 12.5],
  [73, 14.5],
]
export function shore(side: Side, s: number) {
  // The straight upper tread of the jetty stairs meets this entire edge.
  if (side === -1 && abs(s - quay.s) <= quay.half)
    return lerp(
      curve(west, quay.s - quay.half),
      curve(west, quay.s + quay.half),
      0.5 + (s - quay.s) / (2 * quay.half),
    )
  if (abs(s - LOW) <= 2.12) return side === -1 ? 12 : 12.7
  if (abs(s - HIGH) <= 2.73) return side === -1 ? 13.7 : 12.7
  return curve(side === -1 ? west : east, s)
}
export function back(side: Side, s: number) {
  return 19.5 + (side === 1 ? 1 : 0) + (side === -1 ? 1 : 1.4) * ease(25, 35, s) - 0.8 * ease(47, 56, s)
}
// Flights are described once for the mesh, stair gait, collision and map.
export function baseLevel(side: Side) {
  return reefGate(side).y
}
export function flights(side: Side) {
  const lo = baseLevel(side),
    h = (SUMMIT - lo) / 4
  return [
    { start: -15.5, end: -11.5, from: 5, to: lo, steps: side === -1 ? 11 : 5 },
    ...[26, 34, 42, 50].map((start, i) => ({
      start,
      end: start + 6.1,
      from: lo + h * i,
      to: lo + h * (i + 1),
      steps: side === -1 ? 21 : 24,
    })),
  ]
}
const stairs = [flights(-1), flights(1)]
export function level(side: Side, s: number, step = false) {
  for (const f of stairs[side === -1 ? 0 : 1]) {
    if (s < f.start) return f.from
    if (s < f.end) {
      const t = (s - f.start) / (f.end - f.start)
      return lerp(f.from, f.to, step ? Math.round(t * f.steps) / f.steps : t)
    }
  }
  return SUMMIT
}
export function bridgeLevel(b: Bridge, x: number) {
  const left = shore(-1, b.s),
    right = shore(1, b.s)
  return b.y + b.rise * sin(PI * clamp((x + left) / (left + right)))
}
export const shops = [
  {
    id: 'atlas',
    name: 'Paper & Tide',
    kind: 'Bookshop',
    side: -1,
    s: -6.4,
    w: 8.7,
    depth: 6.1,
    color: 0x295753,
    action: 'Leaf through the atlas',
    souvenir: 'River chart',
  },
  {
    id: 'lirio',
    name: 'Café Lirio',
    kind: 'Coffee house',
    side: -1,
    s: 12.7,
    w: 12,
    depth: 7.4,
    color: 0x7d3825,
    action: 'Try the house coffee',
    souvenir: 'Lirio coffee',
  },
  {
    id: 'sol',
    name: 'Casa Sol',
    kind: 'Bakery',
    side: 1,
    s: 5.3,
    w: 11.6,
    depth: 6.8,
    color: 0xae582a,
    action: 'Taste a honey roll',
    souvenir: 'Honey roll',
  },
  {
    id: 'azul',
    name: 'Azul',
    kind: 'Ceramics',
    side: 1,
    s: 20.4,
    w: 9.7,
    depth: 6.2,
    color: 0x1d5960,
    action: 'Choose a souvenir',
    souvenir: 'Glazed swallow',
  },
  {
    id: 'nube',
    name: 'Nube',
    kind: 'Tea garden',
    side: 1,
    s: tea.s,
    w: tea.half * 2,
    depth: 6.4,
    color: 0x486242,
    action: 'Sip the cloud tea',
    souvenir: 'Cloud tea',
  },
] as const
export type Shop = (typeof shops)[number]
export function entrance(shop: Shop) {
  return back(shop.side, shop.s) - 0.75
}
export function counterSign(shop: Shop) {
  return { width: shop.w * 0.23 + 1.22, height: 0.891, depth: shop.depth - 0.52, y: 2.39 }
}
export function shopAt(side: Side, s: number, pad = 0) {
  return shops.find((sh) => sh.side === side && abs(s - sh.s) <= sh.w * 0.5 + pad)
}
export interface Rect {
  layer: Layer
  x: number
  s: number
  w: number
  d: number
  h: number
  camera: boolean
}
export interface Disc {
  layer: Layer
  x: number
  s: number
  r: number
  h: number
  camera: boolean
}
export interface Spot {
  layer?: Layer
  x: number
  s: number
  radius: number
  label: string
  shop?: Shop
  note?: Observation
  seat?: number
  look?: number
  cup?: { x: number; y: number; z: number }
  kind: 'shop' | 'seat' | 'boat' | 'book' | 'view'
}
export class Paths {
  rects: Rect[] = []
  discs: Disc[] = []
  overhead: { x: number; s: number; r: number; bottom: number; top: number }[] = []
  spots: Spot[] = []
  lanterns: { x: number; s: number; r: number }[] = []
  box(x: number, s: number, w: number, d: number, h = 3, camera = h > 1.35, layer: Layer = 0) {
    this.rects.push({ x, s, w: w / 2, d: d / 2, h, camera, layer })
  }
  disc(x: number, s: number, r: number, h = 1, camera = h > 1.35, layer: Layer = 0) {
    this.discs.push({ x, s, r, h, camera, layer })
  }
  // Positive inside the floor. The river and cliff edges are continuous, including the bridge joins.
  margin(x: number, s: number, layer: Layer = 0) {
    if (layer === REEF) return reefMargin(x, s)
    if (layer === RIDGE) return ridgeMargin(x, s)
    if (layer === 1) return loftMargin(x, s)
    const side: Side = x < 0 ? -1 : 1,
      r = abs(x)
    const shop = shopAt(side, s)
    let outer = back(side, s) - (s >= 26 && s < 56 ? 0.18 : 0.59)
    if (shop) {
      const inset = entrance(shop),
        lateral = shop.w * 0.5 - abs(s - shop.s)
      outer = max(inset, min(inset + shop.depth, inset + 10 * lateral))
    }
    const bank = min(r - shore(side, s), outer - r, s - SOUTH, NORTH - s)
    let d = bank
    for (const b of bridges) d = max(d, min(b.half - abs(s - b.s), shore(side, s) + 1 - r))
    if (s < -21 && x < 0) {
      const steps = min(quay.half - abs(s - quay.s), x + shore(-1, s) + 1, quay.edge - x)
      const jetty = min(s + 30.62, -22.6 - s, x - quay.x, quay.edge - x)
      d = max(d, steps, jetty)
    }
    if (s < 5) d = max(d, lobbyMargin(x, s))
    if (s > 56) d = max(d, galleryMargin(x, s), stairMargin(x, s), trailhead(x, s))
    return d
  }
  height(x: number, s: number, stepped = false, layer: Layer = 0) {
    if (layer === REEF) return reefHeight(x, s, stepped)
    if (layer === RIDGE) return ridgeHeight(x, s, stepped)
    if (layer === 1) return tea.y
    if (s > 56) {
      if (s > 82 || x < westGate || x > tea.x + 0.4) return galleryHeight(x, s, stepped)
      if (s > stair.door + 0.26 && x > stair.low - stair.half - 0.44) return stairHeight(x, s, stepped)
    }
    if (x < 0 && x > -shore(-1, s) && s < -21.5) return quayLevel(x, s, stepped)
    for (const b of bridges)
      if (abs(s - b.s) <= b.half + 0.1 && abs(x) < shore(x < 0 ? -1 : 1, s)) return bridgeLevel(b, x)
    return level(x < 0 ? -1 : 1, s, stepped)
  }
  clear(x: number, s: number, r = 0.32, layer: Layer = 0) {
    if (this.margin(x, s, layer) < r) return false
    for (const b of this.rects)
      if (b.layer === layer && abs(x - b.x) < b.w + r && abs(s - b.s) < b.d + r) return false
    for (const b of this.discs)
      if (b.layer === layer && (x - b.x) ** 2 + (s - b.s) ** 2 < (r + b.r) ** 2) return false
    return true
  }
  // Iterative projection keeps a glancing walk smooth on curves and furniture.
  move(x: number, s: number, dx: number, ds: number, r = 0.32, layer: Layer = 0) {
    const length = hypot(dx, ds),
      count = max(1, Math.ceil(length / 0.12)),
      limit = length / count + 0.006
    for (let i = 0; i < count; i++) {
      let a = x + dx / count,
        b = s + ds / count
      for (let j = 0; j < 3; j++) {
        const m = this.margin(a, b, layer)
        if (m < r) {
          const nx = (this.margin(a + 0.01, b, layer) - this.margin(a - 0.01, b, layer)) * 50
          const ny = (this.margin(a, b + 0.01, layer) - this.margin(a, b - 0.01, layer)) * 50
          const fix = (r - m + 0.001) / max(0.1, nx * nx + ny * ny)
          a += nx * fix
          b += ny * fix
        }
        for (const o of this.rects) {
          if (o.layer !== layer) continue
          const u = a - o.x,
            w = b - o.s,
            fx = o.w + r - abs(u),
            fs = o.d + r - abs(w)
          if (fx > 0 && fs > 0) {
            if (fx < fs) a += Math.sign(u || 1) * (fx + 0.001)
            else b += Math.sign(w || 1) * (fs + 0.001)
          }
        }
        for (const o of this.discs) {
          if (o.layer !== layer) continue
          const u = a - o.x,
            w = b - o.s,
            d = u * u + w * w
          if (d < (o.r + r) ** 2) {
            const f = (o.r + r + 0.001) / Math.sqrt(max(0.00001, d)) - 1
            a += u * f
            b += w * f
          }
        }
      }
      // Near two disjoint walkways the closest edge can be across a
      // wall. A projection may slide, never pull us onto that other floor.
      if (abs(a - x) > limit) a = x
      if (abs(b - s) > limit) b = s
      if (this.clear(a, b, r - 0.005, layer)) {
        x = a
        s = b
      } else if (this.clear(a, s, r - 0.005, layer)) x = a
      else if (this.clear(x, b, r - 0.005, layer)) s = b
      layer = layerAt(x, s, layer)
    }
    return { x, s, layer }
  }
  cameraSolid(x: number, y: number, s: number, layer: Layer = 0) {
    // Test the whole camera arm against the same doorway on both sides
    // of each seam. The summit camera can swing out over a low railing.
    const door = reefGate(x < 0 ? -1 : 1)
    if (layer === REEF || (s < 5 && abs(s - door.s) < reef.half - 0.2 && abs(x) > door.gate - 1.2)) {
      if (abs(x) < door.gate - 0.05 && y > door.y && abs(s - door.s) < reef.half) return false
      const d = reefMargin(x, s)
      const dy = y - reefHeight(x, s)
      const open = abs(x) < door.gate + 1.2 && abs(s - door.s) < reef.half - 0.23 && y >= door.y
      return (!open && d < 0.19) || dy < 0.21 || dy > min(4.18, 2.18 + max(d, 0.2) * 1.66)
    }
    if ((layer === RIDGE && !(s < 72.7 && s > 63 && abs(x) < 21)) || (s >= 72.7 && trailhead(x, s) > 0.08)) {
      const dy = y - ridgeHeight(x, s)
      if (dy > 2.66 && inSummitRoom(x, s, 0.28)) return true
      if (dy < 0.22 && ridgeMargin(x, s) > -0.44) return true
      if (s > 73 && s < ridge.turn - ridge.half && abs(x) < 22 && abs(x) > ridge.entry + ridge.half + 0.15)
        return true
      if (s > 58.5 && abs(x) > ridge.returnX + ridge.half + 0.14) return true
      if (s > ridge.turn + ridge.half + 0.21) return true
      for (const b of this.rects)
        if (
          b.layer === RIDGE &&
          b.camera &&
          dy < b.h + 0.18 &&
          abs(x - b.x) < b.w + 0.2 &&
          abs(s - b.s) < b.d + 0.2
        )
          return true
      for (const b of this.discs)
        if (
          b.layer === RIDGE &&
          b.camera &&
          dy < b.h + 0.18 &&
          (x - b.x) ** 2 + (s - b.s) ** 2 < (b.r + 0.2) ** 2
        )
          return true
      return false
    }
    if (layer === 1 && x < tea.center && loftMargin(x, s) < 0.07) return true
    if (s > 56) {
      const solid = circuitSolid(x, y, s)
      if (solid !== undefined) return solid
    }
    const side: Side = x < 0 ? -1 : 1,
      r = abs(x),
      dy = y - this.height(x, s)
    // Cameras may swing over railings. Block walls, roofs, stairs and terrain.
    if (dy < 0.2 && this.margin(x, s) > -0.3) return true
    const sh = shopAt(side, s, 0.18)
    if (!sh && r > back(side, s) - 0.94 && s >= SOUTH - 1.5 && s <= NORTH + 1.5) return true
    if (sh && r > entrance(sh) - 0.38 && dy > 3.75) return true
    if (r > back(side, s) - 0.08 && (!sh || r > entrance(sh) + sh.depth - 0.3)) return true
    if (s < SOUTH - 1 && r > back(side, s) - 2) return true
    for (const b of this.rects)
      if (!b.layer && b.camera && dy < b.h + 0.18 && abs(x - b.x) < b.w + 0.2 && abs(s - b.s) < b.d + 0.2)
        return true
    for (const b of this.discs)
      if (!b.layer && b.camera && dy < b.h + 0.18 && (x - b.x) ** 2 + (s - b.s) ** 2 < (b.r + 0.2) ** 2)
        return true
    for (const b of this.overhead)
      if (y >= b.bottom && y <= b.top && (x - b.x) ** 2 + (s - b.s) ** 2 < b.r * b.r) return true
    return false
  }
}
export function district(x: number, s: number, layer: Layer = 0) {
  if (layer === REEF) return reefDistrict(x, s)
  if (layer === RIDGE) return ridgeDistrict(x, s)
  if (layer === 1) return 'Nube Upstairs'
  if (s > 56) {
    if (onSpan(x, s)) return 'Cascade Bridge'
    if (x < westGate || (s > 82 && x < cascade.left)) return 'Sunspire Passage'
    if (x > tea.x + 0.4 || s > 82) return 'Cloud Tea Passage'
    if (s > stair.door && x > stair.low - stair.half) return 'Nube Stairs'
  }
  if (x < 0 && s < -21.5 && x > -shore(-1, s)) return 'The Boat Landing'
  const side = x < 0 ? -1 : 1
  for (const b of bridges) if (abs(s - b.s) <= b.half && abs(x) < shore(side, s)) return b.name
  const shop = shopAt(side, s)
  if (shop && abs(x) > entrance(shop) - 0.25) return shop.name
  if (s < -15) return 'Willow Quay'
  if (s >= 56) return x < 0 ? 'Cloudrest Point' : 'The Tea Garden'
  if (s >= 26) return x < 0 ? 'Orchid Steps' : 'Mistfall Steps'
  return x < 0 ? 'Lirio Terrace' : 'Sunwater Market'
}
