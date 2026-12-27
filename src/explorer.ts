import * as T from 'three'
import type { Painter } from './render.ts'
import { v, PI, abs, atan2, cos, sin, clamp, hypot, min, max, lerp, wrapAngle, damp, ease } from './math.ts'
import { Paths, shore, shopAt, entrance, counterSign, district, type Spot } from './layout.ts'
import { REEF, RIDGE, reef, ridge, inSummitRoom } from './trails.ts'
import { inPassage, inStairwell, layerAt, type Layer } from './circuit.ts'
import { Routes, type Point, distance } from './routes.ts'
import { frameNote } from './encounters.ts'
import type { Observation } from './observations.ts'
import { Walker } from './walker.ts'
import { CameraSweep } from './camera.ts'
import { Neighbours, type Local } from './townsfolk.ts'
export type Nearby = { label: string; local?: Local; spot?: Spot }
export const spawn = { x: -11.4, s: 0.21, yaw: 0.354, pitch: 0.085 }
export class Explorer {
  g: Painter
  paths: Paths
  routes: Routes
  body: Walker
  locals: Neighbours
  x = spawn.x
  s = spawn.s
  y = 6.8
  layer: Layer = 0
  yaw = spawn.yaw
  pitch = spawn.pitch
  desiredYaw = spawn.yaw
  desiredPitch = spawn.pitch
  heading = PI - 0.16
  cameraRange = 4.89
  cameraDistance = 4.89
  cameraPitch = spawn.pitch
  cameraShoulder = 1.91
  cameraHeight = 2.37
  private cameraSweep: CameraSweep
  intro = 1
  assist = true
  timeSinceLook = 50
  vx = 0
  vs = 0
  route: Point[] = []
  destination = ''
  jogging = false
  // Lengths beyond each waypoint in reverse order. Advancing to a new
  // waypoint only changes the (short) leg from the traveler's feet.
  private remaining: number[] = []
  get metersLeft() {
    if (!this.route.length) return 0
    return this.remaining[this.route.length - 1] + this.legLength(this, this.route[0])
  }
  private legLength(a: Point, b: Point) {
    const h = (p: Point) => this.paths.height(p.x, p.s, false, p.layer)
    return Math.hypot(a.x - b.x, a.s - b.s, h(a) - h(b))
  }
  arrivalYaw: number | undefined
  arrived = ''
  stalled = 0
  keys = new Set<string>()
  stick = { x: 0, y: 0 }
  runToggled = false
  padRun = false
  seat: Spot | undefined
  seatedAt: Point | undefined
  nearby: Nearby | undefined
  talking: Local | undefined
  observing?: Observation
  private time = 0
  moving = false
  photo = false
  fov = 61
  photoFov = 60
  steps = 0
  footstep = false
  goalRing: T.Mesh
  constructor(g: Painter, paths: Paths) {
    this.g = g
    this.cameraSweep = new CameraSweep(g.scene)
    this.paths = paths
    this.routes = new Routes(paths)
    this.body = new Walker(g)
    this.locals = new Neighbours(g, this.routes)
    const material = new T.ShaderMaterial({
      vertexShader: `void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `void main(){gl_FragColor=vec4(1.7,1.26,.56,.9);}`,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    })
    this.goalRing = new T.Mesh(new T.RingGeometry(0.249, 0.282, 40).rotateX(-PI / 2), material)
    this.goalRing.visible = false
    this.goalRing.layers.set(4)
    g.scene.add(this.goalRing)
    this.place(spawn, spawn.yaw)
  }
  place(p: Point, yaw: number, pitch = 0.082) {
    this.stop()
    this.runToggled = false
    this.x = p.x
    this.s = p.s
    this.layer = p.layer ?? 0
    this.y = this.paths.height(this.x, this.s, false, this.layer)
    this.yaw = this.desiredYaw = yaw
    this.pitch = this.desiredPitch = this.cameraPitch = pitch
    this.heading = PI - yaw
    this.body.root.rotation.y = this.heading
    this.intro = p === spawn ? 1 : 0
    this.cameraHeight = 1.87 + 0.5 * this.intro
    this.cameraShoulder = 0.43 + 1.48 * this.intro
    this.cameraDistance = this.cameraRange
    this.assist = p === spawn
    this.timeSinceLook = 50
    this.vx = this.vs = 0
    this.seat = undefined
    this.body.seated = false
    this.seatedAt = undefined
    this.update(1 / 60, 0)
  }
  stop() {
    this.route.length = 0
    this.remaining.length = 0
    this.jogging = false
    this.destination = ''
    this.arrivalYaw = undefined
    this.goalRing.visible = false
    this.stalled = 0
  }
  walkTo(p: Point, name = '', yaw?: number) {
    this.stand()
    const route = this.routes.find(this, p)
    if (!route.length) return false
    this.stop()
    this.route = route
    let ahead = 0
    for (let i = route.length - 1; i >= 0; i--) {
      this.remaining.push(ahead)
      if (i > 0) ahead += this.legLength(route[i], route[i - 1])
    }
    this.destination = name
    this.arrivalYaw = yaw
    this.assist = false
    this.timeSinceLook = 10
    this.desiredPitch = 0.125
    const q = route[route.length - 1]
    this.goalRing.position.set(q.x, this.paths.height(q.x, q.s, true, q.layer) + 0.054, -q.s)
    this.goalRing.visible = true
    return true
  }
  pick(clientX: number, clientY: number) {
    const ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2((clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2),
      this.g.camera,
    )
    const pos = v()
    const layers: Layer[] = [RIDGE, 1, 0]
    if (this.layer === REEF) layers.unshift(REEF)
    else layers.push(REEF)
    for (let d = 0.19; d < 128; d += min(0.18, 0.042 + 0.002 * d)) {
      ray.ray.at(d, pos)
      const x = pos.x,
        s = -pos.z
      for (const candidate of layers) {
        // The river is opaque from the street. A tap on the water should
        // never send someone to the glass floor directly underneath it.
        if (candidate === REEF && this.layer !== REEF && abs(x) < reef.mouth && pos.y < 0) continue
        if (this.paths.margin(x, s, candidate) < -0.05) continue
        const h = this.paths.height(x, s, false, candidate)
        if (pos.y < h + 0.04 && pos.y > h - 0.31) {
          return this.walkTo({ x, s, layer: layerAt(x, s, candidate) })
        }
      }
    }
    return false
  }
  look(dx: number, dy: number) {
    this.assist = false
    this.timeSinceLook = 0
    this.desiredYaw += dx
    this.desiredPitch = clamp(this.desiredPitch + dy, -1.01, 1.21)
  }
  zoom(delta: number) {
    if (this.photo) this.photoFov = clamp(this.photoFov + delta * 0.029, 25, 88)
    else this.cameraRange = clamp(this.cameraRange + 0.0032 * delta, 2.2, 7.92)
  }
  sit(spot: Spot) {
    this.stop()
    this.seatedAt = { x: this.x, s: this.s }
    this.seat = spot
    this.body.seated = true
    this.x = spot.x
    this.s = spot.s
    this.vx = this.vs = 0
    this.heading = spot.seat!
    this.body.root.rotation.y = this.heading
    this.desiredYaw = spot.look ?? PI - this.heading - 0.28 * Math.sign(this.heading)
    this.yaw = this.desiredYaw
    this.desiredPitch = spot.cup ? 0.21 : 0.064
    this.assist = false
    this.timeSinceLook = 10
  }
  stand() {
    if (!this.seat) return
    if (this.seatedAt) {
      this.x = this.seatedAt.x
      this.s = this.seatedAt.s
    }
    this.seat = undefined
    this.seatedAt = undefined
    this.body.seated = false
  }
  get district() {
    return district(this.x, this.s, this.layer)
  }
  get running() {
    return this.runToggled || this.padRun
  }
  clearKeys(keepRun = false) {
    this.keys.clear()
    this.stick.x = this.stick.y = 0
    this.padRun = false
    if (!keepRun) this.runToggled = false
  }
  findNear() {
    if (this.seat) return { label: 'Stand up', spot: this.seat }
    let nearest = Infinity,
      found: Nearby | undefined
    for (const spot of this.paths.spots) {
      if ((spot.layer ?? 0) !== this.layer) continue
      const d = distance(this, spot)
      if (d < spot.radius && d < nearest) {
        nearest = d
        found = { label: spot.label, spot }
      }
    }
    const n = this.locals.closest(this)
    if (n && distance(n, this) < nearest) return { label: 'Talk to ' + n.name, local: n }
    return found
  }
  update(dt: number, t: number, frozen = false) {
    this.time = t
    this.timeSinceLook += dt
    const pressed = (name: string) => (this.keys.has(name) ? 1 : 0)
    const leftRight = pressed('ArrowRight') - pressed('ArrowLeft')
    const vertical = pressed('PageDown') - pressed('PageUp')
    if (!frozen && (leftRight || vertical)) this.look(leftRight * dt * 1.93, vertical * dt * 1.23)
    const z = pressed('KeyW') + pressed('ArrowUp') - pressed('KeyS') - pressed('ArrowDown') - this.stick.y
    const x = pressed('KeyD') - pressed('KeyA') + this.stick.x
    let dx = 0,
      ds = 0
    const input = !frozen && hypot(x, z) > 0.08
    if (input) {
      if (this.route.length) this.stop()
      if (this.seat) this.stand()
      if (Math.abs(x) > 0.01 || z < 0) this.assist = false
      // The initial scenic angle is deliberately off-axis. Ease into the
      // terrace on the first forward walk until the user steers or looks.
      if (this.assist && z > 0) {
        const ahead = min(70, this.s + 5.5),
          r = shore(-1, ahead)
        const lane = lerp(-r - 2.24, -16.01, ease(-2, 9, this.s) * (1 - ease(21, 30, this.s)))
        const aim = this.s > 28 ? -(r + 2.16) : lane
        this.desiredYaw = atan2(aim - this.x, 5.5)
      }
      const len = max(1, hypot(x, z))
      const theta = this.assist ? this.desiredYaw : this.yaw
      dx = (sin(theta) * z + cos(theta) * x) / len
      ds = (cos(theta) * z - sin(theta) * x) / len
    }
    let speed = this.running ? 5.18 : this.jogging ? 4.08 : 2.19
    if (!input && !frozen && this.route.length) {
      let target = this.route[0],
        d = distance(target, this)
      if (d < 0.105) {
        this.route.shift()
        if (!this.route.length) {
          if (this.arrivalYaw !== undefined) {
            this.desiredYaw = this.arrivalYaw
            // Keep the shoulder camera between the cables at midspan.
            // Look towards the far end instead of turning the walker back.
            if (this.layer === RIDGE && abs(this.x) < ridge.inner) {
              if (sin(this.heading) < 0) this.desiredYaw -= PI
              this.desiredPitch = -0.048
            }
            this.heading = PI - this.desiredYaw
            if (this.layer === RIDGE && this.x < -ridge.inner && !inSummitRoom(this.x, this.s))
              this.desiredPitch = -0.29
            if (this.layer === REEF && this.y < -7) this.desiredPitch = -0.087
          }
          this.arrived = this.destination
          this.stop()
          this.vx = this.vs = 0
        } else {
          target = this.route[0]
          d = distance(target, this)
        }
      }
      if (this.route.length) {
        dx = (target.x - this.x) / max(0.01, d)
        ds = (target.s - this.s) / max(0.01, d)
        speed = min(speed, d / dt)
        if (this.timeSinceLook > 1.42) {
          let aim = atan2(dx, ds)
          // Look into a bend before rounding it, especially at a run.
          if (this.layer || inPassage(this.x, this.s) || inStairwell(this.x, this.s)) {
            const next = this.route[1]
            if (next)
              aim +=
                wrapAngle(atan2(next.x - target.x, next.s - target.s) - aim) * ease(speed * 0.53, 0, d) * 0.91
          }
          this.desiredYaw += wrapAngle(aim - this.desiredYaw) * min(1, dt * 3.56)
        }
      }
    }
    if (!this.layer && this.s > 26 && this.s < 56) speed *= 0.878
    this.yaw +=
      wrapAngle(this.desiredYaw - this.yaw) * (1 - Math.exp(-dt * (this.timeSinceLook < 0.26 ? 24 : 5.5)))
    this.pitch = damp(this.pitch, this.desiredPitch, 18, dt)
    const walking = this.route.length > 0
    const spring = walking ? 34 : input ? 15 : 20
    this.vx = damp(this.vx, dx * speed, spring, dt)
    this.vs = damp(this.vs, ds * speed, spring, dt)
    if (frozen || this.seat) this.vx = this.vs = 0
    const x0 = this.x,
      s0 = this.s
    if (hypot(this.vx, this.vs) > 0.021) {
      const q = this.paths.move(this.x, this.s, this.vx * dt, this.vs * dt, 0.32, this.layer)
      this.x = q.x
      this.s = q.s
      this.layer = q.layer
    }
    const dist = hypot(this.x - x0, this.s - s0)
    this.moving = dist / dt > 0.07
    if (this.moving) {
      this.heading = atan2(this.x - x0, -(this.s - s0))
      this.stalled = 0
    } else if (walking && !frozen) {
      this.stalled += dt
      if (this.stalled > 0.36) {
        const end = this.route[this.route.length - 1]
        const jogging = this.jogging
        if (!this.walkTo(end, this.destination, this.arrivalYaw)) this.stop()
        else this.jogging = jogging
      }
    }
    this.y = this.paths.height(this.x, this.s, false, this.layer)
    const a = this.body
    a.root.position.set(this.x, this.y, -this.s)
    const turn = wrapAngle(this.heading - a.root.rotation.y)
    a.root.rotation.y += turn * (1 - Math.exp(-14 * dt))
    const before = a.cycle
    a.pose(t, dt, dist, this.paths, turn, 0, this.layer)
    this.footstep = this.moving && Math.floor(before * 2) !== Math.floor(a.cycle * 2)
    if (this.footstep) this.steps++
    this.locals.update(dt, t, this, this.talking)
    this.nearby = this.findNear()
    if (this.moving || this.timeSinceLook < 0.7 || this.seat || walking)
      this.intro = damp(this.intro, 0, 2.8, dt)
    this.goalRing.scale.setScalar(0.95 + 0.11 * sin(t * 4.6))
    this.updateCamera(dt)
  }
  private frameConversation(local: Local) {
    const cam = this.g.camera
    const from = v(this.x, this.y + 1.56, -this.s)
    const to = local.body.root.position.clone()
    to.y += local.body.scale * 1.39
    const forward = to.clone().sub(from).setY(0).normalize()
    const side = v(-forward.z, 0, forward.x)
    const test = v()
    // Choose a shoulder with an unobstructed view of the speaker. In tight
    // corners the view falls back to the traveler's eye.
    const open = (a: T.Vector3, b: T.Vector3) => {
      for (let i = 0; i < 22; i++) {
        test.lerpVectors(a, b, i / 22)
        if (this.paths.cameraSolid(test.x, test.y, -test.z)) return false
      }
      return true
    }
    const shop = local.vendor ? shopAt(local.x < 0 ? -1 : 1, local.s) : undefined
    if (shop && cam.aspect < 1.4) {
      // A tight shoulder shot cuts off lettering on phones. Back up along
      // the clear central aisle and leave room below the speaker for text.
      const board = counterSign(shop)
      const signX = shop.side * (entrance(shop) + board.depth)
      const setback = 4.93
      cam.position.set(signX - shop.side * setback, this.y + 1.87, -shop.s + shop.side * 0.9)
      const height = lerp(0.67, 1.48, ease(0.43, 1.11, cam.aspect))
      cam.lookAt(signX, this.y + height, -shop.s + shop.side * 0.11)
      cam.fov = max(43, (360 / PI) * atan2(board.width * 0.56, setback * cam.aspect))
      cam.updateProjectionMatrix()
      // Do not let the traveler's hat cover the speaker on an angled approach.
      new T.Line3(cam.position, to).closestPointToPoint(from, true, test)
      this.body.root.visible = test.distanceToSquared(from) > 0.25
      return
    }
    const narrow = cam.aspect < 0.87
    const aim = to.clone().lerp(from, narrow ? 0.065 : 0.21)
    if (shop) {
      // Show the shopkeeper and the sign together across the counter.
      aim.z = lerp(aim.z, -shop.s, 0.66)
      aim.y += 0.085
    }
    const position = from.clone()
    let overShoulder = false
    for (const sign of [1, -1]) {
      const candidate = from
        .clone()
        .addScaledVector(side, (narrow ? 0.49 : 1.04) * sign)
        .addScaledVector(forward, narrow ? -0.27 : -0.93)
      candidate.y += 0.21
      if (open(candidate, from) && open(candidate, to)) {
        overShoulder = true
        position.copy(candidate)
        break
      }
    }
    this.body.root.visible = overShoulder
    cam.position.copy(position)
    cam.lookAt(aim)
    cam.fov = local.vendor ? 43 : narrow ? 61 : 47
    cam.updateProjectionMatrix()
  }
  positionCamera(center: T.Vector3, desired: T.Vector3, range: number, dt: number, limit = range) {
    const distance = range * this.cameraSweep.limit(center, desired, limit / range)
    this.cameraDistance = min(distance, damp(this.cameraDistance, distance, 8.2, dt))
    this.g.camera.position.lerpVectors(center, desired, this.cameraDistance / range)
  }
  updateCamera(dt: number) {
    if (this.observing) {
      this.body.root.visible = false
      frameNote(this.g.camera, this.observing.id, this.time)
      return
    }
    if (this.talking) {
      this.frameConversation(this.talking)
      return
    }
    const cam = this.g.camera,
      sy = sin(this.yaw),
      cy = cos(this.yaw)
    const s = this.s,
      x = this.x,
      y = this.y,
      side = x < 0 ? -1 : 1
    const shop = shopAt(side, s, 0.37)
    const indoors =
      this.layer === REEF ||
      this.layer === 1 ||
      (this.layer === RIDGE && inSummitRoom(x, s, 1)) ||
      (!this.layer &&
        (inPassage(x, s) || inStairwell(x, s) || (!!shop && Math.abs(x) > entrance(shop) - 0.26)))
    const ahead = (d: number) => {
      const u = x + sy * d,
        w = s + cy * d
      if ((s > 56 || this.layer) && this.paths.margin(u, w, this.layer) < 0) return y
      return this.paths.height(u, w, false, this.layer)
    }
    const slope = (ahead(1.91) - ahead(-1.91)) / 3.82
    const pitchAssist =
      (this.moving || slope < 0) && !this.seat && !this.photo && this.pitch > -0.13
        ? ease(0.86, 1.65, this.timeSinceLook) * clamp(slope, -0.7, 0.7) * 0.62
        : 0
    this.cameraPitch = damp(this.cameraPitch, clamp(this.pitch - pitchAssist, -1, 1.26), 8.8, dt)
    const cp = cos(this.cameraPitch),
      sp = sin(this.cameraPitch)
    const look = v(sy * cp, -sp, -cy * cp)
    // Benches are backed by planted alcoves. Put the eye at the seat, so
    // looking out from one never sends the camera into a cliff or planter.
    if (this.seat) {
      this.body.root.visible = false
      const forward = this.seat.cup ? -0.126 : 0.23
      cam.position.set(x + forward * sin(this.heading), y + 1.23, -s + forward * cos(this.heading))
      cam.lookAt(cam.position.clone().add(look))
      cam.fov = this.photo ? this.photoFov : this.seat.cup ? 73 : 64
      cam.updateProjectionMatrix()
      return
    }
    // Tilt up to see the rim. Move the camera above the cobbles and toward
    // eye height, holding the avatar in view until the last part of the tilt.
    const tilt = ease(0.24, 0.86, -this.cameraPitch)
    const follow = indoors ? min(3.44, this.cameraRange) : this.cameraRange + 0.33 * this.intro
    const range = lerp(follow, 0.41, tilt)
    const relative = clamp(range / 4.91, 0.42, 1.2)
    const height = 1.19 + relative * 0.68 + this.intro * 0.5
    const offset = (indoors ? 0.255 : 0.43) + 1.48 * this.intro
    this.cameraHeight = damp(this.cameraHeight, height, 9, dt)
    this.cameraShoulder = damp(this.cameraShoulder, offset, 7, dt)
    let maxDist = range
    const center = v(x, y + 1.47 + 0.2 * tilt, -s)
    const shoulder = min(this.cameraShoulder, range * cam.aspect * 0.233) * (1 - tilt)
    const desired = v(
      x + cy * shoulder,
      y + lerp(this.cameraHeight, 1.8, tilt),
      -s + sy * shoulder,
    ).addScaledVector(look, -range)
    if (this.cameraPitch < 0) desired.y = max(desired.y, y + 0.48 + 0.88 * tilt)
    const probe = v()
    for (let i = 1; i <= 40; i++) {
      probe.lerpVectors(center, desired, i / 40)
      if (this.paths.cameraSolid(probe.x, probe.y, -probe.z, this.layer)) {
        maxDist = max(0.118, (range * (i - 1.45)) / 40)
        break
      }
    }
    this.positionCamera(center, desired, range, dt, maxDist)
    const close = ease(2.05, 0.79, this.cameraDistance)
    this.body.root.visible = !this.photo && close < 0.83
    cam.lookAt(cam.position.clone().add(look))
    const portrait = clamp((1.14 - cam.aspect) / 0.61)
    const nextFov = this.photo
      ? this.photoFov
      : this.fov + portrait * 12 + this.body.running * 3.6 + close * 7
    if (Math.abs(cam.fov - nextFov) > 0.001) {
      cam.fov = nextFov
      cam.updateProjectionMatrix()
    }
  }
}
