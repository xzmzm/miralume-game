// Both rooms open directly onto the gardens. The annular walls leave
// a real gap at the front, including the foundation, trim and colliders.
import * as T from 'three'
import type { Painter } from './render.ts'
import { Batch } from './geo.ts'
import { banks, type Paths } from './layout.ts'
import { v, type V, TAU, PI, rot, sin, cos, random, damp, tint, lerp } from './math.ts'
import { deep, ivory, bronze, lantern, stucco } from './stonework.ts'
import { ridge, RIDGE, millRoom, starRoom, type SummitRoom } from './trails.ts'

const y = ridge.y,
  brass = 0xe1b368,
  oak = 0x824525,
  walnut = 0x562c1a,
  blue = 0x233854
const radial = (a: number, h: number, r: number) => v(r * sin(a), h, r * cos(a))
const local = (room: SummitRoom, u: number, h: number, d = 0) =>
  v(room.x + cos(room.yaw) * u + sin(room.yaw) * d, y + h, -room.s - sin(room.yaw) * u + cos(room.yaw) * d)

function rotunda(b: Batch, paths: Paths, room: SummitRoom) {
  const { outer, inner, yaw, x, s } = room
  const mill = room === millRoom
  const half = 1.23,
    a = Math.asin(half / outer)
  const wall = mill ? 0xe1ceaa : 0xf3ddb7,
    c = mill ? deep : blue
  const at = (u: number, h: number, r: number) => radial(yaw + a + u * (TAU - 2 * a), h, r).add(v(x, y, -s))
  const door = (u: number, h: number, d = 0) => local(room, u, h, cos(a) * outer + d)
  const segments = mill ? 38 : 46
  for (let i = 0; i <= segments; i++) {
    const q = at(i / segments, 0, (outer + inner) / 2)
    paths.disc(q.x, -q.z, 0.342, 11, true, RIDGE)
  }
  // Masonry courses, visible from both sides. The top of the archway
  // sits below an enclosed ceiling carrying the mill's main shaft.
  for (const [bottom, top, r, col] of [
    [-0.065, 0.32, outer + 0.1, c],
    [0.32, 0.47, outer + 0.06, ivory],
    [0.47, 3.54, outer, wall],
    [0.69, 0.74, outer + 0.07, brass],
    [3.35, 3.51, outer + 0.04, c],
    [0, 3.54, inner, mill ? 0xc59d71 : 0x485b74],
    [0, 0.74, inner - 0.03, mill ? oak : blue],
    [0.75, 0.84, inner - 0.057, brass],
  ]) {
    b.geo(col === brass ? 'gold' : col === wall ? 'wall' : col === oak ? 'oak' : 'stone').grid(
      segments,
      1,
      (u, t) => ({ p: at(u, lerp(bottom, top, t), r), c: col }),
    )
    for (const h of [bottom, top])
      b.geo('stone').grid(segments, 1, (u, t) => ({ p: at(u, h, lerp(r, (inner + outer) * 0.5, t)), c: col }))
  }
  b.col(x, y - 0.051, -s, 0.076, inner + 0.013, mill ? 0xad7347 : blue, mill ? 'oak' : 'stone', 56)
  b.col(x, y + 3.42, -s, 0.122, outer, mill ? oak : blue, mill ? 'oak' : 'stone', 48)
  b.ring(v(x, y + 0.038, -s), inner - 0.18, 0.023, brass, 'gold', 0, 60)
  const vaulted = (t: number, h: number, d: number) => door(half * cos(PI * t), h, d)
  for (const d of [0.03, -0.46]) {
    b.geo('wall').grid(24, 1, (u, t) => ({
      p: vaulted(u, lerp(2.23 + 1.155 * sin(u * PI), 3.54, t), d),
      c: wall,
    }))
    for (let i = 0; i < 18; i++) {
      const arc = (j: number) =>
        door(half * cos((j * PI) / 18), 2.235 + 1.155 * sin((j * PI) / 18), d + 0.008)
      b.beam(arc(i), arc(i + 1), 0.186, 0.215, i === 8 || i === 9 ? brass : ivory, 'stone')
    }
  }
  b.geo('oak').grid(24, 1, (u, t) => ({ p: vaulted(u, 2.25 + 1.155 * sin(u * PI), 0.03 - 0.49 * t), c: oak }))
  for (const sign of banks) {
    b.box(door(sign * half, 1.115, -0.214), 0.254, 2.23, 0.68, ivory, 'stone', yaw)
    b.box(door(sign * half, 2.166, -0.214), 0.36, 0.13, 0.77, c, 'oak', yaw)
    b.box(door(sign * half, 0.19, -0.214), 0.36, 0.38, 0.77, stucco, 'stone', yaw)
    lantern(b, door(sign * (half + 0.045), 1.887, 0.238), 0.81)
    const q = door(sign * half, 0, 0.11)
    paths.disc(q.x, -q.z, 0.266, 3, true, RIDGE)
  }
  b.box(door(0, 0.018, -0.11), half * 2, 0.035, 0.98, stucco, 'stone', yaw)
  for (let i = 0; i < (mill ? 8 : 12); i++) {
    const angle = yaw + (TAU * (i + 0.5)) / (mill ? 8 : 12)
    const q = (h: number, r: number) => radial(angle, h, r).add(v(x, y, -s))
    b.rod(
      q(0.76, inner - 0.088),
      q(3.44, inner - 0.088),
      0.093,
      0.108,
      mill ? walnut : brass,
      mill ? 'oak' : 'gold',
      9,
    )
    b.beam(q(3.27, inner), q(3.27, 0.078), 0.161, 0.171, mill ? oak : blue, 'oak')
    if (i % 2 === 0) {
      b.rod(q(3.23, inner - 0.424), q(2.78, inner - 0.424), 0.029, 0.026, brass, 'gold')
      lantern(b, q(2.606, inner - 0.424), 0.86)
    }
  }
  for (let i = 1; i < (mill ? 8 : 12); i++) {
    const angle = yaw + (TAU * i) / (mill ? 8 : 12)
    const q = radial(angle, 1.864, inner - 0.042).add(v(x, y, -s))
    b.oval(q, 0.49, 0.49, 0.042, mill ? 0xeba45f : 0xa5c8ec, 'window', angle, 16)
    b.ring(q, 0.492, 0.038, brass, 'gold', rot(PI / 2, angle), 24)
    const frame = q.clone().sub(radial(angle, 0, 0.042))
    b.box(frame, 0.057, 0.984, 0.054, c, 'oak', angle)
    b.box(frame, 0.984, 0.057, 0.053, c, 'oak', angle)
    b.oval(frame, 0.055, 0.055, 0.055, brass, 'gold', 0, 8)
  }
}

function cogwheel(g: Painter, center: V, teeth: number, r: number) {
  const b = new Batch(),
    group = new T.Group()
  group.position.copy(center)
  b.col(0, -0.139, 0, 0.278, 0.224, walnut, 'oak')
  b.col(0, 0.112, 0, 0.049, 0.238, brass, 'gold')
  b.ring(v(), r - 0.087, 0.086, walnut, 'oak', 0, teeth * 2)
  for (const h of [-0.064, 0.064]) b.ring(v(0, h, 0), r - 0.073, 0.028, brass, 'gold', 0, teeth * 2)
  for (let i = 0; i < teeth; i++) {
    const a = (TAU * i) / teeth
    b.box(radial(a, 0, r), 0.11, 0.144, 0.181, oak, 'oak', a)
    if (i % 3 === 0) b.beam(radial(a, 0, 0), radial(a, 0, r - 0.06), 0.093, 0.13, oak, 'oak')
  }
  b.finish(g.materials, group, 0, 'Mill gear')
  g.scene.add(group)
  return group
}
function millstone(g: Painter, paths: Paths, b: Batch) {
  const p = (u: number, h: number, d = 0) => local(millRoom, u, h, d)
  const axis = p(0, 0, -0.34),
    yaw = millRoom.yaw
  const solid = (q: V, r: number, h: number) => paths.disc(q.x, -q.z, r, h, h > 1.51, RIDGE)
  solid(axis, 1.076, 1.34)
  solid(axis, 0.182, 3.4)
  const { x, z } = axis
  for (const [bottom, k, r, c] of [
    [0, 0.36, 1.05, walnut],
    [0.36, 0.133, 1.06, bronze],
    [0.47, 0.24, 0.986, stucco],
    [0.7, 0.09, 1.013, walnut],
  ]) {
    b.col(x, y + bottom, z, k, r, c, c === walnut ? 'oak' : 'stone', 36)
  }
  const runner = new T.Group(),
    stone = new Batch()
  runner.position.copy(axis)
  stone.col(0, 0.791, 0, 0.31, 0.964, 0xb6ad95, 'stone', 44)
  stone.col(0, 1.107, 0, 0.116, 0.295, walnut, 'oak', 24)
  for (let i = 0; i < 18; i++) {
    const a = (i * TAU) / 18
    stone.beam(radial(a, 1.102, 0.29), radial(a + 0.19, 1.102, 0.948), 0.038, 0.018, 0x6e6654, 'stone')
    if (i % 3 === 0) stone.box(radial(a, 0.924, 0.97), 0.112, 0.273, 0.04, bronze, 'gold', a)
  }
  stone.col(0, 1.2, 0, 2.27, 0.146, oak, 'oak', 8)
  for (const k of [1.24, 1.29, 2.16, 2.87]) stone.col(0, k, 0, 0.037, 0.177, brass, 'gold')
  stone.finish(g.materials, runner, 0, 'Runner')
  g.scene.add(runner)
  const large = cogwheel(g, p(0, 2.42, -0.34), 24, 0.946),
    small = cogwheel(g, p(-1.42, 2.42, -0.34), 12, 0.47)
  b.rod(p(-1.42, 2.26, -0.34), p(-1.42, 3.5, -0.34), 0.105, 0.105, walnut, 'oak')
  for (const sign of banks) {
    const q = p(sign * 1.042, 0, -1.04)
    solid(q, 0.154, 3.22)
    b.box(p(sign * 1.042, 1.75, -1.04), 0.211, 3.5, 0.18, walnut, 'oak', yaw)
    b.box(p(sign * 1.042, 1.784, -0.664), 0.136, 0.148, 1.15, oak, 'oak', yaw)
  }
  b.beam(p(-1.11, 1.776, -0.29), p(1.11, 1.776, -0.29), 0.123, 0.144, walnut, 'oak')
  const funnel = p(0, 1.197, -0.34)
  b.lathe(
    funnel,
    [
      [0, 0.204],
      [0.132, 0.22],
      [0.71, 0.734],
      [0.767, 0.735],
      [0.776, 0.672],
      [0.21, 0.214],
    ],
    0xa25329,
    'oak',
    8,
    yaw,
  )
  b.col(funnel.x, funnel.y + 0.648, funnel.z, 0.045, 0.636, 0xe7b77b, 'stone', 8)
  b.ring(p(0, 1.937, -0.34), 0.716, 0.057, brass, 'gold', 0, 8)
  // A wood spout catches the flour just below the revolving runner.
  for (const d of [-1, 0, 1]) {
    const h = d ? 0.063 : 0
    b.beam(
      p(0.49 + 0.13 * d, 0.779 + h, 0.35),
      p(0.49 + 0.13 * d, 0.682 + h, 1.08),
      d ? 0.042 : 0.302,
      d ? 0.132 : 0.056,
      oak,
      'oak',
    )
  }
  const bag = p(0.49, 0, 1.103)
  solid(bag, 0.354, 0.583)
  const sack = (at: V, scale: number) => {
    b.lathe(
      at,
      [
        [0, 0.244],
        [0.124, 0.329],
        [0.34, 0.31],
        [0.451, 0.239],
        [0.5, 0.287],
        [0.537, 0.278],
        [0.5, 0.217],
        [0.375, 0.197],
      ].map((line) => line.map((n) => n * scale)),
      0xdbc295,
      'cloth',
      13,
    )
    b.oval(at.clone().add(v(0, 0.445 * scale, 0)), 0.223 * scale, 0.057 * scale, 0.221 * scale, ivory, 'flat')
    b.ring(at.clone().add(v(0, 0.417 * scale, 0)), 0.27 * scale, 0.017, oak, 'oak', 0, 14)
  }
  sack(bag, 1)
  for (const sign of banks)
    for (let j = 0; j < 2; j++) {
      const q = p(sign * (2.18 + 0.144 * j), 0.034, -0.42 + 0.73 * j)
      sack(q, j ? 1.27 : 1.4)
      solid(q, 0.441, 0.74)
    }
  const stream = new T.Group(),
    powder = new Batch(),
    r = random(843)
  stream.position.copy(bag)
  for (let i = 0; i < 86; i++) {
    const d = r(0.485, 0.68)
    powder.oval(
      v(r(-0.089, 0.089), d, r(-0.035, 0.034)),
      0.015,
      0.035,
      0.014,
      tint(ivory, r(0.89, 1.26)),
      'flat',
      0,
      5,
    )
  }
  powder.finish(g.materials, stream, 0, 'Flour')
  g.scene.add(stream)
  return (t: number, angle: number, open: boolean) => {
    runner.rotation.y = large.rotation.y = angle
    small.rotation.y = 3 * (yaw - PI / 2) + PI / 12 - 2 * angle
    stream.visible = open
    stream.position.y = bag.y - 0.038 * ((t * 19) % 1)
  }
}

function orrery(g: Painter, paths: Paths, b: Batch) {
  const center = local(starRoom, 0, 0.025, -0.56)
  const { x, z } = center
  paths.disc(x, -z, 1.897, 2.42, true, RIDGE)
  const pillar = (h: number, rad: number) => b.ring(v(x, y + h, z), rad, 0.026, brass, 'gold', 0, 72)
  b.lathe(
    center,
    [
      [0, 1.88],
      [0.133, 1.88],
      [0.197, 1.69],
      [0.244, 1.571],
      [0.497, 1.343],
      [0.716, 1.62],
      [0.776, 1.84],
      [0.957, 1.84],
      [0.957, 0.001],
    ],
    deep,
    'gold',
    64,
  )
  for (const [h, r] of [
    [0.132, 1.89],
    [0.219, 1.72],
    [0.75, 1.75],
    [0.842, 1.844],
    [0.964, 1.85],
  ])
    pillar(h, r)
  b.col(x, y + 0.986, z, 0.025, 1.777, 0x142642, 'stone', 56)
  const q = (h: number) => v(x, y + h, z)
  b.col(x, y + 1, z, 0.91, 0.064, brass, 'gold')
  b.oval(q(1.945), 0.253, 0.253, 0.253, 0xffac38, 'light', 0, 20)
  b.ring(q(1.945), 0.344, 0.009, brass, 'gold', rot(0.42, 0.36), 48)
  for (let i = 0; i < 48; i++) {
    const a = (TAU * i) / 48
    b.box(radial(a, 0.991, 1.812).add(center), 0.034, 0.021, i % 4 === 0 ? 0.134 : 0.064, brass, 'gold', a)
    if (i % 3 === 0)
      b.beam(
        radial(a, 0.23, 1.555).add(center),
        radial(a, 0.766, 1.661).add(center),
        0.09,
        0.082,
        bronze,
        'gold',
      )
  }
  const planets = [
    [0.43, 0.056, 0xd78956],
    [0.6, 0.088, 0xeec269],
    [0.807, 0.094, 0x4e9ed8],
    [1.051, 0.069, 0xbd4925],
    [1.373, 0.164, 0xd99364],
    [1.68, 0.129, 0xf5ca84],
  ].map(([distance, radius, color], i) => {
    const pivot = new T.Group(),
      arm = new Batch()
    pivot.position.copy(q(1.68 + 0.126 * sin(i * 2.48)))
    pivot.rotation.order = 'ZXY'
    pivot.rotation.z = 0.069 * sin(i * 2.63)
    const k = i % 2 ? 0.17 : 0.38
    const end = v(distance, k, 0)
    arm.ring(v(), distance, 0.0085, 0xb2804b, 'gold', 0, 64)
    arm.rod(v(), v(distance, 0, 0), 0.016, 0.011, brass, 'gold')
    arm.rod(v(distance, 0, 0), end, 0.012, 0.011, brass, 'gold')
    arm.oval(end, radius, radius, radius, color, 'flat', 0, 18)
    if (i === 5) {
      for (let j = 0; j < 4; j++)
        arm.ring(end, 0.168 + 0.019 * j, 0.008, brass, 'gold', rot(0.033, 0, 0.33), 28)
    } else if (i === 4) {
      for (let j = -2; j < 3; j++) {
        const rad = radius * Math.sqrt(1 - (j * 0.31) ** 2)
        arm.ring(
          end.clone().add(v(0, j * 0.31 * radius, 0)),
          rad,
          0.009,
          j % 2 ? 0xcd643c : 0xebc5a2,
          'flat',
          0,
          20,
        )
      }
    } else if (i === 2) {
      arm.ring(end, 0.167, 0.004, brass, 'gold', rot(0.31), 22)
      arm.oval(end.clone().add(v(0.165, 0.016, 0)), 0.026, 0.026, 0.026, ivory, 'stone', 0, 9)
      for (let j = 0; j < 6; j++)
        arm.oval(
          end.clone().add(radial(j * 2.4, 0.034 * cos(3.6 * j), 0.077)),
          0.034,
          0.041,
          0.032,
          0x7bba75,
          'flat',
          0,
          7,
        )
    }
    arm.finish(g.materials, pivot, 0, 'Planet')
    pivot.rotation.y = 1.8 + i * 2.39
    g.scene.add(pivot)
    return { pivot, speed: 0.52 / Math.pow(distance + 0.17, 1.43) }
  })
  // A dark ceiling studded with lights and radiating brass meridians.
  const r = random(773)
  for (let i = 0; i < 180; i++) {
    const s = r(0.011, 0.024)
    b.oval(
      radial(r(0, TAU), 3.4, r(0.18, 3.58)).add(v(starRoom.x, y, -starRoom.s)),
      s,
      s,
      s,
      0xffdfad,
      'light',
      0,
      5,
    )
  }
  for (const radius of [1.26, 2.73, 3.21])
    b.ring(local(starRoom, 0, 3.184), radius, 0.019, brass, 'gold', 0, 56)
  let speed = 0.23
  return (dt: number, fast: boolean) => {
    speed = damp(speed, fast ? 2.36 : 0.23, 1.86, dt)
    for (const planet of planets) planet.pivot.rotation.y += dt * speed * planet.speed
  }
}

export function workshops(g: Painter, paths: Paths) {
  const b = new Batch()
  rotunda(b, paths, millRoom)
  const grind = millstone(g, paths, b)
  b.finish(g.materials, g.scene, 1, 'Stone mill')
  rotunda(b, paths, starRoom)
  const orbit = orrery(g, paths, b)
  b.finish(g.materials, g.scene, 1, 'Star chamber')
  return (dt: number, t: number, sailAngle: number, started: boolean, fast: boolean) => {
    grind(t, sailAngle * 2.36, started)
    orbit(dt, fast)
  }
}
