import * as T from 'three'
import type { Painter } from './render.ts'
import type { Explorer } from './explorer.ts'
import { Batch } from './geo.ts'
import { Walker } from './walker.ts'
import { label } from './furnish.ts'
import { Paths, quay, shore } from './layout.ts'
import { v, sin, cos, PI, lerp, tint, clamp, ease, rot, wrapAngle, damp } from './math.ts'
import { bronze, ivory, lantern, rail, railLine, standard } from './stonework.ts'

const timber = 0x985125,
  dark = 0x552d1f
function landing(g: Painter, paths: Paths) {
  const b = new Batch()
  const { x, s, edge, half, deck, treads: n } = quay
  const at = (dir: number, t: number, y: number) => {
    const ss = s + dir * half
    return v(lerp(-shore(-1, ss), x, t), y, -ss)
  }
  const port = [],
    starboard = []
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      a = clamp((i - 0.5) / n),
      d = clamp((i + 0.5) / n),
      y = lerp(5, deck, t)
    port.push(at(-1, t, y))
    starboard.push(at(1, t, y))
    b.geo('oak').quad(at(-1, a, y), at(1, a, y), at(1, d, y), at(-1, d, y), 0xb6753b)
    b.geo('oak').quad(at(-1, d, y), at(1, d, y), at(1, d, y - 0.225), at(-1, d, y - 0.225), 0x824421)
    b.rod(at(-1, d, y - 0.008), at(1, d, y - 0.008), 0.02, 0.02, bronze, 'gold', 6)
    for (const k of [-1, 1]) {
      if (i % 6 === 2) {
        const p = at(k, t, y)
        b.col(p.x, -0.32, p.z, y + 0.66, 0.097, dark, 'oak', 9)
        b.col(p.x, y + 0.208, p.z, 0.075, 0.111, bronze, 'gold', 9)
      }
      b.geo('oak').quad(at(k, a, y), at(k, d, y), at(k, d, y - 0.43), at(k, a, y - 0.43), timber)
    }
  }
  rail(b, port, 1, 1.28)
  rail(b, starboard, 1, 1.28)
  const cx = (x + edge) * 0.5
  // Recessed timber under the narrow seams between the deck boards.
  b.box(v(cx, deck - 0.078, 26.6), edge - x - 0.032, 0.076, 7.96, dark, 'oak')
  for (let i = 0; i < 32; i++) {
    const z = 22.6 + 0.25 * (i + 0.5)
    b.box(v(cx, deck - 0.087, z), edge - x, 0.174, 0.241, i % 2 ? 0xac6933 : 0xb47541, 'oak')
  }
  for (const px of [x, edge]) {
    b.box(v(px, deck - 0.21, 26.6), 0.19, 0.33, 8.32, dark, 'oak')
    for (const z of [22.68, 24.81, 28.39, 30.51]) {
      b.col(px, -0.33, z, 1.48, 0.125, dark, 'oak', 10)
      b.col(px, 1.093, z, 0.089, 0.136, bronze, 'gold', 10)
      paths.disc(px, -z, 0.136, 0.48)
    }
  }
  for (const [a, z] of [
    [22.64, -s - half],
    [-s + half, 30.58],
  ])
    railLine(b, v(x, deck, a), v(x, deck, z), 0.95)
  for (const z of [22.66, 30.56]) railLine(b, v(x, deck, z), v(edge, deck, z), 0.95)
  for (const z of [22.92, 30.32]) {
    standard(b, v(x + 0.27, deck, z), 2.52)
    paths.disc(x + 0.27, -z, 0.13, 2.75)
  }
  label(b, v(-13.55, 6.77, 28.14), PI, 7, 2.16, 0.57)
  b.col(-13.55, 4.73, 28.22, 2.3, 0.064, dark, 'oak')
  paths.box(-13.55, -28.14, 2.22, 0.16, 2.12)
  paths.spots.push({ x: -4.91, s: quay.s, kind: 'boat', label: 'Take a river cruise', radius: 1.87 })
  b.finish(g.materials, g.scene, 1, 'Willow landing')
}
function launch(g: Painter, index: number) {
  const boat = new T.Group(),
    b = new Batch()
  const accent = [0x205755, 0x7c3223, 0x1f5057, 0x224450][index]
  const covered = index !== 3
  const edge = (t: number, u: number, h: number) => {
    const k = 0.69 + 0.31 * sin(PI * (0.15 + 0.77 * t)) - ease(0.7, 1, t) * 0.79
    const lift = 0.31 * t ** 4 + 0.11 * (1 - t) ** 5
    return v(u * k, h + lift, lerp(-2.68, 3.15, t))
  }
  for (const side of [-1, 1]) {
    const shape = [
      [0.42, -0.35],
      [0.81, -0.11],
      [1, 0.167],
      [1.038, 0.209],
      [1.108, 0.548],
      [1.099, 0.615],
      [0.958, 0.62],
      [0.86, 0.22],
    ]
    for (let k = 1; k < shape.length; k++) {
      const c = [0x221912, 0x2c2220, accent, ivory, timber, bronze, 0xc18141, dark][k]
      const [a, h] = shape[k - 1],
        [d, y] = shape[k]
      b.geo(k === 5 ? 'gold' : 'oak').grid(32, 1, (u, j) => ({
        p: edge(u, side * (j ? d : a), j ? y : h),
        c: j ? c : tint(c, 0.81),
      }))
    }
    for (let i = 0; i < 16; i++) {
      const t = i / 16
      b.rod(
        edge(t, side * 1.089, 0.47),
        edge(t + 0.0625, side * 1.089, 0.47),
        0.023,
        0.023,
        0xe0a45c,
        'gold',
        5,
        false,
      )
      b.rod(
        edge(t, side * 0.932, 0.58),
        edge(t + 0.0625, side * 0.932, 0.58),
        0.037,
        0.037,
        0xb5763c,
        'oak',
        6,
        false,
      )
    }
    for (const t of [0.18, 0.378, 0.83]) {
      const p = edge(t, side * 1.114, 0.42)
      b.ring(p, 0.166, 0.059, 0x232a2a, 'flat', rot(0, 0, PI / 2), 13)
      b.rod(p, edge(t, side * 1, 0.642), 0.012, 0.012, ivory, 'flat', 5)
    }
  }
  for (const t of [0, 1])
    b.geo('oak').quad(
      edge(t, -1.096, 0.613),
      edge(t, 1.096, 0.613),
      edge(t, 0.79, -0.3),
      edge(t, -0.79, -0.3),
      timber,
    )
  b.geo('oak').grid(30, 1, (u, j) => ({ p: edge(u, (j - 0.5) * 1.9, 0.163) }), 0xbd8551)
  for (const z of [-1.79, -0.74, 0.21, 1.13]) {
    b.box(v(0, 0.316, z), 1.58, 0.34, 0.41, 0x965528, 'oak')
    b.box(v(0, 0.519, z), 1.65, 0.12, 0.449, 0xe7c181, 'cloth')
    if (z < 1) b.box(v(0, 0.718, z - 0.192), 1.63, 0.35, 0.105, 0xa76c38, 'oak', rot(-0.123))
  }
  for (const t of [0.085, 0.819]) {
    const p = edge(t, 0, 0.428)
    b.box(p, 1.01, 0.24, 0.42, 0xb17740, 'oak')
    if (t > 0.5) lantern(b, p.clone().add(v(0, 0.431, 0)), 0.54)
  }
  if (covered) {
    const roof = (u: number, t: number) =>
      v(u * 1.17, 2.28 + 0.21 * (1 - u * u) + 0.041 * sin(t * PI), lerp(-2.4, 1.53, t))
    for (const k of [-1, 1]) {
      for (const t of [0.04, 0.95])
        b.rod(v(k * 0.858, 0.53, roof(0, t).z), roof(k * 0.89, t), 0.031, 0.029, bronze, 'gold', 6)
      b.rod(roof(k, 0), roof(k, 1), 0.037, 0.037, dark, 'oak')
      b.geo('cloth').quad(
        roof(k, 0),
        roof(k, 1),
        roof(k, 1).add(v(0, -0.139, 0)),
        roof(k, 0).add(v(0, -0.139, 0)),
        accent,
      )
    }
    for (let i = 0; i < 6; i++) {
      b.geo('cloth').grid(10, 2, (u, j) => ({ p: roof(u * 2 - 1, (j + i) / 6) }), i % 2 ? 0xf0d7ad : 0xf8e4c9)
      b.tube(
        Array.from({ length: 13 }, (_, j) => roof(j / 6 - 1, i / 6)),
        0.016,
        bronze,
        'gold',
        5,
      )
    }
  }
  b.finish(g.materials, boat, 2, 'Launch')
  g.scene.add(boat)
  return boat
}

const turns = [
  v(-2.86, 0, 26.61),
  v(-2.61, 0, 19),
  v(-2.07, 0, 3),
  v(-2.08, 0, -28),
  v(-1.91, 0, -47),
  v(-2.15, 0, -66),
  v(-1.78, 0, -76),
  v(0.41, 0, -80),
  v(2.97, 0, -76),
  v(2.2, 0, -58),
  v(1.6, 0, -37),
  v(-0.36, 0, -9),
  v(0.92, 0, 8),
  v(1.92, 0, 27),
  v(-0.42, 0, 34.44),
  v(-2.39, 0, 32.49),
  v(-2.78, 0, 29.24),
  v(-2.86, 0, 26.61),
]
export class Fleet {
  route = new T.CatmullRomCurve3(turns, false, 'catmullrom', 0.4)
  oval = new T.CatmullRomCurve3(
    [
      v(2.87, 0, -12.3),
      v(4.9, 0, 7),
      v(6.1, 0, 26),
      v(4.8, 0, 35),
      v(0, 0, 39),
      v(-6.7, 0, 36),
      v(-12, 0, 31.7),
      v(-12.13, 0, 26.8),
      v(-11.6, 0, 22.2),
      v(-6.7, 0, 14),
      v(-6.2, 0, -8),
      v(-5.4, 0, -33),
      v(-6, 0, -64),
      v(-5.5, 0, -87),
      v(1.2, 0, -94),
      v(6.54, 0, -85),
      v(6.7, 0, -67),
      v(6.1, 0, -47),
      v(5.4, 0, -28),
    ],
    true,
    'catmullrom',
    0.4,
  )
  boats: T.Group[]
  wakes: T.Vector4[]
  rideTime = -1
  duration = 84
  lastYaw = 0
  constructor(g: Painter, paths: Paths, wakes: T.Vector4[]) {
    this.wakes = wakes
    landing(g, paths)
    this.boats = wakes.map((_, i) => launch(g, i))
    for (let i = 0; i < 3; i++) {
      const n = new Walker(g, 17 + i)
      this.boats[i].add(n.root)
      n.root.position.set(0.22, 0.576 - 0.472 * n.scale, -0.65)
      n.seated = true
      n.pose(1, 0, 0, paths)
    }
  }
  get riding() {
    return this.rideTime >= 0
  }
  board(player: Explorer) {
    player.stop()
    player.stand()
    player.clearKeys()
    this.rideTime = 0
    this.lastYaw = PI - this.boats[3].rotation.y
    player.desiredPitch = player.pitch = 0.087
    player.cameraDistance = clamp(player.cameraRange, 2.35, 6.45)
    player.timeSinceLook = 9
    player.desiredYaw = player.yaw = this.lastYaw
    player.body.seated = true
    player.body.root.rotation.y = this.boats[3].rotation.y
    player.assist = false
    player.intro = 0
  }
  disembark(player: Explorer) {
    this.rideTime = -1
    player.place({ x: -5.54, s: quay.s }, -PI / 2, 0.14)
    player.clearKeys()
    this.boats[3].position.copy(turns[0])
    this.boats[3].rotation.set(0, PI, 0)
  }
  update(dt: number, t: number, player: Explorer, paused = false) {
    const cruise = this.riding
    const base = this.boats[3]
    if (cruise && !paused) {
      // Shift is a momentary throttle on the water.
      const boost = player.running || player.keys.has('ShiftLeft') || player.keys.has('ShiftRight')
      this.rideTime += dt * (boost ? 2.3 : 1)
    }
    for (let i = 0; i < 4; i++) {
      const boat = this.boats[i]
      if (i === 3) {
        const u = clamp(this.rideTime / this.duration)
        boat.position.copy(this.route.getPointAt(u))
        const dir = this.route.getTangentAt(u)
        boat.rotation.y = this.riding ? Math.atan2(dir.x, dir.z) : PI
      } else if (i === 1) {
        boat.position.set(-9.69, 0, -21.65)
        boat.rotation.y = 2.92 + sin(t * 0.39) * 0.017
      } else {
        const f = (t * 0.0053 + (i === 0 ? 0 : 0.52)) % 1
        boat.position.copy(this.oval.getPointAt(f))
        const d = this.oval.getTangentAt(f)
        boat.rotation.y = Math.atan2(d.x, d.z)
      }
      boat.position.y = 0.037 * sin(t * 1.49 + i * 2.6)
      boat.rotation.order = 'YXZ'
      boat.rotation.z = 0.017 * sin(t * 1.22 + 2 * i)
      boat.rotation.x = 0.006 * cos(t + i)
      this.wakes[i].set(
        boat.position.x,
        boat.position.z,
        boat.rotation.y,
        i === 1 || (i === 3 && !cruise) ? 0 : 1,
      )
    }
    if (!cruise) return
    if (this.rideTime > this.duration) {
      this.disembark(player)
      return
    }
    const yaw = PI - base.rotation.y
    player.desiredYaw += wrapAngle(yaw - this.lastYaw)
    this.lastYaw = yaw
    if (!paused) {
      const turn = (player.keys.has('ArrowRight') ? 1 : 0) - (player.keys.has('ArrowLeft') ? 1 : 0)
      if (turn) player.look(turn * dt * 1.83, 0)
    }
    player.yaw += wrapAngle(player.desiredYaw - player.yaw) * (1 - Math.exp(-dt * 13.3))
    player.pitch = damp(player.pitch, player.desiredPitch, 12, dt)
    const root = player.body.root
    player.x = base.position.x + sin(base.rotation.y) * 0.21
    player.s = -base.position.z - cos(base.rotation.y) * 0.21
    player.y = base.position.y + 0.576 - 0.464
    root.position.set(player.x, player.y, -player.s)
    root.rotation.y = base.rotation.y
    player.body.pose(t, dt, 0, player.paths)
    player.locals.update(dt, t, player)
    player.nearby = undefined
    player.moving = false
    player.footstep = false
    const cam = player.g.camera,
      range = clamp(player.cameraRange, 2.35, 6.45)
    const pitch = clamp(player.pitch, -0.205, 0.408)
    const look = v(sin(player.yaw) * cos(pitch), -sin(pitch), -cos(player.yaw) * cos(pitch))
    // A wide side view can lift the camera into the underside of Willow
    // Bridge, even when the boat itself passes comfortably below it.
    const center = v(player.x, player.y + 1.15, -player.s)
    const desired = v(
      player.x + 0.38 * cos(player.yaw),
      2.26 + base.position.y,
      -player.s + 0.38 * sin(player.yaw),
    ).addScaledVector(look, -range)
    player.positionCamera(center, desired, range, dt)
    cam.lookAt(cam.position.clone().add(look))
    cam.fov = player.photo ? player.photoFov : 61
    cam.updateProjectionMatrix()
    root.visible = !player.photo
  }
}
