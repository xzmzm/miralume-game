import { Paths, SOUTH } from './layout.ts'
import { cascade, eastBend, galleryMargin, layerAt, stairMargin, type Layer, tea } from './circuit.ts'
import { hypot, clamp, lerp, max } from './math.ts'
export interface Point {
  layer?: Layer
  x: number
  s: number
}
export function distance(a: Point, b: Point) {
  return hypot(a.x - b.x, a.s - b.s)
}
// Add just the rows occupied by the loft to the end of the ground grid.
// Both use identical cell spacing so the shared thresholds line up exactly.
const cell = 0.32,
  mid = Math.ceil((eastBend + cascade.half + 1) / cell),
  w = 2 * mid + 1,
  h = Math.ceil((cascade.s + cascade.half + 1 - SOUTH) / cell) + 1,
  loftStart = Math.floor((tea.s - tea.half - 1 - SOUTH) / cell),
  shift = (h - loftStart) * w,
  size = w * (h + Math.ceil((tea.half * 2 + 5) / cell))
const index = (p: Point) =>
  clamp(Math.round(p.x / cell) + mid, 0, w - 1) +
  w * clamp(Math.round((p.s - SOUTH) / cell), 0, h - 1) +
  (p.layer ? shift : 0)
function point(id: number): Point {
  const layer = id >= w * h ? 1 : 0
  return { x: ((id % w) - mid) * cell, s: Math.floor((id - layer * shift) / w) * cell + SOUTH, layer }
}
const neighbours = [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1]

// Stay near the centre of the narrow bends so the trailing camera can
// follow around a corner. This is a preference, never a collision barrier.
function nearWall(x: number, s: number) {
  if (s < 57) return false
  const gallery = galleryMargin(x, s)
  if (gallery > 0 && (x < -19.5 || x > 28 || s > 82)) return gallery < 1.52
  const stairs = stairMargin(x, s)
  return stairs > 0 && s > 70.8 && stairs < 0.91
}

// A* on the exact same walkable surfaces that keyboard movement uses.
// Roomier cells get a lower cost. Clear lines of sight replace grid zigzags.
export class Routes {
  cells = new Uint8Array(size)
  paths: Paths
  constructor(paths: Paths) {
    this.paths = paths
    for (let i = 0; i < size; i++) {
      const { x, s, layer = 0 } = point(i)
      if (layerAt(x, s, layer) !== layer || !paths.clear(x, s, 0.39, layer)) continue
      this.cells[i] =
        !layer && nearWall(x, s)
          ? 3
          : paths.clear(x, s, 0.92, layer)
            ? 1
            : paths.clear(x, s, 0.58, layer)
              ? 2
              : 3
    }
  }
  straight(a: Point, b: Point, r = 0.38, roomy = false) {
    const d = distance(a, b),
      n = Math.ceil(d / 0.094)
    let layer = a.layer ?? 0
    for (let j = 1; j <= n; j++) {
      const x = lerp(a.x, b.x, j / n),
        s = lerp(a.s, b.s, j / n)
      if ((roomy && !layer && nearWall(x, s)) || !this.paths.clear(x, s, r, layer)) return false
      layer = layerAt(x, s, layer)
    }
    return layer === (b.layer ?? 0)
  }
  nearest(goal: Point, maxRadius = 4, fromActor = false, reachable?: Uint8Array) {
    const center = index(goal)
    let best = -1,
      delta = maxRadius + 0.01
    const range = Math.ceil(maxRadius / cell)
    for (let i = -range; i <= range; i++)
      for (let j = -range; j <= range; j++) {
        const id = center + w * i + j
        if (!this.cells[id] || (reachable && !reachable[id])) continue
        const p = point(id),
          d = distance(p, goal)
        if (p.layer === (goal.layer ?? 0) && d < delta && (!fromActor || this.straight(goal, p, 0.312))) {
          delta = d
          best = id
        }
      }
    return best
  }
  find(from: Point, to: Point, maxSnap = 3) {
    const begin = this.nearest(from, 1.8, true)
    let end = this.nearest(to, maxSnap)
    if (begin < 0 || end < 0) return []
    let target = point(end)
    if (this.straight(from, target)) return [target]
    const cost = new Float32Array(size).fill(Infinity)
    const prev = new Int32Array(size).fill(-1),
      closed = new Uint8Array(size)
    const heap: { id: number; f: number }[] = []
    function push(id: number, f: number) {
      let i = heap.length
      heap.push({ id, f })
      while (i > 0) {
        const parent = Math.floor((i - 1) / 2)
        if (heap[parent].f <= f) break
        heap[i] = heap[parent]
        i = parent
      }
      heap[i] = { id, f }
    }
    function pop() {
      const id = heap[0].id,
        last = heap.pop()!
      if (heap.length) {
        let i = 0
        for (;;) {
          const l = i * 2 + 1,
            r = l + 1
          if (l >= heap.length) break
          const j = r < heap.length && heap[r].f < heap[l].f ? r : l
          if (heap[j].f > last.f) break
          heap[i] = heap[j]
          i = j
        }
        heap[i] = last
      }
      return id
    }
    cost[begin] = 0
    push(begin, 0)
    while (heap.length) {
      const cur = pop()
      if (cur === end) break
      if (closed[cur]) continue
      closed[cur] = 1
      const a = point(cur)
      for (let j = 0; j < 8; j++) {
        let id = cur + neighbours[j]
        if (!this.cells[id] && a.x > 23 && a.s > 62 && a.s < 72) {
          const p = point(id)
          const layer = layerAt(p.x, p.s, a.layer ?? 0)
          if (layer !== a.layer) id += layer ? shift : -shift
        }
        const c = this.cells[id]
        if (!c || closed[id]) continue
        const newCost = cost[cur] + (j < 4 ? 1 : Math.SQRT2) * (c === 3 ? 1.92 : c === 2 ? 1.13 : 1)
        if (cost[id] <= newCost) continue
        const b = point(id)
        if ((c > 1 || this.cells[cur] > 1 || a.layer !== b.layer) && !this.straight(a, b, 0.355)) continue
        cost[id] = newCost
        prev[id] = cur
        push(id, newCost + distance(b, target) / cell)
      }
    }
    if (end !== begin && prev[end] === -1) {
      // A tap on a chair may be closer to a tiny gap behind the furniture
      // than to the aisle. Reuse the cells explored by the failed search.
      end = this.nearest(to, maxSnap, false, closed)
      if (end < 0) return []
      target = point(end)
    }
    const route = [target]
    for (let id = end; id !== begin; ) {
      id = prev[id]
      if (id < 0) return []
      route.push(point(id))
    }
    const short: Point[] = []
    let anchor = from,
      at = route.length - 1
    while (at >= 0) {
      let i = max(0, at - 57)
      while (i < at && !this.straight(anchor, route[i], 0.442, true)) i++
      if (!this.straight(anchor, route[i], 0.318)) {
        i = at
        if (!this.straight(anchor, route[i], 0.314)) return []
      }
      anchor = route[i]
      short.push(anchor)
      at = i - 1
    }
    return short
  }
}
