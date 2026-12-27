// The two new walks cross the old streets in plan. Each has its own height
// field. Only the short, level thresholds overlap the town at the same height.
import { abs, clamp, lerp, max, min } from './math.ts'
import type { Side } from './layout.ts'

export const REEF = 2,
  RIDGE = 3
export interface Flight {
  a: number
  b: number
  from: number
  to: number
  steps: number
}
export function tread(f: Flight, u: number, stepped = false) {
  const t = clamp((u - f.a) / (f.b - f.a))
  return lerp(f.from, f.to, stepped ? Math.round(t * f.steps) / f.steps : t)
}
function flight(a: number, b: number, from: number, to: number): Flight {
  return { a, b, from, to, steps: Math.ceil(abs(from - to) / 0.179) }
}
export function flightLevel(flights: Flight[], u: number, stepped = false) {
  for (const f of flights) if ((u - f.b) * (f.b - f.a) <= 0) return tread(f, u, stepped)
  return flights[flights.length - 1].to
}
export function rect(x: number, s: number, x0: number, x1: number, s0: number, s1: number) {
  return min(x - x0, x1 - x, s - s0, s1 - s)
}

// The sides of the three octagonal rooms match the tube diameter exactly.
export const reef = {
  half: 2.24,
  radius: 2.24 * (1 + Math.SQRT2),
  depth: -9.25,
  bend: 30.65,
  mouth: 20.6,
  hall: 27.8,
  grotto: 6.6,
  dome: 52.4,
}
export const crabBays = [
  { side: -1, s: reef.grotto },
  { side: 1, s: reef.dome },
] as const
function approach(side: Side) {
  const west = side < 0
  const gate = west ? 19.5 : 20.5,
    s = west ? 2 : -5.55,
    y = west ? 6.8 : 4.32,
    first = west ? 3.26 : 1.73,
    mid = west ? -1.9 : -2.8,
    turn = west ? 15 : 11.15
  return {
    gate,
    s,
    y,
    seam: gate + 0.58,
    entry: [flight(gate + 1.29, 27.84, y, first)],
    descent: [flight(s + 2.85, turn - 0.89, first, mid), flight(turn + 0.89, 25.06, mid, -7.13)],
    exit: [flight(27.78, 23.46, -7.13, reef.depth)],
  }
}
const west = approach(-1),
  east = approach(1)
export const reefGate = (side: Side) => (side < 0 ? west : east)
export function lobbyMargin(x: number, s: number) {
  const door = reefGate(x < 0 ? -1 : 1)
  return min(abs(x) - door.gate + 1.8, door.seam + 0.85 - abs(x), reef.half - abs(s - door.s))
}
export function octagon(x: number, s: number) {
  const a = abs(x),
    b = abs(s)
  return reef.radius - max(a, b, (a + b) * Math.SQRT1_2)
}
export function reefMargin(x: number, s: number) {
  const r = abs(x),
    { half: h, bend, hall, grotto, dome } = reef
  const door = reefGate(x < 0 ? -1 : 1)
  return max(
    rect(r, s, door.seam - 0.96, bend + h, door.s - h, door.s + h),
    rect(r, s, bend - h, bend + h, door.s - h, hall + h),
    min(bend + h - r, h - 0.14 - abs(s - hall)),
    min(h - 0.14 - r, s - grotto, dome - s),
    octagon(x, s - hall) - 0.21,
    octagon(x, s - grotto) - 0.21,
    octagon(x, s - dome) - 0.21,
  )
}
export function reefHeight(x: number, s: number, stepped = false) {
  const r = abs(x),
    door = reefGate(x < 0 ? -1 : 1)
  if (r < door.gate - 3 || s > reef.hall + reef.half + 1) return reef.depth
  if (s < door.s + reef.half) return flightLevel(door.entry, r, stepped)
  if (s > reef.hall - reef.half) return flightLevel(door.exit, r, stepped)
  return flightLevel(door.descent, s, stepped)
}
export function reefDistrict(x: number, s: number) {
  if (abs(x) > reef.mouth || (s < 5 && abs(x) > 15)) return 'Tide Steps'
  if (s > reef.dome - reef.radius) return 'Seabed Dome'
  if (s < reef.grotto + reef.radius) return 'Jellyfish Grotto'
  return 'Riverglass Arcade'
}

// Both climbs head upriver, turn out onto the cliff and double back above
// the waterfall. The topmost landings meet two level, chamfered gardens.
export const ridge = {
  entry: 16.85,
  half: 1.76,
  gate: 73,
  seam: 73.64,
  startY: 21.4,
  turn: 100,
  returnX: 30.65,
  inner: 26.8,
  outer: 51.3,
  south: 28,
  north: 56,
  corner: 3.45,
  y: 60,
  span: 42.5,
  width: 1.69,
  sag: 5.3,
}
export const millRoom = { x: -43.5, s: 47.28, yaw: 1.12, outer: 3.33, inner: 2.98 }
export const starRoom = { x: 43.35, s: 39.4, yaw: -1.29, outer: 4.09, inner: 3.73 }
export type SummitRoom = typeof millRoom
export function inSummitRoom(x: number, s: number, extra = 0) {
  const room = x < 0 ? millRoom : starRoom
  return (x - room.x) ** 2 + (s - room.s) ** 2 < (room.outer + extra) ** 2
}
export const climbs = {
  lower: [flight(74.18, 85, ridge.startY, 27.55), flight(87.25, 98.04, 27.55, 33.5)],
  bend: [flight(18.85, 28.65, 33.5, 38.85)],
  upper: [
    flight(98.08, 89.04, 38.85, 44.1),
    flight(87.33, 78.21, 44.1, 49.39),
    flight(76.55, 67.13, 49.39, 54.81),
    flight(65.49, 56.32, 54.81, ridge.y),
  ],
}
export function trailhead(x: number, s: number) {
  return min(ridge.half - abs(abs(x) - ridge.entry), s - ridge.gate + 1, ridge.seam + 0.9 - s)
}
export function gardenMargin(r: number, s: number) {
  const { inner, outer, north, south, corner } = ridge
  const a = min(r - inner, outer - r),
    b = min(s - south, north - s)
  const cut = r - inner < outer - r && north - s < s - south ? ridge.returnX - ridge.half - inner : corner
  return min(a, b, (a + b - cut) * Math.SQRT1_2)
}
export function ridgeMargin(x: number, s: number) {
  const r = abs(x),
    { half: h, entry, seam, turn, returnX, north, span, width, inner } = ridge
  return max(
    rect(r, s, entry - h, entry + h, seam - 0.98, turn + h),
    rect(r, s, entry - h, returnX + h, turn - h, turn + h),
    rect(r, s, returnX - h, returnX + h, north - 2, turn + h),
    gardenMargin(r, s),
    min(width - abs(s - span), inner + 1.2 - r),
  )
}
export function skybridgeHeight(x: number) {
  const t = clamp(abs(x) / ridge.inner)
  return ridge.y - ridge.sag * (1 - t * t)
}
export function ridgeHeight(x: number, s: number, stepped = false) {
  const r = abs(x),
    { north, entry, half, turn, returnX } = ridge
  if (s < north) return skybridgeHeight(x)
  if (r < entry + half && s > 69) return flightLevel(climbs.lower, s, stepped)
  if (s > turn - half && r < returnX - half) return flightLevel(climbs.bend, r, stepped)
  return flightLevel(climbs.upper, s, stepped)
}
export function ridgeDistrict(x: number, s: number) {
  if (s > ridge.north) return x < 0 ? 'West Ridge Trail' : 'East Ridge Trail'
  if (abs(x) < ridge.inner) return 'Ribbon Skybridge'
  if (inSummitRoom(x, s)) return x < 0 ? 'The Stone Mill' : 'The Orrery Dome'
  return x < 0 ? 'Windmill Meadow' : 'Brass Star Deck'
}
