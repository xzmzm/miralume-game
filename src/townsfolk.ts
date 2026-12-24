import { tea, SUMMIT } from './circuit.ts'
import { Walker } from './walker.ts'
import type { Painter } from './render.ts'
import { Paths, shops, entrance, HIGH, LOW } from './layout.ts'
import { type Point, Routes, distance } from './routes.ts'
import { PI, hypot, atan2, random, wrapAngle, damp } from './math.ts'
import type { Speaker } from './dialogue.ts'

const residents = [
  {
    name: 'Mina',
    a: { x: -15.4, s: 6.7 },
    b: { x: -16.5, s: 25.2 },
    speaker: 'mina',
  },
  {
    name: 'Ivo',
    a: { x: 16.4, s: 21.9 },
    b: { x: 16.1, s: -7.4 },
    speaker: 'ivo',
  },
  {
    name: 'Luz',
    a: { x: -15.3, s: HIGH - 0.68 },
    b: { x: 15.8, s: HIGH - 0.68 },
    speaker: 'luz',
  },
  {
    name: 'Noé',
    a: { x: 15.7, s: LOW + 0.59 },
    b: { x: -16.6, s: LOW + 0.59 },
    speaker: 'noe',
  },
  {
    name: 'Nia',
    a: { x: 18.36, s: 29 },
    b: { x: 16.97, s: 58.1 },
    speaker: 'nia',
  },
  {
    name: 'Rui',
    a: { x: -17.05, s: 55.8 },
    b: { x: -16.48, s: 33.2 },
    speaker: 'rui',
  },
] as const
export interface Local extends Point {
  yieldFrom?: Point
  body: Walker
  name: string
  speaker: Speaker
  vendor: boolean
  path: Point[]
  heading: number
  index: number
  direction: number
  wait: number
  speed: number
  wave: number
  conversationAge?: number
}
export class Neighbours {
  all: Local[] = []
  greeting?: Local
  paths: Paths
  constructor(g: Painter, routes: Routes) {
    this.paths = routes.paths
    const r = random(7253)
    residents.forEach(({ a, b, name, speaker }, i) => {
      const start = routes.find(a, b)
      if (start.length === 0) return
      const route = [a, ...start]
      const body = new Walker(g, i + 2)
      this.all.push({
        ...a,
        body,
        name,
        speaker,
        vendor: false,
        path: route,
        heading: i === 0 ? PI / 2 : 0,
        index: 1,
        direction: 1,
        wait: i === 0 ? 3 : r(0, 3),
        speed: r(0.65, 1.15),
        wave: 0,
      })
    })
    shops.forEach((sh, i) => {
      const x = sh.side * (entrance(sh) + sh.depth - 1.093)
      const body = new Walker(g, i + 9, true)
      this.all.push({
        x,
        s: sh.s - sh.side * 1.16,
        body,
        name: sh.name,
        speaker: sh.id,
        vendor: true,
        path: [],
        heading: -sh.side * PI * 0.5,
        index: 0,
        direction: 0,
        wait: 0,
        speed: 0,
        wave: 0,
      })
    })
  }
  closest(p: Point) {
    if (p.layer) return
    let best: Local | undefined,
      d = 2.42
    for (const n of this.all) {
      if (n.vendor) continue
      const q = distance(n, p)
      if (q >= d) continue
      let open = true
      for (let i = 1; i < 9; i++) {
        if (!this.paths.clear(p.x + ((n.x - p.x) * i) / 9, p.s + ((n.s - p.s) * i) / 9, 0.065)) {
          open = false
          break
        }
      }
      if (open) {
        d = q
        best = n
      }
    }
    return best
  }
  update(dt: number, t: number, p: Point, talking?: Local) {
    for (const n of this.all) {
      const a = n.body,
        dist = p.layer ? hypot(distance(n, p), tea.y - SUMMIT) : distance(n, p)
      const alive = dist < (n.vendor ? 31 : 67)
      a.root.visible = alive
      let advance = 0
      n.wait -= dt
      const engaging = n === talking || n === this.greeting
      n.conversationAge = engaging ? (n.conversationAge ?? 0) + dt : 0
      const greeting = engaging && n.conversationAge < 1.43
      if ((n === talking || dist < 1.56 || (greeting && dist < 3.1)) && !n.vendor) {
        n.heading = atan2(p.x - n.x, n.s - p.s)
        n.wave = damp(n.wave, greeting ? 1 : 0.12, 6, dt)
        if (dist < 1.23 && n !== talking) {
          // Yield the lane. Prefer a step perpendicular to the path, keeping
          // the route waypoint fixed and checking the terrace on both sides.
          const from = n.path[n.index - n.direction],
            to = n.path[n.index]
          const len = Math.max(0.01, distance(from, to))
          const xx = (to.s - from.s) / len,
            ss = (from.x - to.x) / len
          const side = (n.x - p.x) * xx + (n.s - p.s) * ss >= 0 ? 1 : -1
          const space = Math.min(1.07 - dist, dt * 2.91)
          if (space > 0) {
            let best: Point = n,
              clearance = dist
            for (const sign of [side, -side]) {
              const q = this.paths.move(n.x, n.s, xx * sign * space, ss * sign * space, 0.31)
              const d = distance(p, q)
              if (d > clearance) {
                clearance = d
                best = q
              }
              if (clearance > dist + 0.1 * space) break
            }
            if (clearance < 0.65 && dist > 0.001) {
              const q = this.paths.move(
                best.x,
                best.s,
                ((n.x - p.x) / dist) * (0.65 - clearance),
                ((n.s - p.s) / dist) * (0.65 - clearance),
                0.31,
              )
              if (distance(p, q) > clearance) best = q
            }
            if (!n.yieldFrom) n.yieldFrom = { x: n.x, s: n.s }
            advance = distance(n, best)
            n.x = best.x
            n.s = best.s
          }
        }
      } else if (!n.vendor) {
        n.wave = damp(n.wave, 0, 5, dt)
        const target = n.yieldFrom ?? n.path[n.index]
        const dx = target.x - n.x,
          ds = target.s - n.s
        const d = hypot(dx, ds)
        if (n.wait <= 0) {
          if (d < 0.032) {
            if (n.yieldFrom) {
              n.yieldFrom = undefined
            } else if (n.index === n.path.length - 1 || n.index === 0) {
              n.direction *= -1
              n.wait = 3.8
              n.heading = n.x < 0 ? PI / 2 : -PI / 2
              n.index += n.direction
            } else n.index += n.direction
          } else {
            advance = Math.min(d, dt * n.speed)
            n.heading = atan2(dx, -ds)
            n.x += (dx / d) * advance
            n.s += (ds / d) * advance
          }
        }
      } else {
        if (dist < 4 || engaging) n.heading = atan2(p.x - n.x, n.s - p.s)
        n.wave = damp(n.wave, greeting ? 0.99 : 0, 6, dt)
      }
      if (!alive) continue
      const y = this.paths.height(n.x, n.s)
      a.root.position.set(n.x, y, -n.s)
      a.root.rotation.y += wrapAngle(n.heading - a.root.rotation.y) * (1 - Math.exp(-6 * dt))
      a.pose(t, dt, advance, this.paths, 0, n.wave)
    }
  }
}
