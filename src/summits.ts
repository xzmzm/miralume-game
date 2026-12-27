import * as T from 'three'
import { Batch, Geo } from './geo.ts'
import type { Painter } from './render.ts'
import {
  abs,
  cos,
  damp,
  ease,
  lerp,
  max,
  min,
  mix,
  noise,
  PI,
  random,
  rot,
  sin,
  TAU,
  tint,
  v,
  type RNG,
  type V,
} from './math.ts'
import { banks, type Paths, type Side } from './layout.ts'
import { ridge, RIDGE, gardenMargin, millRoom, starRoom } from './trails.ts'
import { deep, bronze, ivory, rail, railLine, standard, stucco } from './stonework.ts'
import { hanging, planter, shrub, tree } from './botany.ts'
import { boulder } from './terrain.ts'
import { bench } from './furnish.ts'
import { rose } from './trailwork.ts'

const { inner, outer, south, north, corner, returnX, half, span, width, y } = ridge
const pine = 0x126560,
  indigo = 0x244366,
  sky = 0x49889a,
  copper = 0xc78647,
  brass = 0xe7b86b,
  oak = 0x774126
const mill = v(millRoom.x, y, -millRoom.s),
  tower = v(starRoom.x, y, -starRoom.s),
  lens = v(32.6, y, -34)
const point =
  (p: V, yaw: number) =>
  (u: number, h: number, w = 0) =>
    v(p.x + cos(yaw) * u + sin(yaw) * w, p.y + h, p.z - sin(yaw) * u + cos(yaw) * w)
const radial = (p: V, a: number, h: number, r: number) => v(p.x + r * sin(a), p.y + h, p.z + r * cos(a))

// A pair of high alpine terraces. The last stair meets a cut corner of
// each terrace. Keep both cuts and both bridge mouths free of railings.
function terrace(b: Batch, r: RNG, paths: Paths, d: Side) {
  for (const sign of banks) {
    paths.disc(d * (returnX + 1.89 * sign), north - 0.41, 0.331, 4.09, false, RIDGE)
    paths.disc(d * inner, span + 2.04 * sign, 0.342, 5.77, false, RIDGE)
  }
  const gap = returnX - half - inner,
    at = (x: number, s: number, h = 0) => v(d * x, y + h, -s)
  const edge = [
    at(inner, south + corner),
    at(inner + corner, south),
    at(outer - corner, south),
    at(outer, south + corner),
    at(outer, north - corner),
    at(outer - corner, north),
    at(returnX + half, north),
    at(returnX - half, north),
    at(inner, north - gap),
    at(inner, span + width),
    at(inner, span - width),
  ]
  for (const [i, a] of edge.entries()) {
    const z = edge[(i + 1) % edge.length],
      len = a.distanceTo(z)
    const below = (p: V, h: number) => v(p.x, p.y - h, p.z)
    // The buttresses grow back into the mountain toward the foot.
    b.geo('cliff').grid(Math.ceil(len * 1.88), 18, (u, t) => {
      const p = v().lerpVectors(a, z, u),
        f = 1 - t
      const grain = noise(p.x * 0.38 + p.z * 0.091 + t * 2, p.z * 0.42 - t * 3)
      const crease = noise(p.z * 0.97 - t * 1.2, p.x * 0.92 + t * 3)
      const h = f * (22 + noise(p.x * 0.27, p.z * 0.16) * 3)
      const amount = ease(0, 0.16, f)
      const bulge = amount * (1.47 * grain + 0.51 * crease + 0.34)
      const x = d * lerp(abs(p.x), max(47, abs(p.x)), f ** 1.9) - d * bulge
      const z0 = p.z + bulge * (p.z + 42) * 0.079
      return {
        p: v(x, y - h, z0),
        uv: [(a.x === z.x ? z0 : x) / 7, h / 9],
        c: tint(0x9daa91, 0.87 + 0.19 * grain + 0.077 * crease),
      }
    })
    b.beam(below(a, 0.27), below(z, 0.27), 0.59, 0.525, stucco, 'stone')
    b.beam(below(a, 0.53), below(z, 0.53), 0.53, 0.103, deep, 'stone')
    if (i === 6 || i === 9) continue
    b.beam(a, z, 0.36, 0.192, ivory, 'stone')
    railLine(b, a, z, 1.01)
    if (i !== 5 && i !== 8 && i !== 10) standard(b, a, 2.68)
    for (let k = 0.63; k < len - 0.68; k += r(1.26, 3.11)) {
      const p = v().lerpVectors(a, z, k / len)
      const yaw = Math.atan2(d * (a.z - z.z), d * (z.x - a.x))
      hanging(
        b,
        r,
        p.clone().add(v(0.31 * sin(yaw), -0.05, 0.31 * cos(yaw))),
        2.48,
        r(1.44, 5.71),
        yaw,
        r.pick([4, 5, 11]),
      )
      if (i > 1 && i < 6) {
        shrub(b, r, p, 0.96, r.pick([0, 3, 5, 13]))
        if (i < 5 && k > 1.2 && !((i === 2 || i === 4) && k < 3)) {
          const root = p.clone().add(v(1.64 * sin(yaw), -1.6, 1.64 * cos(yaw)))
          boulder(b, r, root, 1.58, r(1.6, 3.6), 1.8, true)
          if (r() < 0.66) tree(b, r, root, r(5.8, 11.9), 1, d * 0.137)
        }
      }
    }
  }
  // A broad path from the stairs forks at the bridge. A finer trail
  // goes all the way around each landmark, through the flower beds.
  const towerX = d < 0 ? abs(mill.x) : tower.x,
    towerS = d < 0 ? -mill.z : -tower.z
  const field = (x: number, s: number) => {
    const path = 31.18 + 0.97 * sin((s - 35) * 0.38)
    const spoke = span + (towerS - span) * ease(30, 42, x)
    const ring = Math.hypot(x - towerX, s - towerS)
    return min(
      abs(x - path) - 1.29,
      max(abs(s - spoke) - 1.49, x - towerX),
      ring - 5.19,
      Math.hypot(x - 33, s - 34) - 3.84,
      abs((x - 39) ** 2 / 83 + (s - 42) ** 2 / 126 - 1) * 4.5 - 0.78,
    )
  }
  const ground = b.geo('stone')
  // World-space noise on a common grid softens the edges of the paths.
  ground.grid(96, 107, (u, w) => {
    const s = lerp(south, north, w)
    const x = lerp(
      inner + max(0, south + corner - s, s - north + gap),
      outer - max(0, south + corner - s, s - north + corner),
      u,
    )
    const f = field(x, s) + 0.26 * noise(x * 1.38, s * 1.56)
    const plant = mix(0x628750, d < 0 ? 0xc1ce5e : 0x8eafa1, 0.53 + 0.44 * noise(x * 0.32, s * 0.49))
    const c = mix(0xe7ce96, plant, ease(-0.3, 0.41, f))
    return {
      p: at(x, s),
      n: v(0, 1, 0),
      c: tint(c, 0.92 + 0.1 * noise(x * 1.07, s * 2.44) + 0.086 * noise(x * 0.48, s * 0.32)),
    }
  })
  for (let j = 0; j < 131; j++) {
    const x = r(inner, outer),
      s = r(south, north)
    if (gardenMargin(x, s) < 0.88 || abs(field(x, s)) > 0.38) continue
    b.oval(
      at(x, s, -0.026),
      r(0.13, 0.38),
      r(0.03, 0.061),
      r(0.12, 0.28),
      r.pick([stucco, ivory, 0xb39762]),
      'stone',
      r(0, PI),
      6,
    )
  }
  // Live trees, seating and a lantern garden on the two lookouts.
  for (const [x, s, h] of [
    [38, 30.7, 6.94],
    [48.13, 32.82, 8.6],
    [47.65, 52.87, 6.61],
    [39.3, 53.84, 7.84],
  ]) {
    const root = at(x, s, -0.12)
    tree(b, r, root, h, 2, d * 0.088)
    paths.disc(root.x, s, h * 0.131, h, true, RIDGE)
    for (let k = 0; k < 11; k++)
      shrub(b, r, radial(root, k * 2.41, 0.083, r(0.25, 0.76)), r(0.56, 1.23), r.pick([2, 3, 9, 13]))
  }
  for (const [x, s] of [
    [28.66, 35.02],
    [28.66, 48.71],
  ]) {
    bench(b, paths, at(x, s), (-d * PI) / 2, true, RIDGE, 'Sit above the falls')
    for (const sign of banks) {
      const p = at(x + 0.06, s + sign * 1.62)
      planter(b, r, p, 0.369, sign < 0 ? 1 : 0)
      paths.disc(p.x, -p.z, 0.372, 0.75, false, RIDGE)
    }
  }
  for (const [x, s] of [
    [27.24, 38.35],
    [27.24, 46.89],
    [37.7, 50.86],
    [40.28, 33.68],
    [46.76, 49.31],
  ]) {
    const p = at(x, s)
    standard(b, p, 2.49)
    paths.disc(p.x, s, 0.131, 2.5, false, RIDGE)
  }
  return field
}

// Flowers use tapered leaves, a bent stem and a cup of folded petals.
// The wind travels over the whole meadow, with the stems rooted in place.
function flowers(g: Painter, r: RNG, d: Side, field: (x: number, s: number) => number) {
  const bed = new Geo()
  const add = (x: number, s: number, h: number, c: number) =>
    bed.add(v(d * x, y + h, -s), v(0, 1, 0), c, h, 0)
  for (let i = 0; i < 5600; i++) {
    const x = r(inner, outer),
      s = r(south, north),
      edge = gardenMargin(x, s)
    const f = field(x, s)
    if (edge < 0.14 || f < -0.04 || (x < 30.03 && abs(s - 42) < 9.76)) continue
    const h = r(0.13, 0.56) * lerp(0.6, 1.31, ease(0.1, 1.62, f))
    const a = r(0, TAU),
      k = sin(a),
      w = cos(a)
    const green = r.pick([0x709939, 0x547d38, 0x91a944, 0x99b349, 0x829c49])
    for (const side of banks) {
      const t = bed.count
      add(x - 0.038 * k, s - 0.038 * w, -0.02, 0x435627)
      add(x + 0.038 * k, s + 0.038 * w, -0.02, 0x475a28)
      add(x + side * w * h * 0.62, s - side * k * h * 0.62, h * r(0.49, 0.89), tint(green, 1.19))
      bed.idx.push(t, t + 1, t + 2)
    }
    if (r() > 0.71) continue
    const tx = x + h * 0.21 * k,
      ts = s + h * 0.21 * w
    const t = bed.count
    add(x - 0.012, s - 0.011, 0, 0x577332)
    add(x + 0.012, s + 0.011, 0, 0x577332)
    add(tx, ts, h, green)
    bed.idx.push(t, t + 1, t + 2)
    const patch = noise(x * 0.44, s * 0.38) + r(-0.23, 0.23)
    const palette =
      d < 0 ? [0xe42c33, 0xff7550, 0xffb81d, 0xffefcd] : [0x5376e1, 0x9667d6, 0xd68bd7, 0xeff9e3]
    const color = palette[patch < -0.32 ? 0 : patch < 0.09 ? 1 : patch < 0.42 ? 2 : 3]
    const size = r(0.066, 0.151) * (0.42 + h * 1.31)
    const j = bed.count
    const pollen = color === 0xe42c33 ? 0x472729 : 0xe09320
    add(tx, ts, h + 0.21 * size, pollen)
    // Scallop the cup with distinct tips and a crease at every petal.
    const n = 5
    for (let l = 0; l < n; l++) {
      const theta = a + (TAU * l) / n
      const paint = tint(color, r(0.79, 1.04))
      for (const [angle, extent, lift] of [
        [-0.63, 0.36, 0.02],
        [-0.47, 0.86, 0.41],
        [0, 1, 0.53],
        [0.47, 0.86, 0.41],
      ]) {
        const dx = sin(theta + angle) * size * extent,
          dz = cos(theta + angle) * size * extent
        add(
          tx + dx,
          ts + dz,
          h + 0.55 * (dx * k + dz * w) + lift * size,
          extent === 0.36 ? tint(color, 0.74) : paint,
        )
      }
    }
    for (let l = 0; l < n * 4; l++) bed.idx.push(j, j + 1 + l, j + 1 + ((l + 1) % (n * 4)))
  }
  const material = g.shader(
    `
    uniform float time;
    varying vec3 world;
    varying vec3 pigment;
    void main(){
      float wave=sin(time*2.78-position.x*.74+position.z*.37);
      float gust=.55+.47*sin(time*1.72-position.x*.42-position.z*.37);
      world=position;
      world.x+=uv.x*uv.x*(.1+.42*gust+.13*wave);
      world.z+=uv.x*uv.x*.15*wave;
      world.y-=uv.x*uv.x*.077*gust;
      pigment=color;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    `
    varying vec3 world;
    varying vec3 pigment;
    void main(){
      float light=sunShadow(world,vec3(0.,1.,0.));
      vec3 lit=pigment*pigment*(.41*skylight+sunlight*(.21+.48*light));
      gl_FragColor=vec4(air(lit,world,normalize(cameraPosition-world)),1.);
    }`,
    {},
    { side: T.DoubleSide, vertexColors: true },
  )
  const mesh = new T.Mesh(bed.bake(), material)
  mesh.name = 'Alpine flowers'
  mesh.layers.set(6)
  g.scene.add(mesh)
}

// The upper floors have arched, brass-trimmed windows.
function arch(b: Batch, p: V, yaw: number, r: number, dy: number) {
  const at = point(p, yaw),
    w = 0.417,
    h = 1.02
  const front = (u: number, k: number, d = 0) => at(u, dy + k, r + d)
  b.box(front(0, h * 0.5, -0.059), 2 * w, h, 0.3, 0x805123, 'window', yaw)
  for (const sign of banks) {
    b.box(front(sign * w, h * 0.5, 0.04), 0.129, h + 0.064, 0.257, ivory, 'stone', yaw)
  }
  b.box(front(0, h * 0.51, 0.114), 0.048, h, 0.071, brass, 'gold', yaw)
  b.box(front(0, h * 0.64, 0.114), 2 * w, 0.055, 0.071, brass, 'gold', yaw)
  b.box(front(0, 0, 0.055), 2 * w + 0.41, 0.132, 0.498, stucco, 'stone', yaw)
  const arc = (i: number, d: number, z: number) =>
    front(d * w * cos((PI * i) / 14), h + d * w * sin((PI * i) / 14), z)
  for (let i = 0; i < 14; i++) {
    b.geo('window').tri(front(0, h, 0.092), arc(i, 1, 0.092), arc(i + 1, 1, 0.092), 0x744e28)
    b.beam(arc(i, 1, 0.106), arc(i + 1, 1, 0.106), 0.191, 0.163, ivory, 'stone')
  }
  b.box(front(0, h, 0.117), 2 * w + 0.18, 0.128, 0.171, ivory, 'stone', yaw)
}
function balcony(b: Batch, p: V, k: number, rad: number, c: number) {
  b.col(p.x, p.y + k - 0.37, p.z, 0.26, rad - 0.36, ivory, 'stone', 48, rad + 0.026)
  b.col(p.x, p.y + k - 0.11, p.z, 0.168, rad + 0.037, c, 'oak', 48)
  b.ring(radial(p, 0, k - 0.11, 0), rad + 0.09, 0.049, brass, 'gold', 0, 48)
  const poles = Array.from({ length: 33 }, (_, j) => radial(p, (j * PI) / 16, k + 0.021, rad - 0.07))
  rail(b, poles, 0.96, 0.85, false)
  for (let j = 0; j < 16; j++) {
    const a = (TAU * j) / 16
    b.beam(radial(p, a, k - 1.23, rad - 1.37), radial(p, a, k - 0.29, rad - 0.27), 0.165, 0.16, c, 'oak')
  }
}

function windmill(g: Painter, b: Batch, paths: Paths) {
  const yaw = millRoom.yaw,
    at = point(mill, yaw)
  const p = mill
  b.col(p.x, y + 3.52, p.z, 6.7, 3.09, 0xffecd3, 'wall', 40, 2.34)
  for (const [h, rad, k, c] of [
    [8.33, 2.75, 0.21, pine],
    [8.6, 2.72, 0.07, brass],
    [10.02, 2.7, 0.29, oak],
  ]) {
    b.col(p.x, y + h, p.z, k, rad, c, 'stone', 48)
  }
  balcony(b, p, 4.41, 3.96, pine)
  for (let i = 0; i < 8; i++) {
    const a = yaw + (TAU * i) / 8
    arch(b, p, a, 2.801, 5.41)
    if (i) arch(b, p, a, 3.191, 1.72)
  }
  b.lathe(
    p,
    [
      [10.18, 2.98],
      [10.47, 2.87],
      [11.29, 2.32],
      [12.1, 1.18],
      [12.54, 0.35],
      [12.59, 0.001],
    ],
    0xbe4d29,
    'wall',
    40,
  )
  for (let i = 0; i < 20; i++) {
    const a = (i * PI) / 10
    b.tube(
      [
        [10.17, 2.99],
        [10.47, 2.9],
        [11.29, 2.36],
        [12.11, 1.22],
        [12.59, 0.19],
      ].map(([h, r]) => radial(p, a, h, r)),
      0.047,
      copper,
      'gold',
    )
  }
  b.col(p.x, y + 12.49, p.z, 1.23, 0.098, bronze, 'gold', 10, 0.041)
  b.oval(at(0, 12.62), 0.249, 0.254, 0.249, brass, 'gold')
  b.rod(at(-1.19, 13.21), at(1.13, 13.21), 0.034, 0.032, brass, 'gold')
  b.rod(at(1.021, 13.21), at(1.45, 13.21), 0.168, 0.016, brass, 'gold')
  b.box(at(-0.85, 13.21), 0.57, 0.444, 0.049, brass, 'gold', yaw)
  // A brake lever with a brass wheel beside the door.
  const post = at(1.92, 0, 3.82)
  paths.disc(post.x, -post.z, 0.449, 1.24, false, RIDGE)
  b.col(post.x, y, post.z, 0.64, 0.463, ivory, 'stone', 8, 0.257)
  b.col(post.x, y + 0.62, post.z, 0.103, 0.4, pine, 'gold', 8)
  const pivot = post.clone().add(v(0, 1.04, 0))
  const turn = point(pivot, yaw)
  b.rod(turn(0, -0.42, -0.15), turn(0, 0.01, -0.15), 0.129, 0.091, oak, 'oak')
  b.rod(turn(0, 0, -0.22), turn(0, 0, 0.18), 0.069, 0.086, brass, 'gold')
  b.ring(pivot, 0.313, 0.045, brass, 'gold', rot(PI / 2, yaw), 24)
  for (let j = 0; j < 6; j++)
    b.rod(pivot, turn(0.378 * sin((j * PI) / 3), 0.378 * cos((j * PI) / 3)), 0.031, 0.026, oak, 'oak')
  b.oval(turn(0, 0.385), 0.073, 0.073, 0.073, 0xff622e, 'light')
  b.rod(at(0, 9.38, 1.32), at(0, 9.38, 4.51), 0.41, 0.253, oak, 'oak', 16)
  const sails = new T.Group(),
    timber = new Batch()
  sails.position.copy(at(0, 9.38, 4.39))
  sails.rotation.order = 'YXZ'
  sails.rotation.y = yaw
  sails.rotation.z = 0.64
  for (let j = 0; j < 4; j++) {
    const angle = PI * j * 0.5
    const local = (u: number, k: number, z = 0) =>
      v(u * cos(angle) - k * sin(angle), u * sin(angle) + k * cos(angle), z)
    const corner = (u: number, t: number, z = 0) =>
      local(0.06 + u * lerp(0.71, 1.74, t), lerp(1.32, 6.75, t), -0.147 * u + 0.164 * sin(PI * u) + z)
    timber.beam(local(0, 0.12), local(0, 6.91), 0.19, 0.184, oak, 'oak')
    timber.beam(corner(1, 0), corner(1, 1), 0.062, 0.072, oak, 'oak')
    for (let i = 0; i < 12; i++) {
      const a = i / 12,
        d = (i + 1) / 12
      timber.geo('cloth').grid(7, 1, (u, t) => ({
        p: corner(u, lerp(a, d, t)),
        c: tint(i === 10 ? 0xc0402c : i === 2 ? 0x197273 : 0xffefcc, 0.83 + 0.17 * sin(PI * u)),
      }))
      timber.beam(corner(-0.133, d, 0.043), corner(1.08, d, 0.023), 0.061, 0.065, oak, 'oak')
    }
    timber.rod(corner(1, 0.99), local(0, 0.66, -0.19), 0.021, 0.017, bronze, 'gold')
  }
  timber.rod(v(0, 0, -0.32), v(0, 0, 0.203), 0.49, 0.44, pine, 'gold', 24)
  timber.ring(v(0, 0, 0.188), 0.439, 0.043, brass, 'gold', rot(PI / 2), 32)
  timber.oval(v(0, 0, 0.222), 0.26, 0.26, 0.231, brass, 'gold', 0, 16)
  timber.finish(g.materials, sails, 2, 'Sail')
  g.scene.add(sails)
  let speed = 0
  return (dt: number, open: boolean) => {
    speed = damp(speed, open ? 0.51 : 0, 1.12, dt)
    sails.rotation.z += speed * dt
    return sails.rotation.z
  }
}

// The small finder on the terrace and the great refractor in the dome
// use the same tapered barrel, glass, focus knob and concentric collars.
function telescope(b: Batch, p: V, yaw: number, theta: number, k: number) {
  const at = point(p, yaw),
    lensRot = rot(PI / 2 - theta, yaw)
  const head = (z: number, u = 0, h = 0) =>
    at(u * k, (sin(theta) * z + cos(theta) * h) * k, (cos(theta) * z - sin(theta) * h) * k)
  b.rod(head(-0.79), head(1.34), k * 0.141, k * 0.236, copper, 'gold', 22)
  for (const [start, end, rad, c] of [
    [-1.12, -0.71, 0.106, brass],
    [-1.18, -1.03, 0.076, deep],
    [-1.2, -1.18, 0.071, sky],
    [-0.84, -0.63, 0.165, deep],
    [-0.6, -0.56, 0.17, brass],
    [-0.52, -0.21, 0.163, pine],
    [-0.17, 0.07, 0.227, deep],
    [0.14, 0.2, 0.216, brass],
    [0.98, 1.09, 0.265, brass],
    [1.14, 1.57, 0.289, deep],
    [1.47, 1.58, 0.305, brass],
  ])
    b.rod(head(start), head(end), rad * k, rad * k, c, 'gold', 24)
  b.rod(head(1.579), head(1.61), 0.261 * k, 0.257 * k, 0x15425f, 'window', 32)
  b.ring(head(1.604), 0.26 * k, 0.016 * k, copper, 'gold', lensRot, 24)
  b.oval(head(1.628, -0.095, 0.096), 0.044 * k, 0.043 * k, 0.042 * k, 0x7deaff, 'light')
  for (const d of banks) {
    b.rod(head(-0.041, 0.186 * d), head(-0.041, 0.425 * d), k * 0.066, k * 0.066, copper, 'gold')
    const pivot = head(-0.041, 0.418 * d)
    b.ring(pivot, 0.178 * k, 0.028 * k, brass, 'gold', rot(0, yaw, PI / 2))
    for (let j = 0; j < 5; j++) {
      b.rod(
        pivot,
        head(-0.041 + 0.18 * sin((j * TAU) / 5), 0.418 * d, 0.18 * cos((j * TAU) / 5)),
        0.013 * k,
        0.013 * k,
        brass,
        'gold',
        6,
      )
    }
  }
  b.rod(head(-0.41, 0.091, 0.293), head(0.51, 0.091, 0.293), k * 0.051, k * 0.062, brass, 'gold')
  b.rod(head(0.21, 0.091, 0.18), head(0.21, 0.091, 0.31), k * 0.055, k * 0.048, copper, 'gold')
}
function observatory(b: Batch, paths: Paths) {
  const p = tower,
    yaw = starRoom.yaw
  b.col(p.x, y + 3.52, p.z, 2.5, 4.09, 0xf3deb6, 'wall', 56)
  for (const [k, h, r, c] of [
    [5.83, 0.7, 4.17, deep],
    [6.46, 0.19, 4.32, brass],
  ]) {
    b.col(p.x, y + k, p.z, h, r, c, 'stone', 48)
  }
  balcony(b, p, 4.6, 5.26, indigo)
  for (let j = 0; j < 12; j++) {
    const a = yaw + (TAU * j) / 12
    if (j) arch(b, p, a, 4.109, 1.21)
    const c = radial(p, a, 5.43, 4.06)
    b.oval(c, 0.424, 0.424, 0.088, 0xb27d3d, 'window', a, 14)
    b.ring(radial(p, a, 5.43, 4.154), 0.409, 0.047, copper, 'gold', rot(PI / 2, a), 20)
    const edge = radial(p, a + PI / 12, 0.42, 4.16)
    b.col(edge.x, edge.y, edge.z, 3.67, 0.116, ivory, 'stone', 8)
  }
  const top = radial(p, 0, 6.57, 0)
  b.lathe(
    top,
    Array.from({ length: 17 }, (_, i) => [4.04 * sin((i * PI) / 32), 4.09 * cos((i * PI) / 32)]),
    0x162a3a,
    'flat',
    36,
  )
  // Split the dome into moving-shutter gores flanking the telescope slit.
  const roof = (a: number, h: number, dr = 0) => radial(top, a, sin(h) * 4.13 + dr, cos(h) * (4.33 + dr))
  for (let j = 1; j < 31; j++) {
    const a = yaw + (j * TAU) / 32
    b.geo('gold').grid(4, 14, (u, t) => ({
      p: roof(a + (u * TAU) / 32, (t * PI) / 2),
      c: tint(j % 2 ? 0x296776 : 0x2c747e, 0.77 + 0.18 * sin(PI * u) + 0.21 * t),
    }))
    if (j % 2 === 0 || j === 1)
      b.tube(
        Array.from({ length: 15 }, (_, l) => roof(a, (l * PI) / 28, 0.03)),
        j === 1 ? 0.121 : 0.042,
        brass,
        'gold',
        7,
      )
  }
  b.tube(
    Array.from({ length: 15 }, (_, l) => roof(yaw - TAU / 32, (l * PI) / 28, 0.04)),
    0.121,
    brass,
    'gold',
  )
  b.ring(radial(top, 0, 0.17, 0), 4.349, 0.068, copper, 'gold', 0, 48)
  b.col(p.x, y + 10.64, p.z, 0.49, 0.54, brass, 'gold', 24, 0.163)
  b.oval(radial(p, 0, 11.25, 0), 0.223, 0.291, 0.223, brass, 'gold')
  telescope(b, radial(top, yaw, 1.28, 2.36), yaw, 0.56, 2.39)
  // An enamel star chart around the tripod doubles as a compass.
  const o = lens
  paths.disc(o.x, -o.z, 1.026, 2.64, true, RIDGE)
  rose(b, o, 3.18, indigo)
  for (let j = 0; j < 96; j++) {
    const a = (j * TAU) / 96,
      k = j % 8 === 0 ? 0.43 : j % 4 === 0 ? 0.21 : 0.084
    b.beam(radial(o, a, 0.022, 3.29), radial(o, a, 0.022, 3.29 + k), 0.044, 0.028, brass, 'gold')
  }
  for (let j = 0; j < 3; j++) {
    const a = -0.72 + (j * TAU) / 3
    const foot = radial(o, a, 0.065, 0.927)
    b.beam(foot, radial(o, a, 1.523, 0.176), 0.137, 0.156, oak, 'oak')
    b.rod(foot, radial(o, a, 0.274, 0.82), 0.103, 0.119, brass, 'gold')
    b.rod(radial(o, a, 0.72, 0.561), radial(o, a, 0.54, 0), 0.037, 0.041, brass, 'gold')
  }
  b.col(o.x, y + 0.553, o.z, 1.038, 0.061, brass, 'gold')
  b.col(o.x, y + 1.41, o.z, 0.162, 0.326, deep, 'gold', 24)
  b.col(o.x, y + 1.57, o.z, 0.127, 0.256, brass, 'gold', 24)
  const center = radial(o, 0, 1.956, 0)
  for (const sign of banks) {
    const q = point(center, -0.814)(sign * 0.304, 0)
    b.rod(q.clone().add(v(0, -0.456, 0)), q, 0.073, 0.068, deep, 'gold', 10)
  }
  telescope(b, center, -0.814, 0.461, 1.18)
}

export function summits(g: Painter, paths: Paths) {
  const b = new Batch(),
    r = random(456602)
  for (const side of banks) {
    flowers(g, r, side, terrace(b, r, paths, side))
    b.trim(['leaf'], (x, k, z) => -z > span && abs(abs(x) - returnX) < half - 0.16 && k < y + 1.98)
    if (side < 0) {
      const hub = point(mill, 1.12)(0, 9.38, 4.39)
      b.trim(['leaf', 'bark'], (x, h, z) => {
        const dx = x - hub.x,
          dz = z - hub.z
        return abs(dx * sin(1.12) + dz * cos(1.12)) < 1.84 && dx * dx + dz * dz + (h - hub.y) ** 2 < 8.1 ** 2
      })
    }
    b.finish(g.materials, g.scene, 1, 'Clifftop')
  }
  const turn = windmill(g, b, paths)
  b.finish(g.materials, g.scene, 1, 'Windmill')
  observatory(b, paths)
  b.finish(g.materials, g.scene, 1, 'Star deck')
  return turn
}
