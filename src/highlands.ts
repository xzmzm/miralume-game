import * as T from 'three'
import { Batch, Geo } from './geo.ts'
import type { Painter } from './render.ts'
import { v, type V, type RNG, sin, cos, PI, lerp, tint, random, abs } from './math.ts'
import { banks, type Side } from './layout.ts'
import { rockX } from './terrain.ts'
import { stair } from './circuit.ts'
import {
  climbs,
  ridge,
  ridgeMargin,
  ridgeHeight,
  skybridgeHeight,
  flightLevel,
  type Flight,
} from './trails.ts'
import { deep, ivory, bronze, lantern, railLine, rail, standard, stucco } from './stonework.ts'
import { label } from './furnish.ts'
import { hanging, shrub } from './botany.ts'
import { stairRun, type Run, rose } from './trailwork.ts'

const { entry, half: h, gate, turn, returnX, north, inner, span, width, y } = ridge
const oak = 0x75442c,
  copper = 0xd2994e,
  rope = 0x996539
const flagColors = [0xe25639, 0xf4ac37, 0xfef4d0, 0x18a595, 0x307a9b]
function archway(b: Batch, origin: V, yaw: number, front: number, back: number, r: RNG, bridge = false) {
  const at = (u: number, k: number, d = 0) =>
    v(origin.x + cos(yaw) * u + sin(yaw) * d, origin.y + k, origin.z - sin(yaw) * u + cos(yaw) * d)
  // At the lower gates the camera follows one flight below the walker.
  // Hang the board high enough to see up the first flight as it passes.
  const rise = origin.y === ridge.startY ? 1.36 : 0
  const w = bridge ? 2.04 : 1.89,
    high = bridge ? 5.77 : 4.09 + rise
  for (const d of banks) {
    b.box(at(d * w, high * 0.5), 0.282, high, 0.306, oak, 'oak', yaw)
    b.box(at(d * w, 0.36), 0.47, 0.724, 0.48, stucco, 'stone', yaw)
    b.box(at(d * w, 0.81), 0.403, 0.18, 0.41, deep, 'gold', yaw)
    for (const k of [0.88, 1.03, high - 0.53, high - 0.11])
      b.box(at(d * w, k), 0.356, 0.074, 0.354, copper, 'gold', yaw)
    b.beam(at(d * w, high - 1.34), at(d * (w - 0.93), high - 0.18), 0.19, 0.175, oak, 'oak')
    b.rod(at(d * w, high - 0.3, 0.51), at(d * w, high - 0.3, -0.52), 0.049, 0.062, bronze, 'gold')
    for (const f of banks) {
      b.rod(at(d * w, high - 0.3, 0.47 * f), at(d * w, high - 0.843, 0.47 * f), 0.018, 0.022, copper, 'gold')
      lantern(b, at(d * w, high - 0.91, 0.47 * f), 0.94)
    }
    b.col(at(d * w, 0).x, origin.y + high, at(d * w, 0).z, 0.294, 0.21, copper, 'gold', 8, 0.033)
    b.oval(at(d * w, high + 0.316), 0.109, 0.184, 0.109, copper, 'gold')
  }
  b.box(at(0, high - 0.16), 2 * w + 1.32, 0.266, 0.346, deep, 'oak', yaw)
  b.box(at(0, high + 0.065), 2 * w + 1.58, 0.16, 0.5, oak, 'oak', yaw)
  b.box(at(0, high + 0.164), 2 * w + 1.41, 0.058, 0.41, copper, 'gold', yaw)
  const signH = bridge ? 3.94 : 3.22 + rise
  for (const d of banks) b.rod(at(d, high - 0.24), at(d, signH + 0.33), 0.027, 0.026, copper, 'gold')
  label(b, at(0, signH, 0.054), yaw, front, 2.96, 0.76)
  label(b, at(0, signH, -0.054), yaw + PI, back, 2.96, 0.76, false)
  if (!bridge)
    for (let i = -4; i <= 4; i++) {
      shrub(b, r, at(i * 0.532, high + 0.15), r(0.46, 1.05), i % 2 ? 0 : 13, 4)
      if (abs(i) >= 3) hanging(b, r, at(i * 0.54, high + 0.11, 0.17), 0.81, r(0.65, 1.35), yaw, 5)
    }
}

function climb(b: Batch, side: Side, r: RNG) {
  const along =
    (x: number): Run =>
    (u, k, y) =>
      v(side * (x + k), y, -u)
  const across: Run = (u, k, y) => v(side * u, y, -turn - k)
  const path = (at: Run, from: number, to: number, flights: Flight[], bend = false) => {
    stairRun(b, at, from, to, h, flights, false)
    const n = Math.ceil((to - from) / 1.62)
    for (const d of banks) {
      const edge = Array.from({ length: n + 1 }, (_, i) => {
        const u = lerp(from, to, i / n)
        return at(u, d * (h - 0.064), flightLevel(flights, u) + 0.032)
      })
      // The handrail follows the smooth incline. Sink its feet through
      // the half-step between that incline and the actual stone treads.
      rail(b, edge, 1.04, 1.22, false, 0.14)
      for (let i = 2; i < n; i += 5) {
        const p = edge[i]
        if (d === -1) {
          standard(b, p.clone().add(v(0, -0.14, 0)), 2.39)
          hanging(
            b,
            r,
            p.clone().add(bend ? v(0, 0, 0.11) : v(-side * 0.11, 0, 0)),
            2.37,
            r(1.4, 3.51),
            bend ? 0 : (-side * PI) / 2,
            r.pick([4, 5, 12]),
          )
        } else {
          const a = lerp(from, to, i / n)
          const pos = at(a, h + 0.26, flightLevel(flights, a))
          b.box(pos, 0.52, 0.71, 0.52, stucco, 'stone')
          b.beam(at(a, h - 0.18, pos.y - 0.41), at(a, h + 0.57, pos.y - 0.41), 0.61, 0.15, ivory, 'stone')
          shrub(b, r, pos.clone().add(v(0, 0.34, 0)), 0.78, 13)
        }
      }
    }
    // The cross-flight spans a gap. Tie its ends into the two landings
    // instead of sending the joists straight out over the river.
    if (bend) {
      for (const d of banks) {
        const chord = (u: number) => at(u, d * (h - 0.28), flightLevel(flights, u) - 0.71)
        b.beam(chord(from - 0.38), chord(to + 0.38), 0.29, 0.42, oak, 'oak')
      }
      return
    }
    // Bed each bracket in the actual cliff. At the tea stairs short
    // masonry piers take the load in front of the glazed stairwell.
    const lower = flights === climbs.lower
    for (let j = lower ? 0 : 1; j < n; j += 2) {
      const u = lerp(from, to, (j + 0.45) / n),
        k = flightLevel(flights, u)
      const pier = side > 0 && lower && u < stair.end + 1.2
      const anchor = (y: number) => {
        const x = pier ? stair.low - stair.half - 1 : side * rockX(side, u, y) + 1.14
        return v(side * x, y, -u)
      }
      const tip = at(u, -h + 0.36, k - 0.61)
      const socket = anchor(k - 0.61)
      if (pier) {
        const base = ridge.startY - 5.4
        b.col(socket.x, base, socket.z, socket.y - base, 0.43, stucco, 'stone', 8)
        b.box(anchor(socket.y - 0.24), 1.05, 0.3, 1.05, ivory, 'stone')
      }
      b.beam(tip, socket, 0.36, 0.37, oak, 'oak')
      b.beam(tip, anchor(k - 2.48), 0.26, 0.241, deep, 'oak')
    }
  }
  path(along(entry), gate, turn - h, climbs.lower)
  path(across, entry + h, returnX - h, climbs.bend, true)
  path(along(returnX), north, turn - h, climbs.upper)
  for (const [x, k, dir] of [
    [entry, 33.5, -1],
    [returnX, 38.85, 1],
  ]) {
    const p = v(side * x, k, -turn)
    b.box(p.clone().add(v(0, -0.382, 0)), 2 * h, 0.764, 2 * h, ivory, 'stone')
    rose(b, p, 1.35, side < 0 ? 0x9e5432 : deep)
    const out = side * dir
    railLine(b, v(p.x - h, k, p.z - h), v(p.x + h, k, p.z - h))
    railLine(b, v(p.x + out * h, k, p.z - h), v(p.x + out * h, k, p.z + h))
    standard(b, v(p.x + out * (h - 0.12), k, p.z - h + 0.12), 2.66)
  }
  const summit = side === -1 ? 21 : 22,
    down = side === -1 ? 24 : 25
  archway(b, v(side * entry, ridge.startY, -gate - 0.54), 0, summit, down, r)
  archway(b, v(side * returnX, y, -north + 0.41), PI, summit, down, r)
}
export function ridgeTrails(g: Painter) {
  const r = random(9432)
  for (const d of banks) {
    const b = new Batch()
    climb(b, d, r)
    b.trim(['leaf'], (x, k, z) => ridgeMargin(x, -z) > 0.11 && k - ridgeHeight(x, -z) < 2.07)
    b.finish(g.materials, g.scene, 1, 'Ridge trail')
  }
}

// The sag is shared by the floor, guide and collision. Only the streamers
// move in the gusts so a stationary player always has a stable footing.
export function skybridge(g: Painter) {
  const b = new Batch(),
    r = random(443799)
  const p = (x: number, z: number, up = 0) => v(x, skybridgeHeight(x) + up, -span + z)
  // A recessed timber bed is visible between individual floorboards.
  b.geo('oak').grid(166, 1, (u, t) => ({
    p: p(lerp(-inner, inner, u), lerp(-width, width, t), -0.069),
    c: 0x4a2b1c,
  }))
  const n = 166
  for (let i = 0; i < n; i++) {
    const a = lerp(-inner, inner, i / n),
      z = lerp(-inner, inner, (i + 1) / n),
      mid = (a + z) / 2
    b.beam(
      p(a + 0.0075, 0, -0.071),
      p(z - 0.0075, 0, -0.071),
      2 * width + 0.28 + r(-0.05, 0.07),
      0.143,
      tint(0xb67742, r(0.74, 1.1)),
      'oak',
    )
    for (const d of banks) {
      const q = p(mid, d * (width - 0.19), 0)
      b.col(q.x, q.y - 0.012, q.z, 0.024, 0.034, bronze, 'gold', 6)
      if (i % 4 === 0) b.beam(p(a, d * width, -0.195), p(z, d * width, -0.195), 0.31, 0.104, oak, 'oak')
    }
  }
  const flags = new Geo()
  for (const side of banks) {
    const cross = side * (width - 0.03)
    const post = (x: number, dy: number, offset = 0) => p(x, cross + side * offset, dy)
    const cable = (x: number) => post(x, 2.52 + 3.06 * (x / inner) ** 2, 0.228)
    const line = Array.from({ length: 37 }, (_, j) => lerp(-inner, inner, j / 36))
    b.tube(line.map(cable), 0.073, rope, 'oak', 9)
    for (const [k, w] of [
      [-0.176, 0.13],
      [0.29, 0.037],
      [0.64, 0.036],
      [1.04, 0.062],
    ])
      b.tube(
        line.map((x) => post(x, k)),
        w,
        k < 0 ? oak : rope,
        'oak',
        7,
      )
    for (const [i, x] of line.entries()) {
      b.rod(post(x, -0.19), post(x, 1.12), 0.061, 0.054, oak, 'oak')
      b.rod(post(x, 1.09), cable(x), 0.025, 0.022, rope, 'oak')
      for (const up of [-0.18, 0.22, 0.62, 1.01])
        b.rod(post(x, up - 0.042), post(x, up + 0.046), 0.073, 0.073, 0xcfae75, 'gold', 7)
      if (i % 6 === 2) lantern(b, post(x, 1.42), 0.79)
      if (i % 2 === 0 || !i) continue
      const root = cable(x),
        length = r(0.78, 1.52)
      const c = r.pick(flagColors)
      for (const direction of banks)
        flags.grid(2, 11, (u, t) => {
          const d = (u - 0.5) * (0.192 - 0.051 * t)
          const q = root
            .clone()
            .add(
              v(
                d + direction * (0.109 + t * 0.094) + 0.16 * t,
                -t * length + 0.106 * t * sin(4 * t + i) + 0.093 * abs(u - 0.5) * t ** 8,
                side * t * 0.29 + 0.33 * t,
              ),
            )
          return { p: q, c: tint(c, u === 0.5 ? 1.06 : 0.84), uv: [i, t] }
        })
    }
    const x = side * inner
    archway(b, v(x, y, -span), (-side * PI) / 2, side < 0 ? 21 : 22, 23, r, true)
  }
  b.finish(g.materials, g.scene, 1, 'Ribbon Skybridge')
  const material = g.shader(
    `
    uniform float time;
    varying vec3 world;
    varying vec3 pigment;
    void main(){
      world=position;
      float t=uv.y;
      float wave=position.x*.6+time*2.43-t*5.7;
      float gust=.5+.36*sin(.6*time+position.x*.16)+.21*cos(.95*time);
      world.z+=t*(.39+.46*gust+.1*sin(wave*1.7));
      world.x+=t*(.156*sin(wave)+.28*gust);
      world.y+=t*(.12+.42*gust+.136*cos(wave));
      pigment=color;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    `
    varying vec3 world;
    varying vec3 pigment;
    void main(){
      vec3 n=normalize(cross(dFdx(world),dFdy(world)));
      vec3 c=pigment*pigment*(.66*skylight+sunlight*(.35+.54*abs(dot(n,sunDir))));
      gl_FragColor=vec4(air(c,world,normalize(cameraPosition-world)),1.);
    }`,
    {},
    { side: T.DoubleSide, vertexColors: true },
  )
  const mesh = new T.Mesh(flags.bake(), material)
  mesh.name = 'Wind ribbons'
  g.scene.add(mesh)
}
