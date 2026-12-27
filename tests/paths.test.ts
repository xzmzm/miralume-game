import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {
  Paths,
  HIGH,
  SUMMIT,
  shore,
  bridges,
  banks,
  level,
  bridgeLevel,
  shops,
  entrance,
  counterSign,
  flights,
  quay,
  quayLevel,
} from '../src/layout.ts'
import { cascade, westGate, westBend, eastBend, stair, tea, type Layer } from '../src/circuit.ts'
import { Explorer, spawn } from '../src/explorer.ts'
import { Fleet } from '../src/launches.ts'
import { workshops } from '../src/workshops.ts'
import { summits } from '../src/summits.ts'
import { ridgeTrails, skybridge } from '../src/highlands.ts'
import { underwaterWalk } from '../src/aquarium.ts'
import { tideSteps } from '../src/trailwork.ts'
import { seabed } from '../src/seafloor.ts'
import { addObservations, observations, exhibits } from '../src/observations.ts'
import { reef, reefGate, ridge, REEF, RIDGE, flightLevel } from '../src/trails.ts'
import { locations } from '../src/guide.ts'
import { distance, type Point } from '../src/routes.ts'
import { markets } from '../src/shops.ts'
import { buildLand, falls, rockX } from '../src/terrain.ts'
import { galleries } from '../src/pavilions.ts'
import { gardens } from '../src/gardens.ts'
import { promenades } from '../src/stonework.ts'
import { random } from '../src/math.ts'
import type { Painter } from '../src/render.ts'

// Build the same paths and prop colliders as the live game. No GPU is needed
// to exercise the rig, third-person camera, route steering or boat journey.
const paths = new Paths()
const painter = {
  scene: new T.Scene(),
  camera: new T.PerspectiveCamera(61, 1.6, 0.075, 590),
  materials: {},
  shader: () => new T.MeshBasicMaterial(),
} as Painter
buildLand(painter)
promenades(painter, paths)
galleries(painter)
markets(painter, paths)
gardens(painter, paths)
tideSteps(painter)
ridgeTrails(painter)
skybridge(painter)
summits(painter, paths)
workshops(painter, paths)
underwaterWalk(painter, paths, painter.scene)
seabed(painter, painter.scene)
addObservations(paths)
const fleet = new Fleet(
  painter,
  paths,
  Array.from({ length: 4 }, () => new T.Vector4()),
)
const staticMeshes: T.Mesh[] = []
painter.scene.traverse((m) => {
  // The stairs are grouped for visibility but baked in world coordinates.
  // The other groups contain moving props in their own local frames.
  if (!(m instanceof T.Mesh) || !m.geometry.index || m.name === 'Alpine flowers') return
  if (m.parent === painter.scene || m.name.startsWith('Tide steps ')) staticMeshes.push(m)
})
const actor = new Explorer(painter, paths)
const network = actor.routes
const dest = (id: string) => locations.find((d) => d.id === id)!
const eps = 0.00001

test('bridge approaches and stair runs join the terraces without height jumps', () => {
  for (const br of bridges) {
    for (const side of banks) {
      const x = side * shore(side, br.s)
      assert.ok(Math.abs(bridgeLevel(br, x) - level(side, br.s)) < eps)
      for (let dx = -1; dx <= 1; dx += 0.05) assert.ok(paths.clear(x + dx, br.s), 'blocked bridge join')
    }
    for (let x = -shore(-1, br.s); x < shore(1, br.s); x += 0.1) {
      assert.ok(paths.clear(x, br.s))
      assert.ok(Math.abs(paths.height(x, br.s) - bridgeLevel(br, x)) < eps)
    }
  }
  for (const side of banks)
    for (const f of flights(side)) {
      assert.ok(Math.abs(level(side, f.end) - f.to) < eps)
      assert.ok(Math.abs(level(side, f.start) - f.from) < eps)
      for (let s = f.start; s < f.end; s += 0.02) {
        assert.ok(Math.abs(level(side, s, true) - level(side, s)) <= 0.1)
      }
    }
})
test('the river and cliff bounds prevent crossing or tunnelling away from the bridges', () => {
  for (const side of banks) {
    const start = { x: side * 15, s: 0 }
    const p = paths.move(start.x, start.s, -side * 55, 0)
    assert.ok(Math.sign(p.x) === side && paths.clear(p.x, p.s, 0.31))
    const high = paths.move(side * 16, HIGH, -side * 30, 0)
    assert.ok(Math.sign(high.x) === -side && paths.clear(high.x, high.s, 0.31))
    for (let s = -14; s <= 55; s++) assert.ok(!paths.clear(0, s))
  }
})
test('all map destinations are connected in both directions with clear lines between waypoints', () => {
  for (const from of locations)
    for (const to of locations) {
      if (from === to) continue
      const route = network.find(from, to)
      const title = from.title + ' → ' + to.title
      assert.ok(route.length > 0, title)
      assert.ok(distance(route.at(-1)!, to) < 0.52, title)
      let previous: Point = from
      for (const p of route) {
        assert.ok(network.straight(previous, p, 0.31), title + ' crosses a prop')
        previous = p
      }
    }
})
test('the two lower promenades are each directly passable without taking the high bridge', () => {
  for (const id of ['lirio', 'sol', 'atlas', 'azul']) {
    const route = network.find(dest(id), dest('low'))
    assert.ok(
      route.every((p) => p.s < 25),
      id + ' is cut off from the lower bridge',
    )
  }
  assert.ok(network.find(dest('high'), dest('nube')).every((p) => p.s > 54))
})
test('benches, café seats, all five counters and the boat landing are usable', () => {
  assert.equal(paths.spots.filter((p) => p.cup).length, 30)
  assert.equal(paths.spots.filter((p) => p.kind === 'shop').length, 5)
  assert.equal(paths.spots.filter((p) => p.cup && p.layer === 1).length, 4)
  for (const spot of paths.spots) {
    const target =
      spot.kind === 'seat' && !spot.cup
        ? { x: spot.x + Math.sin(spot.seat!) * 0.84, s: spot.s, layer: spot.layer }
        : spot
    const route = network.find(spawn, target)
    assert.ok(route.length > 0, spot.label + ' is unreachable at ' + spot.s)
    const stop = route.at(-1)!
    assert.ok(distance(stop, spot) < spot.radius, 'too far to interact at ' + spot.s)
    if (spot.kind === 'seat') {
      actor.place(stop, 0)
      assert.ok(actor.nearby?.spot === spot, spot.label + ' unavailable at ' + spot.x + ', ' + spot.s)
      actor.sit(spot)
      assert.ok(actor.body.seated)
      actor.stand()
      assert.ok(paths.clear(actor.x, actor.s, 0.32, actor.layer))
    }
  }
})
test('holding forward from the first view gets through the café to the upper landing', () => {
  actor.place(spawn, spawn.yaw)
  actor.keys.add('KeyW')
  for (let i = 0; i < 1400 && actor.s < HIGH; i++) actor.update(1 / 36, i / 36)
  actor.clearKeys()
  assert.ok(actor.s >= HIGH, 'forward movement stopped at ' + actor.s)
  assert.ok(Math.abs(actor.y - SUMMIT) < 0.02)
})
test('a full tour really walks the stairs, both spans, and each shop at variable frame rates', () => {
  const randomDt = random(742)
  actor.place(spawn, spawn.yaw)
  let t = 0
  for (const id of ['lirio', 'view', 'high', 'nube', 'azul', 'sol', 'low', 'boat', 'atlas', 'start']) {
    const goal = dest(id)
    assert.ok(actor.walkTo(goal, goal.title, goal.yaw), id)
    actor.runToggled = true
    let frames = 0
    while (actor.route.length && frames++ < 1800) {
      const dt = randomDt(0.013, 0.05)
      const y = actor.y
      actor.update(dt, (t += dt))
      assert.ok(paths.clear(actor.x, actor.s, 0.31), id + ' is outside path')
      assert.ok(Math.abs(actor.y - y) < 0.23, id + ' has a height jump')
      assert.ok(Number.isFinite(painter.camera.position.length()))
    }
    actor.clearKeys()
    assert.equal(actor.arrived, goal.title, 'stuck on the way to ' + goal.title)
    assert.ok(distance(goal, actor) < 0.55, id)
    const shop = shops.find((sh) => sh.id === id)
    if (shop) {
      assert.ok(actor.x * shop.side > entrance(shop))
      assert.equal(actor.nearby?.spot?.shop?.id, id)
    }
  }
})
test('guided cruise passes both bridges and returns safely, including early disembarkation', () => {
  const landing = dest('boat')
  for (const finish of [true, false]) {
    actor.place(landing, landing.yaw)
    fleet.board(actor)
    let n = 0,
      highest = -Infinity
    while (fleet.riding && n++ < 3000) {
      fleet.update(0.04, n * 0.04, actor)
      highest = Math.max(highest, actor.s)
      assert.ok(Number.isFinite(actor.y))
      if (!finish && n === 200) fleet.disembark(actor)
    }
    if (finish) assert.ok(highest > HIGH)
    assert.equal(fleet.riding, false)
    assert.ok(paths.clear(actor.x, actor.s, 0.32, actor.layer))
    assert.ok(distance(actor, landing) < 0.32)
    assert.equal(actor.body.seated, false)
  }
})
test('the widest side views stay under Willow Bridge on both legs of the cruise', () => {
  const bridge = surfaces('Willow Bridge stone')
  const ray = new T.Raycaster()
  const previousRange = actor.cameraRange
  actor.cameraRange = 6.45
  fleet.board(actor)
  try {
    for (const side of banks) {
      let nearest = Infinity
      for (let i = 0; i <= 800; i++) {
        const p = fleet.route.getPointAt(i / 800)
        const d = Math.abs(p.z + bridges[0].s)
        if (side * p.x > 0 && d < nearest) {
          nearest = d
          fleet.rideTime = (fleet.duration * i) / 800
        }
      }
      assert.ok(nearest < 0.21)
      fleet.update(0, 0, actor)
      actor.yaw = actor.desiredYaw = (-side * Math.PI) / 2
      actor.pitch = actor.desiredPitch = 0.408
      actor.cameraDistance = actor.cameraRange
      fleet.update(0, 0, actor)
      const eye = painter.camera.position
      const target = new T.Vector3(actor.x, actor.y + 1.15, -actor.s)
      ray.far = eye.distanceTo(target)
      ray.set(eye, target.sub(eye).normalize())
      assert.ok(ray.far > 3, 'side view too close to the boat')
      assert.equal(ray.intersectObjects(bridge).length, 0, 'inside the bridge arch')
    }
  } finally {
    actor.cameraRange = previousRange
    fleet.disembark(actor)
  }
})

test('pedestrian routes stay off the river and shopkeepers are behind the counters', () => {
  const locals = actor.locals.all
  assert.equal(locals.filter((n) => n.vendor).length, shops.length)
  assert.equal(locals.filter((n) => !n.vendor).length, 6)
  for (const n of locals)
    for (let i = 1; i < n.path.length; i++) {
      assert.ok(network.straight(n.path[i - 1], n.path[i], 0.295), n.name)
    }
})

test('the cruise, other launches and pier have separate clearances', () => {
  // Sweep several discs along each keel, including bows during turns.
  function sweep(path: T.Curve<T.Vector3>, count: number) {
    const points: { x: number; z: number; r: number }[] = []
    for (let i = 0; i <= count; i++) {
      const p = path.getPointAt(i / count),
        dir = path.getTangentAt(i / count)
      for (let offset = -1.72; offset < 2.21; offset += 0.46) {
        const { x, z } = p.clone().addScaledVector(dir, offset)
        points.push({ x, z, r: offset > 1.9 ? 0.84 : 1.06 })
      }
    }
    return points
  }
  const cruise = sweep(fleet.route, 350),
    locals = sweep(fleet.oval, 390)
  for (const { x, z, r } of [...locals, ...cruise]) {
    const dx = Math.max(0, quay.x - x, x - quay.edge)
    const dz = Math.max(0, Math.abs(z + quay.s) - 4)
    assert.ok(Math.hypot(dx, dz) > r + 0.06, 'under the pier')
    assert.ok(Math.min(x - rockX(-1, -z, 0), rockX(1, -z, 0) - x) > r + 0.3)
    if (x < quay.x && Math.abs(z + quay.s) < quay.half + r) {
      assert.ok(quayLevel(x + r, -z) - 0.44 > 2.55, 'canopy intersects the landing steps')
    }
  }
  for (const p of cruise) {
    for (const q of locals) {
      if (Math.abs(p.z - q.z) > 2.8) continue
      assert.ok((p.x - q.x) ** 2 + (p.z - q.z) ** 2 > (p.r + q.r + 0.05) ** 2, 'overlapping ferry lanes')
    }
  }
})

test('a guided walking tour keeps the traveler on screen, including the steep east staircase', () => {
  actor.place(spawn, spawn.yaw)
  let t = 0
  for (const id of ['lirio', 'high', 'nube', 'azul', 'sol', 'low', 'boat', 'atlas', 'start']) {
    const goal = dest(id)
    assert.ok(actor.walkTo(goal, goal.title, goal.yaw))
    let frames = 0
    while (actor.route.length && frames++ < 2400) {
      actor.update(1 / 25, (t += 1 / 25))
      assert.ok(actor.body.root.visible, 'camera against scenery at ' + actor.x + ', ' + actor.s)
      const cam = painter.camera
      cam.updateMatrixWorld()
      const projected = actor.body.root.position
        .clone()
        .add(new T.Vector3(0, 1, 0))
        .project(cam)
      assert.ok(
        Math.abs(projected.x) < 0.85 && Math.abs(projected.y) < 0.92 && projected.z < 1,
        'character outside frame',
      )
    }
    assert.equal(actor.route.length, 0)
    for (let f = 0; f < 23; f++) actor.update(1 / 25, (t += 1 / 25))
  }
})

test('the portrait camera frames the traveler and looking up reveals the canyon rim', () => {
  const cam = painter.camera
  cam.aspect = 390 / 844
  cam.updateProjectionMatrix()
  actor.place(spawn, spawn.yaw)
  cam.updateMatrixWorld()
  const center = actor.body.root.position
    .clone()
    .add(new T.Vector3(0, 1, 0))
    .project(cam)
  assert.ok(Math.abs(center.x) < 0.58)
  actor.look(0, -2)
  for (let f = 0; f < 40; f++) actor.update(0.03, f * 0.03)
  assert.ok(cam.getWorldDirection(new T.Vector3()).y > 0.79)
  assert.ok(cam.position.y > actor.y + 0.16)
  cam.aspect = 1.6
  cam.updateProjectionMatrix()
})

test('all shop conversations frame the nameplate and speaker on phones, tablets and desktop', () => {
  const camera = painter.camera
  const aspect = camera.aspect
  try {
    for (const shop of shops) {
      const arrival = dest(shop.id)
      actor.place(arrival, arrival.yaw)
      const vendor = actor.locals.all.find((n) => n.speaker === shop.id)!
      actor.talking = vendor
      const board = counterSign(shop)
      for (camera.aspect of [9 / 21, 390 / 844, 3 / 4, 1, 4 / 3, 1.4, 1.6, 16 / 9, 21 / 9]) {
        actor.updateCamera(1 / 30)
        camera.updateMatrixWorld()
        const view = shop.name + ' at aspect ' + camera.aspect
        for (const u of [-0.5, 0.5]) {
          for (const v of [-0.5, 0.5]) {
            const corner = new T.Vector3(
              shop.side * (entrance(shop) + board.depth),
              actor.y + board.y + v * board.height,
              -shop.s + u * board.width,
            ).project(camera)
            assert.ok(Math.abs(corner.x) < 1 && Math.abs(corner.y) < 1, view + ' ' + corner.toArray())
          }
        }
        const face = vendor.body.root.position
          .clone()
          .add(new T.Vector3(0, 1.55, 0))
          .project(camera)
        assert.ok(Math.abs(face.x) < 0.9 && face.y > -0.3 && face.y < 0.8, view + ' face ' + face.toArray())
      }
      actor.talking = undefined
    }
  } finally {
    actor.talking = undefined
    camera.aspect = aspect
    camera.updateProjectionMatrix()
  }
})

test('outdoor geometry clears each shop interior', () => {
  const outdoor = { scene: new T.Scene(), materials: {} } as Painter
  buildLand(outdoor)
  galleries(outdoor)
  gardens(outdoor, new Paths())
  for (const child of outdoor.scene.children) {
    if (!(child instanceof T.Mesh)) continue
    const geo = child.geometry,
      position = geo.getAttribute('position')
    const checked = new Uint8Array(position.count)
    for (const i of geo.index.array) {
      if (checked[i]) continue
      checked[i] = 1
      const x = position.getX(i),
        z = position.getZ(i),
        y = position.getY(i)
      if (Math.abs(x) < 18.8 || Math.abs(x) > 28 || y > 26.2 || y < 4.22) continue
      for (const sh of shops) {
        if (Math.abs(z + sh.s) > sh.w * 0.5 - 0.14) continue
        const u = x * sh.side - entrance(sh),
          h = y - level(sh.side, sh.s)
        if (u > 0.12 && u < sh.depth - 0.12 && h > 0.05 && h < 4.195)
          assert.fail(child.name + ' enters ' + sh.name)
      }
    }
  }
})

test('both shop boards are readable past shelves, pendants, rafters and greenery', () => {
  const view = { scene: new T.Scene(), materials: {} } as Painter
  const shopPaths = new Paths()
  markets(view, shopPaths)
  gardens(view, shopPaths)
  galleries(view)
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide })
  for (const mesh of view.scene.children) if (mesh instanceof T.Mesh) mesh.material = material
  const ray = new T.Raycaster()
  ray.layers.enableAll()
  for (const sh of shops) {
    const point = (u: number, height: number, depth: number) =>
      new T.Vector3(sh.side * (entrance(sh) + depth), level(sh.side, sh.s) + height, -sh.s + sh.side * u)
    // Look from either shoulder on the promenade and just inside the door.
    // Sample the lettering and the two edges, including the old overlap.
    for (const outside of [true, false]) {
      const board = counterSign(sh)
      const width = outside ? 3.95 : board.width
      for (const offset of [-0.45, 0.45]) {
        const eye = outside ? point(offset, 1.8, -6.5) : point(offset, 1.87, 0.8)
        for (const x of [-0.47, -0.25, 0, 0.25, 0.47]) {
          for (const y of [-0.36, 0, 0.36]) {
            const target = outside
              ? point(width * x, 3.93 + y, -1.54)
              : point(width * x, board.y + y, board.depth)
            ray.far = eye.distanceTo(target) + 0.01
            ray.set(eye, target.sub(eye).normalize())
            const first = ray.intersectObjects(view.scene.children, false)[0]
            assert.equal(
              first?.object.name,
              sh.name + ' print',
              sh.name + (outside ? ' entrance' : ' counter'),
            )
          }
        }
      }
    }
  }
})

test('walk the entire cliff circuit from the original spawn, back through both passages and home', () => {
  actor.place(spawn, spawn.yaw, spawn.pitch)
  assert.deepEqual([actor.x, actor.s, actor.y], [-11.4, 0.21, 6.8])
  const dt = random(30813)
  let t = 0
  const crossed: string[] = []
  for (const id of [
    'passage',
    'cascade',
    'nube-upper',
    'nube',
    'nube-upper',
    'cascade',
    'passage',
    'start',
  ]) {
    const target = dest(id)
    assert.ok(actor.walkTo(target, target.title, target.yaw))
    actor.runToggled = true
    let frames = 0
    while (actor.route.length && frames++ < 1600) {
      const y = actor.y,
        d = dt(0.013, 0.049)
      actor.update(d, (t += d))
      const here = id + ' at ' + [actor.x, actor.s, actor.y].map((q) => q.toFixed(2)).join(', ')
      assert.ok(paths.clear(actor.x, actor.s, 0.31, actor.layer), here)
      assert.ok(Math.abs(actor.y - y) < 0.17, 'Height jump ' + here)
      assert.ok(
        Math.abs(actor.y - paths.height(actor.x, actor.s, true, actor.layer)) < 0.1,
        'Step height ' + here,
      )
      if (actor.layer) {
        assert.equal(actor.nearby?.local, undefined)
        assert.equal(actor.nearby?.spot?.shop, undefined)
      }
      if (id === 'passage' && !crossed.length) assert.ok(actor.x < 0, 'Took a detour across the river')
      if (
        actor.s > 56 &&
        [
          'Sunspire Passage',
          'Cascade Bridge',
          'Cloud Tea Passage',
          'Nube Upstairs',
          'Nube Stairs',
          'Nube',
        ].includes(actor.district)
      ) {
        if (actor.district !== crossed.at(-1)) crossed.push(actor.district)
      }
    }
    actor.clearKeys()
    assert.equal(actor.arrived, target.title)
    assert.ok(distance(target, actor) < 0.44)
    assert.equal(actor.layer, target.layer ?? 0)
    if (id === 'nube') assert.equal(actor.nearby?.spot?.shop?.id, 'nube')
    if (id === 'nube-upper') assert.equal(actor.y, tea.y)
    if (id === 'cascade') assert.ok(actor.y > cascade.y && actor.y < SUMMIT)
    for (let i = 0; i < 31; i++) actor.update(0.03, (t += 0.03))
  }
  assert.deepEqual(crossed, [
    'Sunspire Passage',
    'Cascade Bridge',
    'Cloud Tea Passage',
    'Nube Upstairs',
    'Nube Stairs',
    'Nube',
    'Nube Stairs',
    'Nube Upstairs',
    'Cloud Tea Passage',
    'Cascade Bridge',
    'Sunspire Passage',
  ])
})

function walkBothWays(waypoints: number[][], check: (x: number, s: number) => void) {
  actor.place({ x: waypoints[0][0], s: waypoints[0][1] }, -Math.PI / 2)
  let t = 0
  const step = () => {
    const y = actor.y
    actor.update(1 / 36, (t += 1 / 36))
    assert.ok(Math.abs(actor.y - y) < 0.056)
    assert.ok(paths.clear(actor.x, actor.s, 0.31, actor.layer))
  }
  for (const [x, s] of [...waypoints.slice(1), ...waypoints.slice(0, -1).reverse()]) {
    actor.look(Math.atan2(x - actor.x, s - actor.s) - actor.desiredYaw, 0)
    for (let i = 0; i < 20; i++) step()
    actor.keys.add('KeyW')
    let i = 0
    while (distance(actor, { x, s }) > 0.12 && i++ < 1120) step()
    actor.clearKeys()
    for (let k = 0; k < 18; k++) step()
    assert.ok(distance(actor, { x, s }) < 0.15, 'Stopped on approach to ' + x + ', ' + s)
    check(x, s)
  }
}

test('walk with keyboard input from the marked end of Sunspire Bridge and back without snapping floors', () => {
  const waypoints = [
    [-3, HIGH],
    [westGate, HIGH],
    [westBend, HIGH],
    [westBend, cascade.s],
    [cascade.left, cascade.s],
    [0, cascade.s],
    [cascade.right, cascade.s],
    [eastBend, cascade.s],
    [eastBend, tea.s],
    [stair.high, tea.s],
    [stair.high, stair.turn + 1.4],
    [stair.low, stair.turn + 1.4],
    [stair.low, tea.s],
  ]
  walkBothWays(waypoints, (x, s) => {
    if (x === stair.high && s === tea.s) assert.equal(actor.layer, 1)
    if (x === stair.low && s === tea.s) assert.equal(actor.nearby?.spot?.shop?.id, 'nube')
  })
  assert.ok(Math.abs(actor.y - bridgeLevel(bridges[1], actor.x)) < eps)
})

test('walls, both railings, the stair divider and the two stacked tea floors are independent', () => {
  function against(x: number, s: number, dx: number, ds: number, layer: Layer = 0) {
    assert.ok(paths.clear(x, s, 0.32, layer), 'bad probe ' + [x, s, layer].join())
    const p = paths.move(x, s, dx, ds, 0.32, layer)
    assert.ok(paths.clear(p.x, p.s, 0.31, p.layer))
    return p
  }
  for (const sign of [-1, 1]) {
    for (const x of [westBend, eastBend])
      assert.ok(Math.abs(against(x, 74, sign * 80, 0).x - x) < cascade.half - 0.31)
    for (const x of [-23, 0, 8, 17])
      assert.ok(Math.abs(against(x, cascade.s, 0, sign * 85).s - cascade.s) < cascade.half - 0.31)
    for (const x of [stair.low, stair.high])
      assert.ok(Math.abs(against(x, 74, sign * 12, 0).x - x) < stair.half - 0.31)
    assert.ok(Math.abs(against(-22, HIGH, 0, sign * 45).s - HIGH) < cascade.half - 0.31)
    assert.ok(Math.abs(against(30, tea.s, 0, sign * 45).s - tea.s) < cascade.half - 0.31)
  }
  const xy = { x: 22.55, s: tea.s }
  assert.equal(paths.height(xy.x, xy.s), SUMMIT)
  assert.equal(paths.height(xy.x, xy.s, false, 1), tea.y)
  assert.ok(!network.straight(xy, { ...xy, layer: 1 }))
  const stairs = network.find(xy, { ...xy, layer: 1 })
  assert.ok(stairs.some((p) => p.s > stair.turn))
  assert.ok(against(xy.x, tea.s, 18, 0).x < 24)
  const tunnel = against(xy.x, tea.s, 8, 0, 1)
  assert.ok(tunnel.x > tea.x && tunnel.layer === 0)
  assert.ok(against(xy.x, tea.s, -80, 0, 1).x > tea.center - tea.radius)
  assert.equal(paths.clear(stair.high, 69.09), false, 'walked into the planter')
  for (let x = 24.12; x < 25.7; x += 0.04) {
    const lower = against(x, 68.47, 0, 12)
    assert.equal(lower.layer, 0)
    assert.ok(lower.s < stair.door, 'climbed through the wall beneath the upper doorway')
  }
  assert.ok(against(stair.low, 68.9, 0, 12, 1).s < stair.door)
  assert.ok(against(stair.low, 74, 0, 80).s < stair.end)
})

function surfaces(name: string) {
  const meshes = staticMeshes.filter((m) => m.name === name)
  assert.ok(meshes.length, name)
  for (const mesh of meshes) mesh.material = new T.MeshBasicMaterial({ side: T.DoubleSide })
  return meshes
}

test('both arrows at every tide stair landing point into the open flights', () => {
  const lights = surfaces('Tide steps light')
  const ray = new T.Raycaster()
  ray.far = reef.half
  for (const side of banks) {
    const x = side * reef.bend
    for (const s of [reefGate(side).s, reef.hall]) {
      const center = new T.Vector3(x, paths.height(x, s, false, REEF) + 1.6, -s)
      for (const wall of [new T.Vector3(side, 0, 0), new T.Vector3(0, 0, s === reef.hall ? -1 : 1)]) {
        const across = new T.Vector3(-wall.z, 0, wall.x)
        for (const d of banks) {
          // At mid-height only the tip of the illuminated chevron is solid.
          ray.set(center.clone().addScaledVector(across, d * 0.13), wall)
          const tip = ray.intersectObjects(lights, false).length > 0
          const step = center.clone().addScaledVector(across, d * (reef.half + 1))
          assert.equal(tip, paths.clear(step.x, -step.z, 0.32, REEF), 'arrow toward ' + step.toArray())
        }
      }
    }
  }
})

test('both descents and the bookshop floor are hidden behind the river bank', () => {
  const cliffs = surfaces('Karst cliff')
  const ray = new T.Raycaster()
  const shop = shops.find((s) => s.id === 'atlas')!
  for (const s of [-2, 0, 2, 4]) {
    const eye = new T.Vector3(-2, 2.29, -s)
    const floor = new T.Vector3(-entrance(shop) - shop.depth / 2, level(-1, shop.s) - 0.18, -shop.s)
    ray.far = eye.distanceTo(floor) - 0.05
    ray.set(eye, floor.sub(eye).normalize())
    assert.ok(ray.intersectObjects(cliffs).length, 'exposed bookshop floor from ' + s)
  }
  for (const side of banks) {
    const door = reefGate(side)
    for (let s = door.s + reef.half; s < reef.hall - reef.half; s += 0.5) {
      for (const height of [0.15, 1.08, 2.24, 3.5]) {
        const y = flightLevel(door.descent, s) + height
        if (y < 0 || y > door.y - 0.5) continue
        // Aim at the near wall below the promenade from both directions of travel.
        for (const offset of [-12, 0, 12]) {
          const wall = new T.Vector3(side * (reef.bend - reef.half), y, -s)
          const eye = new T.Vector3(0, 2.26, -s + offset)
          ray.far = eye.distanceTo(wall) - 0.1
          ray.set(eye, wall.sub(eye).normalize())
          assert.ok(ray.intersectObjects(cliffs).length, 'exposed stair at ' + [side, s, y, offset])
        }
      }
    }
  }
})

test('the cliff houses beside the ridge stairs retain their decks, windows and roof rims', () => {
  const stone = surfaces('Upper village stone')
  const glass = surfaces('Upper village window')
  const cliff = surfaces('Karst cliff')
  const ray = new T.Raycaster()
  // Probe horizontal strips across the two stacked west balconies and both east landings.
  for (const [x, s, floor, roof] of [
    [-ridge.entry, 85.67, 27.39, 31.2],
    [-ridge.entry, 89.33, 31.88, 35.2],
    [ridge.entry, 94.32, 25.62, 29.0],
    [ridge.returnX, 93.42, 41.95, 45.4],
  ]) {
    for (const [y, surface] of [
      [floor - 0.2, stone],
      [floor + 1.7, glass],
      [roof, stone],
    ] as const) {
      for (let k = -1.6; k <= 1.6; k += 0.2) {
        ray.set(new T.Vector3(x, y, -s + k), new T.Vector3(Math.sign(x), 0, 0))
        const house = ray.intersectObjects(surface)[0]
        const rock = ray.intersectObjects(cliff)[0]
        const at = [x, y, s - k].join(', ')
        assert.ok(house && house.distance > ridge.half && house.distance < 6, 'broken facade at ' + at)
        assert.ok(!rock || house.distance < rock.distance, 'buried facade at ' + at)
      }
    }
  }
})

test('each waterfall beside the ridge has continuous rock on both sides', () => {
  const stacks = surfaces('Water source cliff')
  const ray = new T.Raycaster()
  for (const f of falls) {
    if (f.s < ridge.gate) continue
    for (const ds of [-0.56, 0, 0.56]) {
      for (let y = 2; y < f.h - 4; y += 1.25) {
        const start = ridge.entry - ridge.half
        ray.far = start - Math.abs(f.x) + 0.4
        ray.set(new T.Vector3(f.side * start, y, -f.s - ds), new T.Vector3(-f.side, 0, 0))
        const hits = ray.intersectObjects(stacks)
        assert.ok(
          hits.length >= 2 && hits.at(-1)!.distance - hits[0].distance > 0.36,
          'open rock behind waterfall at ' + [f.s + ds, y],
        )
      }
    }
  }
})

test('the stair supports and portal masonry stay outside the gallery vaults', () => {
  const joists = surfaces('Ridge trail oak')
  const ray = new T.Raycaster()
  for (const x of [westBend, eastBend]) {
    for (let s = ridge.gate; s < 81; s += 0.17) {
      for (const dx of [-1.2, 0, 1.2]) {
        const y = paths.height(x + dx, s)
        ray.far = 3.9
        ray.set(new T.Vector3(x + dx, y + 0.1, -s), new T.Vector3(0, 1, 0))
        assert.equal(ray.intersectObjects(joists).length, 0, 'beam in vault at ' + [x + dx, s])
      }
    }
  }
  const gateway = surfaces('Cascade Bridge wall')
  // The eastern approach rises immediately behind the door.
  ray.far = 4.1
  for (let x = cascade.right + 0.6; x < cascade.right + 4; x += 0.2) {
    const y = paths.height(x, cascade.s)
    ray.set(new T.Vector3(x, y, -cascade.s), new T.Vector3(0, 1, 0))
    assert.equal(ray.intersectObjects(gateway).length, 0, 'low lintel at ' + x)
  }
})

test('both bridge signs have footings and the last river arches have piers', () => {
  const footings = surfaces('Terrace gardens stone')
  const piers = surfaces('Arcades wall')
  const ray = new T.Raycaster()
  for (const side of banks) {
    const x = side * (shore(side, HIGH - 3) - 0.36)
    ray.far = 0.2
    ray.set(new T.Vector3(x, SUMMIT + 0.09, -HIGH + 3.06), new T.Vector3(0, -1, 0))
    assert.ok(ray.intersectObjects(footings).length, 'unsupported sign on bank ' + side)
    ray.far = 2
    ray.set(new T.Vector3(side * shore(side, ridge.gate), 1, -ridge.gate), new T.Vector3(side, 0, 0))
    assert.ok(ray.intersectObjects(piers).length, 'missing pier on bank ' + side)
  }
})

test('the camera stays on the traveler’s side of rocks, storefronts and overhanging balconies', () => {
  // Raycast the actual triangles independently of the camera's collision index.
  const walls = staticMeshes.filter((m) => / (stone|cliff|moss|wall|paving|flat|window)$/.test(m.name))
  for (const m of walls) (m.material as T.Material).side = T.DoubleSide
  const ray = new T.Raycaster()
  const previousRange = actor.cameraRange
  const views = [
    [ridge.entry, 84, Math.PI / 2, 0.018, RIDGE, 4.9],
    [-31.36, 80.29, Math.PI, 0.48, RIDGE, 4.9],
    [50.64, 38.29, -Math.PI / 4, 0.06, RIDGE, 4.91],
    [16.32, -27, 0, 0, 0, 4.89],
    [17.64, 38, Math.PI, 0.076, 0, 4.89],
    [16.64, 21.29, -Math.PI / 2, 0.48, 0, 4.91],
    [-17.28, 32.01, 0.262, 0.08, 0, 6.3],
    [-14.72, 5.13, 2.356, 0.75, 0, 6.3],
    [17.28, -5.11, 4.974, 0.75, 0, 6.3],
  ] as const
  try {
    for (const [x, s, yaw, pitch, layer, range] of views) {
      const here = [x, s, yaw].join(', ')
      assert.ok(paths.clear(x, s, 0.315, layer), here)
      actor.cameraRange = range
      actor.place({ x, s, layer }, yaw, pitch)
      for (let i = 0; i < 24; i++) actor.updateCamera(0.03)
      assert.ok(actor.body.root.visible, 'camera collapsed at ' + here)
      const eye = painter.camera.position
      for (const height of [1.17, 1.58]) {
        const point = new T.Vector3(x, actor.y + height, -s)
        ray.far = eye.distanceTo(point) - 0.08
        ray.set(eye, point.sub(eye).normalize())
        const hit = ray.intersectObjects(walls, false)[0]
        assert.ok(!hit, hit?.object.name + ' hides the traveler at ' + here)
      }
    }
  } finally {
    actor.cameraRange = previousRange
  }
})

test('the rendered path has a floor and headroom through the carved rock, under the buildings and up the tea stairs', () => {
  // Sample both edges as well as the centre. Test triangles rather than
  // vertices: a long boulder face can span the path with all corners outside.
  const samples: { x: number; s: number; y: number; body: T.Box3; floor: boolean }[] = []
  const cells = new Map<number, number[]>()
  function run(x: number, s: number, toX: number, toS: number, half: number, layer: Layer = 0) {
    const n = Math.ceil(Math.hypot(toX - x, toS - s) / 0.19)
    for (let i = 0; i <= n; i++)
      for (const k of half ? [-half, 0, half] : [0]) {
        const a = x + ((toX - x) * i) / n + (toX === x ? k : 0),
          z = s + ((toS - s) * i) / n + (toS === s ? k : 0)
        if (!paths.clear(a, z, 0.317, layer)) continue
        const y = paths.height(a, z, true, layer)
        const body = new T.Box3(
          new T.Vector3(a - 0.2, y + 0.24, -z - 0.2),
          new T.Vector3(a + 0.2, y + 1.82, -z + 0.2),
        )
        const index = samples.push({ x: a, s: z, y, body, floor: false }) - 1
        const id = Math.floor(a) * 128 + Math.floor(z)
        if (!cells.has(id)) cells.set(id, [])
        cells.get(id)!.push(index)
      }
  }
  run(westGate + 1, HIGH, westBend, HIGH, 1.3)
  run(westBend, HIGH, westBend, cascade.s, 1.3)
  run(westBend, cascade.s, eastBend, cascade.s, 1.3)
  run(eastBend, cascade.s, eastBend, tea.s, 1.3)
  run(eastBend, tea.s, tea.x + 1.4, tea.s, 1.3)
  run(tea.x + 1.4, tea.s, 17, tea.s, 0.97, 1)
  run(stair.high, tea.s, stair.high, stair.door + 1, 0.71, 1)
  run(stair.high, stair.door + 1, stair.high, stair.turn + 1.4, 0.71)
  run(stair.high, stair.turn + 1.4, stair.low, stair.turn + 1.4, 0.71)
  run(stair.low, stair.turn + 1.4, stair.low, tea.s, 0.71)
  run(17.11, 63, 17.11, 69, 0.46)
  run(-14.1, quay.s, -4.84, quay.s, 0.82)
  run(-5.6, -30, -5.6, -23, 0.59)
  assert.ok(samples.length > 2400)
  for (const d of banks) {
    const gate = reefGate(d)
    run(d * 17, gate.s, d * gate.seam, gate.s, 1.45)
    run(d * gate.seam, gate.s, d * reef.bend, gate.s, 1.59, REEF)
    run(d * reef.bend, gate.s, d * reef.bend, reef.hall, 1.59, REEF)
    run(d * ridge.entry, 71.87, d * ridge.entry, ridge.seam, 1.09)
    run(d * ridge.entry, ridge.seam, d * ridge.entry, ridge.turn, 1.09, RIDGE)
    run(d * ridge.entry, ridge.turn, d * ridge.returnX, ridge.turn, 1.09, RIDGE)
    run(d * ridge.returnX, ridge.turn, d * ridge.returnX, ridge.span, 1.09, RIDGE)
    run(d * 31.48, ridge.span, d * 31.48, 34, 0.54, RIDGE)
  }
  run(-reef.bend, reef.hall, reef.bend, reef.hall, 1.71, REEF)
  run(0, reef.grotto - 4.48, 0, reef.dome + 4.48, 1.71, REEF)
  run(-37.3, ridge.span, 38.2, ridge.span, 1.22, RIDGE)
  assert.ok(samples.length > 9150)
  const triangle = new T.Triangle(),
    bounds = new T.Box3(),
    hit = new T.Vector3()
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0))
  for (const m of staticMeshes) {
    if (!(m instanceof T.Mesh) || !m.geometry.index) continue
    const vertices = m.geometry.attributes.position,
      index = m.geometry.index.array
    const { a, b, c } = triangle
    for (let i = 0; i < index.length; i += 3) {
      a.fromBufferAttribute(vertices, index[i])
      b.fromBufferAttribute(vertices, index[i + 1])
      c.fromBufferAttribute(vertices, index[i + 2])
      bounds.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
      if (bounds.min.z > 31 || bounds.max.z < -103 || bounds.max.y < -10 || bounds.min.y > 62.1) continue
      for (let x = Math.floor(bounds.min.x - 0.2); x <= bounds.max.x + 0.2; x++)
        for (let s = Math.floor(-bounds.max.z - 0.2); s <= -bounds.min.z + 0.2; s++) {
          const ids = cells.get(x * 128 + s)
          if (!ids) continue
          for (const j of ids) {
            const p = samples[j]
            if (p.body.intersectsBox(bounds) && p.body.intersectsTriangle(triangle))
              assert.fail(m.name + ' obstructs walk at ' + [p.x, p.s, p.y].map((v) => v.toFixed(2)))
            if (p.floor || bounds.min.y > p.y + 0.08 || bounds.max.y < p.y - 0.08) continue
            ray.origin.set(p.x, p.y + 0.09, -p.s)
            if (ray.intersectTriangle(a, b, c, false, hit) && Math.abs(hit.y - p.y) < 0.08) p.floor = true
          }
        }
    }
  }
  for (const p of samples)
    assert.ok(p.floor, 'no supporting surface at ' + [p.x, p.s, p.y].map((v) => v.toFixed(2)))
})

test('the glass walk, both summit climbs and observation points form a continuous walking tour', () => {
  actor.place(spawn, spawn.yaw)
  actor.runToggled = true
  const randomStep = random(7294)
  const visited = new Set<string>()
  const gates = new Set<string>()
  let t = 0
  function walk(p: Point & { yaw: number }, id: string) {
    assert.ok(actor.walkTo(p, id, p.yaw), id)
    assert.ok(actor.metersLeft >= distance(actor, p) - 0.35)
    let frames = 0
    while (actor.route.length && frames++ < 2800) {
      const dt = randomStep(0.013, 0.06)
      const a = actor.layer,
        old = { x: actor.x, s: actor.s },
        h = actor.y
      actor.update(dt, (t += dt))
      const where = id + ' ' + actor.x.toFixed(2) + ', ' + actor.s.toFixed(2)
      assert.ok(paths.clear(actor.x, actor.s, 0.309, actor.layer), where)
      assert.ok(Math.abs(h - actor.y) < dt * 3.58 + 0.01, 'abrupt height change ' + where)
      assert.ok(distance(old, actor) < dt * 5.22 + 0.02, 'abrupt horizontal change ' + where)
      if (a !== actor.layer) gates.add([a || actor.layer, Math.sign(actor.x)].join('/'))
      if (actor.layer === REEF || actor.layer === RIDGE) {
        visited.add(actor.district)
        assert.ok(!actor.nearby?.local && !actor.nearby?.spot?.shop)
        assert.ok(actor.body.root.visible, 'camera too close on ' + where)
      }
    }
    assert.equal(actor.route.length, 0, 'did not reach ' + id)
    assert.equal(actor.metersLeft, 0)
    assert.equal(actor.layer, p.layer ?? 0)
    assert.ok(distance(actor, p) < 0.23, 'off the mark at ' + id)
  }
  for (const id of ['shoal', 'jellies', 'coral', 'turtle', 'ray', 'scope', 'flock', 'mill']) {
    const note = observations.find((n) => n.id === id)!
    walk(note, id)
    assert.equal(actor.nearby?.spot?.note?.id, id)
    actor.observing = note
    actor.update(0.032, (t += 0.032), true)
    assert.equal(actor.body.root.visible, false)
    assert.ok(painter.camera.position.toArray().every(Number.isFinite))
    assert.ok(painter.camera.quaternion.toArray().every(Number.isFinite))
    actor.observing = undefined
  }
  walk(dest('start'), 'home')
  assert.deepEqual([...gates].sort(), ['2/-1', '2/1', '3/-1', '3/1'])
  assert.equal(visited.size, 9)
  actor.clearKeys()
})

test('a walk through either door stays on its own floor at overlaps, with no shortcuts through glass or railings', () => {
  const move = (x: number, s: number, dx: number, ds: number, layer: Layer = 0) =>
    paths.move(x, s, dx, ds, 0.32, layer)
  for (const side of banks) {
    const d = reefGate(side)
    const entry = move(side * (d.gate - 1.05), d.s, side * 4, 0)
    assert.equal(entry.layer, REEF)
    assert.equal(move(entry.x, entry.s, -side * 4, 0, entry.layer).layer, 0)
    const ascent = move(side * ridge.entry, ridge.gate - 0.4, 0, 5)
    assert.equal(ascent.layer, RIDGE)
    assert.equal(move(ascent.x, ascent.s, 0, -5, ascent.layer).layer, 0)
    const wall = move(side * 12.6, reef.hall, 0, 23, REEF)
    assert.ok(wall.s < reef.hall + reef.half)
    const rail = move(side * 13, ridge.span, 0, -23, RIDGE)
    assert.ok(rail.s > ridge.span - ridge.width)
    const cliff = move(side * ridge.returnX, 69, side * 32, 0, RIDGE)
    assert.ok(Math.abs(cliff.x) < ridge.returnX + ridge.half)
  }
  const crossing = { x: 0, s: ridge.span }
  const low = { ...crossing, layer: REEF },
    high = { ...crossing, layer: RIDGE }
  assert.ok(paths.clear(0, ridge.span, 0.32, REEF))
  assert.ok(paths.clear(0, ridge.span, 0.32, RIDGE))
  assert.ok(!paths.clear(0, ridge.span))
  assert.equal(paths.height(0, ridge.span, false, REEF), reef.depth)
  assert.equal(paths.height(0, ridge.span, false, RIDGE), ridge.y - ridge.sag)
  assert.ok(!network.straight(low, high))
  const route = network.find(low, high)
  assert.ok(route.some((stop) => stop.layer === 0))
  assert.ok(route.some((stop) => stop.s > 98))
  assert.equal(route.at(-1)?.layer, RIDGE)
})

test('visitors enter both summit buildings through the arch and can turn around inside', () => {
  for (const exhibit of exhibits) {
    const mill = exhibit.id === 'millstone'
    const outside = dest(mill ? 'mill' : 'scope')
    actor.place(outside, outside.yaw)
    let t = 0
    for (const to of [exhibit, outside]) {
      assert.ok(actor.walkTo(to, exhibit.name, to.yaw))
      let i = 0
      while (actor.route.length && i++ < 610) {
        actor.update(0.029, (t += 0.029))
        assert.equal(actor.layer, RIDGE)
        assert.ok(paths.clear(actor.x, actor.s, 0.307, RIDGE), exhibit.name)
      }
      assert.ok(distance(actor, to) < 0.24, exhibit.name)
      if (to === exhibit) {
        assert.equal(actor.district, exhibit.name)
        assert.equal(actor.nearby?.spot?.note?.id, exhibit.id)
        for (let j = 0; j < 20; j++) {
          actor.look(Math.PI * 0.1, 0)
          actor.update(0.038, (t += 0.038))
          assert.ok(painter.camera.position.y < 63.42)
        }
      }
    }
  }
})

test('walk both new crossings by hand in both directions, including both side galleries', () => {
  const west = reefGate(-1),
    east = reefGate(1)
  const junction = [0, reef.hall]
  walkBothWays(
    [
      [-west.gate + 1, west.s],
      [-reef.bend, west.s],
      [-reef.bend, reef.hall],
      junction,
      [0, reef.grotto],
      junction,
      [0, reef.dome],
      junction,
      [reef.bend, reef.hall],
      [reef.bend, east.s],
      [east.gate - 1, east.s],
    ],
    (x, s) => {
      const atDoor = x !== 0 && Math.abs(x) < reef.bend
      assert.equal(actor.layer, atDoor ? 0 : REEF)
      if (x === 0) assert.equal(actor.y, reef.depth)
    },
  )
  const start = ridge.gate - 0.6
  walkBothWays(
    [
      [-ridge.entry, start],
      [-ridge.entry, ridge.turn],
      [-ridge.returnX, ridge.turn],
      [-ridge.returnX, ridge.span],
      [0, ridge.span],
      [ridge.returnX, ridge.span],
      [ridge.returnX, ridge.turn],
      [ridge.entry, ridge.turn],
      [ridge.entry, start],
    ],
    (x, s) => {
      assert.equal(actor.layer, s === start ? 0 : RIDGE)
      if (x === 0) assert.ok(Math.abs(actor.y - ridge.y + ridge.sag) < 0.01)
    },
  )
})

test('the camera faces the far bank and stays between the cables on a guided walk to midspan', () => {
  const to = dest('skybridge')
  for (const side of banks) {
    actor.place({ x: 10 * side, s: ridge.span, layer: RIDGE }, (-side * Math.PI) / 2)
    assert.ok(actor.walkTo(to, to.title, to.yaw))
    let i = 0
    while (actor.route.length && i++ < 250) actor.update(0.031, i * 0.031)
    assert.equal(actor.route.length, 0)
    for (let j = 0; j < 50; j++) actor.update(0.031, (i + j) * 0.031)
    const cam = painter.camera.position
    assert.ok(cam.x * side > 3)
    assert.ok(Math.abs(cam.z + ridge.span) < ridge.width - 0.5)
  }
})
