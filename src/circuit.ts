// All dimensions are in world metres, with s increasing up the canyon.
// The original high bridge and tea house anchor the ends of the walk.
import { abs, clamp, max, min, PI, sin, sqrt } from './math.ts'
import { REEF, RIDGE, reef, reefGate, ridge, rect, tread, type Flight } from './trails.ts'
export { tread, type Flight }

export const HIGH = 59,
  SUMMIT = ridge.startY
export const cascade = { s: 89, y: 12.4, rise: 1.3, left: -12.5, right: 10.8, half: 1.96 }
export const westGate = -19.5,
  westBend = -29,
  eastBend = 32.6
export const tea = { s: 64.8, half: 5.65, x: 26.75, y: SUMMIT + 5.47, center: 21.75, radius: 5.45 }
export const stair = {
  low: 22.45,
  high: 25.25,
  half: 1.21,
  door: tea.s + tea.half,
  start: 72.1,
  turn: 76.65,
  end: 79.45,
  mid: (SUMMIT + tea.y) / 2,
}
export type Layer = 0 | 1 | typeof REEF | typeof RIDGE
// The coordinates along a flight may run in either direction. The ends
// between consecutive runs are level, including the square turning halls.
export const descent: Flight[] = [
  { a: -20.9, b: -26.5, from: SUMMIT, to: 19.24, steps: 13 },
  { a: 62, b: 71.4, from: 19.24, to: 15.82, steps: 20 },
  { a: 74, b: 83.4, from: 15.82, to: cascade.y, steps: 20 },
]
export const ascent: Flight[] = [
  { a: 12.45, b: 20.15, from: cascade.y, to: 15.72, steps: 19 },
  { a: 22, b: 29.7, from: 15.72, to: 19.04, steps: 19 },
  { a: 86.4, b: 77.95, from: 19.04, to: 22.955, steps: 22 },
  { a: 76.05, b: 67.6, from: 22.955, to: tea.y, steps: 22 },
]
export const teaFlights: Flight[] = [
  { a: stair.start, b: stair.turn, from: SUMMIT, to: stair.mid, steps: 15 },
  { a: stair.turn, b: stair.start, from: stair.mid, to: tea.y, steps: 15 },
]
export function cascadeLevel(x: number) {
  const t = clamp((x - cascade.left) / (cascade.right - cascade.left))
  return cascade.y + cascade.rise * sin(t * PI)
}

// Each pair of walkable layers extends past its shared, level threshold.
// A bridge crossing a street in plan never counts as a change of floor.
const backSeam = tea.x + 1.7,
  stairSeam = stair.door + 1.02
export function layerAt(x: number, s: number, previous: Layer): Layer {
  const r = abs(x)
  if (previous === RIDGE)
    return s > ridge.gate - 0.5 && s <= ridge.seam && abs(r - ridge.entry) < ridge.half ? 0 : RIDGE
  if (previous === REEF) {
    const door = reefGate(x < 0 ? -1 : 1)
    return r <= door.seam && abs(s - door.s) < reef.half && r > door.gate - 1 ? 0 : REEF
  }
  if (previous === 1) return x < backSeam && s < stairSeam ? 1 : 0
  if (s > ridge.seam && s < ridge.seam + 1 && abs(r - ridge.entry) < ridge.half) return RIDGE
  if (s < 5) {
    const door = reefGate(x < 0 ? -1 : 1)
    if (r > door.seam && r < door.seam + 1 && abs(s - door.s) < reef.half) return REEF
  }
  if (x > tea.x + 0.43 && x < backSeam && abs(s - tea.s) < cascade.half) return 1
  if (s > stair.door + 0.29 && s < stairSeam && abs(x - stair.high) < stair.half) return 1
  return 0
}
export function loftMargin(x: number, s: number) {
  const u = min(0, x - tea.center) / tea.radius,
    w = (s - tea.s) / tea.half
  const lounge = min((1 - sqrt(u * u + w * w)) * tea.radius - 0.12, tea.x - x)
  return max(
    lounge,
    rect(x, s, tea.x - 1.5, backSeam + 1, tea.s - cascade.half, tea.s + cascade.half),
    rect(x, s, stair.high - stair.half, stair.high + stair.half, stair.door - 1.5, stairSeam + 1),
  )
}
export function galleryMargin(x: number, s: number) {
  const h = cascade.half
  return max(
    rect(x, s, westBend - h, westGate + 1.8, HIGH - h, HIGH + h),
    rect(x, s, westBend - h, westBend + h, HIGH - h, cascade.s + h),
    rect(x, s, westBend - h, eastBend + h, cascade.s - h, cascade.s + h),
    rect(x, s, eastBend - h, eastBend + h, tea.s - h, cascade.s + h),
    rect(x, s, backSeam - 1, eastBend + h, tea.s - h, tea.s + h),
  )
}
export function stairMargin(x: number, s: number) {
  const { low, high, half, door, end, turn } = stair
  return max(
    rect(x, s, low - half, low + half, door - 1.6, end),
    rect(x, s, high - half, high + half, stairSeam - 0.62, end),
    rect(x, s, low - half, high + half, turn, end),
  )
}

export function galleryHeight(x: number, s: number, stepped = false) {
  if (x < cascade.left) {
    if (s < HIGH + cascade.half) return tread(descent[0], x, stepped)
    return tread(descent[s < descent[2].a ? 1 : 2], s, stepped)
  }
  if (x > cascade.right) {
    if (s > cascade.s - cascade.half) return tread(ascent[x < ascent[1].a ? 0 : 1], x, stepped)
    return tread(ascent[s > ascent[3].a ? 2 : 3], s, stepped)
  }
  return cascadeLevel(x)
}
export function stairHeight(x: number, s: number, stepped = false) {
  return tread(teaFlights[x < (stair.low + stair.high) / 2 ? 0 : 1], s, stepped)
}
export function onSpan(x: number, s: number) {
  return abs(s - cascade.s) <= cascade.half && x >= cascade.left && x <= cascade.right
}
export function inPassage(x: number, s: number) {
  return (
    s > HIGH - cascade.half && !onSpan(x, s) && (x < westGate || x > tea.x || s > cascade.s - cascade.half)
  )
}
export function inStairwell(x: number, s: number) {
  return x > stair.low - stair.half && x < stair.high + stair.half && s > stair.door && s <= stair.end
}
// Resolve the camera in world space. A boom can span the stair landing
// or the mouth of a gallery even while the player stands outside it.
export function circuitSolid(x: number, y: number, s: number) {
  // The approach is still the open west terrace up to the front of
  // the stone jambs. Avoid treating the doorway's overlap as a wall.
  if (x > westGate + 0.39 && x < westGate + 1 && abs(s - HIGH) < 2.36) return y < SUMMIT + 0.19
  if (s > 82 || (x < westGate + 0.92 && s > HIGH - 2.35 && s < HIGH + 2.35) || x < -24 || x > backSeam) {
    const dy = y - galleryHeight(x, s)
    if (x >= cascade.left + 0.31 && x <= cascade.right - 0.31 && s > 82)
      return dy < 0.19 && abs(s - cascade.s) < cascade.half + 0.31
    const d = galleryMargin(x, s)
    // Arch haunches curve down at the sides.
    return d < 0.22 || dy < 0.23 || dy > min(4.02, 2.58 + d * 1.52)
  }
  if (x > tea.x && s < stair.door && y <= tea.y - 0.48) return true
  if (x > stair.low - stair.half - 0.41 && s > stair.door - 0.34) {
    if (s < stairSeam && y > tea.y - 0.3)
      return loftMargin(x, s) < 0.18 || y < tea.y + 0.2 || y > tea.y + 3.88
    if (s < stair.door && abs(x - stair.low) > stair.half) return true
    return stairMargin(x, s) < 0.18 || y < stairHeight(x, s) + 0.22 || y > tea.y + 3.88
  }
  if (y > tea.y - 0.48 && x > 14 && abs(s - tea.s) < tea.half + 1.2) {
    if (x < tea.center && loftMargin(x, s) < -0.4) return false
    if (x > tea.center && loftMargin(x, s) < 0.15) return true
    return y < tea.y + 0.2 || y > tea.y + 3.88
  }
}
