import * as T from 'three'
import type { Painter } from './render.ts'
import { Batch } from './geo.ts'
import { cos, sin, rot, lerp, PI, v, type V, tint, random } from './math.ts'
import { banks, type Paths } from './layout.ts'
import { ivory, bronze, deep } from './stonework.ts'
import { rose } from './trailwork.ts'
import { bench, label } from './furnish.ts'
import { REEF, reef, crabBays } from './trails.ts'

const { half: h, depth: y, radius: r, hall, dome, grotto, mouth } = reef
const brass = 0xe0b96b,
  enamel = 0x164349,
  blue = 0x187781,
  pearl = 0x99f8e4
type Frame = (along: number, cross: number, up: number) => V

function globe(b: Batch, p: V, scale = 1) {
  const { x, y, z } = p
  b.col(x, y - 0.215 * scale, z, 0.13 * scale, 0.144 * scale, enamel, 'gold', 10, 0.19 * scale)
  b.oval(p, 0.14 * scale, 0.18 * scale, 0.14 * scale, 0xffcf7e, 'light', 0, 12)
  b.ring(p, 0.151 * scale, 0.012 * scale, brass)
  b.col(x, y + 0.12 * scale, z, 0.074 * scale, 0.15 * scale, brass, 'gold', 10, 0.074 * scale)
}

// Transparent sections sit between actual metal hoops. The parapets are
// intentionally low, so the reef stays visible even to a seated visitor.
function rail(b: Batch, a: V, z: V, lit: boolean) {
  const p = (u: number, dy: number) =>
    v()
      .lerpVectors(a, z, u)
      .add(v(0, dy, 0))
  b.beam(p(0, 0.107), p(1, 0.107), 0.23, 0.214, enamel, 'gold')
  b.beam(p(0, 0.196), p(1, 0.196), 0.251, 0.024, brass, 'gold')
  b.beam(p(0, 0.122), p(1, 0.122), 0.242, 0.018, pearl, 'light')
  for (const f of [0.34, 0.72]) b.rod(p(0, f), p(1, f), 0.019, 0.019, brass, 'gold', 7, false)
  const n = Math.ceil(a.distanceTo(z) / 2.16)
  for (let j = 0; j < n; j++) {
    b.rod(p(j / n, 0.2), p(j / n, 0.76), 0.041, 0.029, brass, 'gold')
    if (lit && !j) globe(b, p(0, 0.882), 0.85)
  }
}
function tube(b: Batch, at: Frame, length: number, direction: number, tile: number, backTile: number) {
  const n = Math.ceil(length / 4.14),
    step = length / n
  const a = (u: number, theta: number, delta = 0) =>
    at(u, cos(theta) * (h + delta), h + sin(theta) * (h + delta))
  const rand = random(357 + tile)
  // The plank walk has glazed strips along both edges. Inlaid brass
  // diamonds mark the axis in the darker runs between the lanterns.
  const boards = Math.ceil(length / 0.32)
  b.beam(at(0, 0, -0.117), at(length, 0, -0.117), 3.128, 0.127, enamel, 'oak')
  for (let j = 0; j < boards; j++) {
    const u = (length * (j + 0.5)) / boards
    b.beam(
      at(u, -1.575, -0.108),
      at(u, 1.575, -0.108),
      length / boards - 0.008,
      0.216,
      tint(0xb97842, rand(0.81, 1.16)),
      'oak',
    )
    for (const d of banks)
      b.col(at(u, d * 1.39, 0).x, y, at(u, d * 1.39, 0).z, 0.008, 0.019, brass, 'gold', 5)
  }
  for (const d of banks) {
    b.beam(at(0, d * 1.55, -0.018), at(length, d * 1.55, -0.018), 0.071, 0.051, brass, 'gold')
    b.beam(at(0, d * 1.635, -0.025), at(length, d * 1.635, -0.025), 0.102, 0.058, enamel, 'gold')
    b.beam(at(0, d * 1.644, 0.006), at(length, d * 1.644, 0.006), 0.028, 0.008, pearl, 'light')
    b.geo('pane').quad(
      at(0, d * 1.59, 0),
      at(length, d * 1.59, 0),
      at(length, d * h, 0),
      at(0, d * h, 0),
      0x58e9ea,
    )
  }
  for (let i = 0; i <= n; i++) {
    const u = i * step,
      end = i === 0 || i === n
    const hoop = (offset: number, thick: number, c: number, delta = 0) =>
      b.tube(
        Array.from({ length: 29 }, (_, k) => a(u + offset, (PI * k) / 28, delta)),
        thick,
        c,
        'gold',
        7,
      )
    hoop(0, end ? 0.153 : 0.092, enamel)
    for (const d of banks) {
      hoop(d * (end ? 0.123 : 0.078), 0.024, brass, -0.041)
      const p = at(u, d * h, 0)
      b.col(p.x, p.y, p.z, h + 0.03, end ? 0.152 : 0.104, enamel, 'gold')
      for (const dy of [0.26, 1.88, 2.05, h - 0.04]) b.col(p.x, y + dy, p.z, 0.063, 0.142, brass, 'gold')
      if (!end) {
        const plate = at(u, d * (h - 0.081), h - 0.27)
        b.oval(plate, 0.089, 0.131, 0.089, pearl, 'light')
      }
    }
    if (end) {
      const yaw = direction + (i === 0 ? PI : 0)
      const p = at(u, 0, 3.74),
        front = v(sin(yaw), 0, cos(yaw))
      for (const d of banks) b.rod(at(u, d * 0.91, 3.93), at(u, d * 0.91, 4.31), 0.018, 0.023, brass, 'gold')
      label(b, p.clone().addScaledVector(front, 0.056), yaw, i === 0 ? backTile : tile, 2.52, 0.599)
      label(
        b,
        p.clone().addScaledVector(front, -0.056),
        yaw + PI,
        i === 0 ? tile : backTile,
        2.52,
        0.599,
        false,
      )
    }
    if (i === n) break
    const pane = b.geo('pane')
    pane.grid(32, 1, (t, f) => ({ p: a(u + f * step, PI * t), c: 0x89ffff }))
    for (const d of banks) {
      const w = d * h
      pane.quad(at(u, w, 0), at(u + step, w, 0), at(u + step, w, h), at(u, w, h), 0x83f2ff)
      rail(b, at(u, d * (h - 0.068), 0), at(u + step, d * (h - 0.068), 0), true)
      b.rod(at(u, w, h), at(u + step, w, h), 0.032, 0.032, brass, 'gold', 7, false)
      b.beam(
        at(u + step * 0.5, d * 1.615, -0.07),
        at(u + step * 0.5, d * h, -0.07),
        0.06,
        0.125,
        bronze,
        'gold',
      )
    }
    const mark = at(u + 0.5 * step, 0, 0.008)
    b.box(mark, 0.313, 0.011, 0.313, brass, 'gold', PI / 4)
    b.box(mark.clone().add(v(0, 0.011, 0)), 0.236, 0.009, 0.236, deep, 'gold', PI / 4)
    b.ring(mark.clone().add(v(0, 0.019, 0)), 0.08, 0.011, brass)
  }
}

function pavilion(b: Batch, paths: Paths, s: number) {
  const cross = s === hall
  const p = (a: number, radius: number, k: number) => v(sin(a) * radius, y + k, -s - cos(a) * radius)
  const pane = b.geo('pane')
  const corner = Math.hypot(r, h),
    capHeight = cross ? 2.42 : 3.28,
    crown = h * 2
  const center = p(0, 0, 0)
  const color = s === grotto ? 0x534684 : blue
  b.col(0, y - 0.44, -s, 0.411, corner, deep, 'stone', 8)
  // Fan the floor from the centre and repeat the same eight compass
  // directions in the glazed roof above.
  for (let i = 0; i < 8; i++) {
    const angle = (PI * i) / 4,
      lo = angle - PI / 8,
      hi = angle + PI / 8
    const open = cross ? i % 2 === 0 : i === (s === dome ? 4 : 0)
    const side = (t: number, up: number, scale = 1) =>
      p(lo, corner * scale, up).lerp(p(hi, corner * scale, up), t)
    const roof = (t: number, w: number) => {
      const edge = side(t, 0)
      const a = w * PI * 0.5
      const wave = Math.sin(PI * t) * Math.sin(PI * w) * 0.086
      return v(edge.x * cos(a), y + crown + capHeight * sin(a) + wave, -s + (edge.z + s) * cos(a))
    }
    b.geo('stone').tri(center, side(0, 0), side(1, 0), ivory, 0xb7b498, 0xb7b498)
    const cornerP = side(0, 0)
    b.col(cornerP.x, y, cornerP.z, crown, 0.115, enamel, 'gold')
    for (const up of [0.18, 0.87, crown - 0.24, crown - 0.1])
      b.col(cornerP.x, y + up, cornerP.z, 0.072, 0.162, brass, 'gold')
    b.beam(side(0, crown), side(1, crown), 0.16, 0.154, enamel, 'gold')
    b.rod(side(0, crown - 0.075, 0.988), side(1, crown - 0.075, 0.988), 0.024, 0.024, brass, 'gold')
    if (!open) {
      pane.grid(4, 3, (t, w) => ({ p: side(t, w * crown), c: 0x7cd8eb }))
      rail(b, side(0, 0, 0.976), side(1, 0, 0.976), true)
      b.beam(side(0, 0.007, 0.879), side(1, 0.007, 0.879), 0.16, 0.016, color, 'stone')
      for (let j = 0; j < 8; j++)
        b.box(side((j + 0.5) / 8, 0.017, 0.88), 0.096, 0.009, 0.096, brass, 'gold', angle + PI / 4)
    } else {
      // Fill the two crescents outside the circular top of each tube.
      b.geo('gold').grid(24, 1, (t, w) => ({
        p: side((1 - cos(t * PI)) * 0.5, lerp(h + h * sin(t * PI), crown, w)),
        c: enamel,
      }))
    }
    pane.grid(8, 16, (u, w) => ({ p: roof(u, w), c: 0x9eeeff }))
    b.tube(
      Array.from({ length: 19 }, (_, j) => roof(0, j / 18)),
      0.068,
      brass,
      'gold',
      7,
      0.031,
    )
    b.tube(
      Array.from({ length: 9 }, (_, j) => roof(j / 8, 0.587)),
      0.028,
      enamel,
      'gold',
    )
  }
  const oculus = center.clone().add(v(0, crown + capHeight - 0.043, 0))
  b.ring(oculus, 0.6, 0.076, brass, 'gold', 0, 36)
  b.ring(oculus, 0.434, 0.034, pearl, 'light', 0, 32)
  b.ring(oculus, 0.29, 0.054, enamel)
  rose(b, center, cross ? 2.37 : 1.94, color)
  for (const size of [2.69, 2.86, 3.04])
    b.ring(v(0, y + 0.009, -s), size, 0.017, size === 2.86 ? brass : deep, 'gold', 0, 64)
  if (!cross) {
    for (const d of banks) {
      const crabs = crabBays.some((bay) => bay.side === d && bay.s === s)
      bench(
        b,
        paths,
        v(d * 3.53, y, -s),
        (d * PI) / 2,
        true,
        REEF,
        crabs ? 'Sit to watch the crabs' : 'Sit by the glass',
      )
    }
  }
}

// A brass viewing port at each entry in the notebook. It is set into the
// lower rail, leaving the view through the pane completely unobstructed.
function eyepiece(b: Batch, x: number, s: number, yaw: number) {
  const at = (a: number, k: number, d: number) =>
    v(x + cos(yaw) * a + sin(yaw) * d, y + k, -s - sin(yaw) * a + cos(yaw) * d)
  b.col(x, y, -s, 0.91, 0.06, enamel, 'gold')
  b.col(x, y + 0.22, -s, 0.084, 0.125, brass, 'gold')
  b.col(x, y + 0.8, -s, 0.118, 0.121, brass, 'gold')
  b.oval(at(0, 1.007, 0), 0.249, 0.249, 0.07, enamel, 'gold', yaw)
  for (const ring of [0.169, 0.232]) b.ring(at(0, 1.007, 0.044), ring, 0.019, brass, 'gold', rot(PI / 2, yaw))
  for (const d of banks)
    b.tube(
      Array.from({ length: 13 }, (_, i) => at((i - 6) * 0.022, 1.01 + d * 0.072 * sin((i * PI) / 12), 0.068)),
      0.01,
      pearl,
      'light',
    )
  b.oval(at(0, 1.007, 0.069), 0.04, 0.04, 0.018, pearl, 'light', yaw)
}

export function underwaterWalk(g: Painter, paths: Paths, parent: T.Object3D) {
  const b = new Batch()
  for (const d of banks) {
    tube(b, (u, k, dy) => v(d * (r + u), y + dy, -hall + k), mouth - r, (-d * PI) / 2, d < 0 ? 19 : 20, 16)
    tube(
      b,
      (u, k, dy) => v(k, y + dy, -hall - d * (r + u)),
      Math.abs(hall - (d < 0 ? grotto : dome)) - 2 * r,
      d < 0 ? PI : 0,
      d < 0 ? 17 : 18,
      16,
    )
  }
  for (const s of [grotto, hall, dome]) pavilion(b, paths, s)
  eyepiece(b, -12.4, hall + h - 0.048, 0)
  eyepiece(b, 11.8, hall - h + 0.048, PI)
  eyepiece(b, 0.81, grotto - r + 0.08, PI)
  eyepiece(b, -h + 0.048, 38.08, PI / 2)
  eyepiece(b, -0.81, dome + r - 0.08, 0)
  b.finish(g.materials, parent, 0, 'Riverglass')
}
