import * as T from 'three'
import type { Painter } from './render.ts'
import { Batch } from './geo.ts'
import { type V, type RNG, PI, TAU, v, sin, cos, rot, tint } from './math.ts'
import type { Layer } from './circuit.ts'
import { Paths } from './layout.ts'
import { bronze, ivory, iron } from './stonework.ts'
import { shrub } from './botany.ts'
import { signHeight, tileUV } from './atlas.ts'

export function label(
  b: Batch,
  p: V,
  yaw: number,
  tile: number,
  width: number,
  h = width * 0.25,
  frame = true,
) {
  const right = v(cos(yaw), 0, -sin(yaw)),
    front = v(sin(yaw), 0, cos(yaw))
  const left = p
    .clone()
    .addScaledVector(right, -width * 0.5)
    .add(v(0, -h * 0.5, 0))
  const edge = left.clone().addScaledVector(right, width),
    top = v(0, h, 0)
  const [u, w, U, W] = tileUV(tile, 2, signHeight / 192, 0.0013)
  if (frame)
    b.box(p.clone().addScaledVector(front, -0.049), width + 0.087, h + 0.087, 0.091, 0x955d30, 'oak', yaw)
  b.geo('print').quad(
    left,
    edge,
    edge.clone().add(top),
    left.clone().add(top),
    0xffffff,
    U,
    W,
    0xffffff,
    u,
    w,
  )
}
export function framedPrint(b: Batch, p: V, yaw: number, i: number, height: number) {
  const width = height * 0.665
  const across = v(cos(yaw), 0, -sin(yaw)),
    front = v(sin(yaw), 0, cos(yaw))
  const a = p
    .clone()
    .addScaledVector(across, -width * 0.5)
    .add(v(0, -height * 0.5, 0))
  const d = a.clone().addScaledVector(across, width),
    up = v(0, height, 0)
  b.box(p.clone().addScaledVector(front, -0.059), width + 0.12, height + 0.12, 0.101, 0x733e24, 'oak', yaw)
  b.box(p.clone().addScaledVector(front, -0.018), width + 0.041, height + 0.041, 0.028, bronze, 'gold', yaw)
  b.geo('print').quad(
    a,
    d,
    d.clone().add(up),
    a.clone().add(up),
    0xe8d6b2,
    (i * 340 + 336) / 2048,
    508 / signHeight,
    0xe8d6b2,
    (i * 340 + 4) / 2048,
    4 / signHeight,
  )
}
export function umbrella(b: Batch, p: V, radius: number, accent: number) {
  const { x, y, z } = p,
    h = 2.35,
    n = 10
  b.col(x, y, z, h + 0.52, 0.034, 0x925029, 'oak', 9)
  b.col(x, y + h + 0.55, z, 0.15, 0.06, bronze, 'gold', 9, 0.019)
  const at = (a: number, d: number, dy: number) =>
    v(x + radius * d * sin(a), y + h + dy, z + radius * d * cos(a))
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      theta = ((i + 1) / n) * TAU
    const c = i % 2 ? accent : 0xffefd3
    b.geo('cloth').grid(4, 4, (u, f) => {
      const dist = 0.04 + 0.96 * f
      const pos = at(a, dist, 0).lerp(at(theta, dist, 0), u)
      pos.y += 0.58 * (1 - f) ** 1.3 - 0.055 * sin(PI * u) * f
      return { p: pos, c: tint(c, 1 - 0.12 * f + 0.07 * sin(u * PI)) }
    })
    b.geo('cloth').grid(5, 1, (u, j) => {
      const pos = at(a, 1, 0).lerp(at(theta, 1, 0), u)
      pos.y -= 0.055 * sin(PI * u) + j * (0.074 + 0.06 * sin(PI * u))
      return { p: pos, c: tint(c, 0.89) }
    })
    b.rod(at(0, 0, 0.52), at(a, 0.99, 0), 0.016, 0.009, 0x92694c, 'oak', 5, false)
    b.rod(at(0, 0, -0.18), at(a, 0.48, 0.278), 0.012, 0.009, bronze, 'gold', 5, false)
  }
  b.col(x, y + h + 0.41, z, 0.17, radius * 0.21, ivory, 'cloth', n, 0.043)
}
export function cup(b: Batch, p: V, k = 1, c = 0xffedcc, tea = false) {
  b.col(p.x, p.y, p.z, 0.016 * k, 0.111 * k, c, 'flat', 12)
  b.col(p.x, p.y + 0.014 * k, p.z, 0.091 * k, 0.051 * k, c, 'flat', 14, 0.074 * k)
  b.col(p.x, p.y + 0.106 * k, p.z, 0.003 * k, 0.067 * k, tea ? 0x977336 : 0x72331a, 'flat', 22)
  b.ring(p.clone().add(v(0, 0.106 * k, 0)), 0.068 * k, 0.0045 * k, c, 'flat', 0, 24)
  b.ring(p.clone().add(v(0, 0.109 * k, 0)), 0.056 * k, 0.0026 * k, 0xc58750, 'flat', 0, 22)
  b.ring(p.clone().add(v(0.075 * k, 0.066 * k, 0)), 0.03 * k, 0.008 * k, c, 'flat', rot(PI / 2), 14)
  b.col(p.x, p.y + 0.089 * k, p.z, 0.005 * k, 0.0717 * k, bronze, 'gold', 18)
  if (tea) {
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5
      b.oval(
        p.clone().add(v(0.017 * k * sin(a), 0.111 * k, 0.017 * k * cos(a))),
        0.007 * k,
        0.002 * k,
        0.009 * k,
        ivory,
        'flat',
        a,
        7,
      )
    }
    return
  }
  // Rosetta in the foam.
  for (let i = 0; i < 4; i++)
    for (const d of [-1, 1]) {
      const size = (1 - i * 0.145) * k
      b.oval(
        p.clone().add(v(d * 0.012 * size, 0.11 * k, (i - 1.5) * 0.014 * k)),
        0.021 * size,
        0.001 * k,
        0.009 * size,
        ivory,
        'flat',
        -0.37 * d,
        7,
      )
    }
}
export function vase(b: Batch, p: V, size: number, c: number, shape: number) {
  const k = size,
    rad = size * (shape === 0 ? 0.48 : shape === 1 ? 0.32 : 0.42),
    neck = rad * (shape === 1 ? 0.5 : 0.71)
  b.lathe(
    p,
    [
      [0, rad * 0.61],
      [k * 0.06, rad * 0.62],
      [k * 0.22, rad * 0.89],
      [k * 0.47, rad],
      [k * 0.66, rad * 0.96],
      [k * 0.84, neck],
      [k * 0.93, neck * 0.88],
      [k * 0.985, neck * 1.08],
      [k, neck],
      [k * 0.98, neck * 0.84],
      [k * 0.85, neck * 0.74],
    ],
    c,
    'gold',
    12,
  )
  b.col(p.x, p.y + 0.86 * k, p.z, k * 0.003, neck * 0.8, tint(c, 0.27), 'flat', 12)
  b.col(p.x, p.y + 0.48 * k, p.z, k * 0.062, rad * 1.01, 0xe7ba65, 'gold', 12)
  b.col(p.x, p.y + 0.58 * k, p.z, k * 0.024, rad * 0.993, 0xffe4a5, 'flat', 12)
}
export function flowers(b: Batch, r: RNG, p: V, height = 0.31) {
  vase(b, p, height, r.pick([0x196667, 0xa65534, 0xf6d8a9]), 1)
  shrub(b, r, p.clone().add(v(0, height, 0)), height * 1.42, r.pick([13, 14]), 4, 0xffffea)
}
export function chair(b: Batch, p: V, yaw: number, c: number) {
  const at = (u: number, h: number, w: number) =>
    v(p.x + u * cos(yaw) + w * sin(yaw), p.y + h, p.z - u * sin(yaw) + w * cos(yaw))
  b.box(at(0, 0.43, 0), 0.46, 0.071, 0.436, 0x764122, 'oak', yaw)
  b.box(at(0, 0.491, 0), 0.443, 0.062, 0.43, c, 'cloth', yaw)
  for (const d of [-1, 1]) {
    for (const s of [-1, 1]) {
      b.rod(
        at(d * 0.215, 0.018, s * 0.209),
        at(d * 0.177, 0.435, s * 0.173),
        0.021,
        0.027,
        0x6f3a1c,
        'oak',
        5,
      )
      b.rod(at(d * 0.215, 0, s * 0.209), at(d * 0.212, 0.052, s * 0.202), 0.027, 0.024, bronze, 'gold', 5)
    }
    b.rod(at(d * 0.19, 0.45, -0.185), at(d * 0.217, 0.93, -0.268), 0.025, 0.024, 0x7a401d, 'oak', 5)
  }
  b.box(at(0, 0.865, -0.247), 0.49, 0.137, 0.044, 0x9c552b, 'oak', rot(-0.17, yaw))
  b.box(at(0, 0.675, -0.218), 0.43, 0.071, 0.041, 0x9c552b, 'oak', rot(-0.17, yaw))
}
export function table(
  b: Batch,
  r: RNG,
  paths: Paths,
  p: V,
  outdoor: boolean,
  angle: number,
  c: number,
  shade = false,
  layer: Layer = 0,
) {
  const { x, y, z } = p,
    rad = outdoor ? 0.556 : 0.485
  b.col(x, y, z, 0.065, 0.275, iron, 'gold', 12, 0.24)
  b.col(x, y + 0.065, z, 0.575, 0.097, iron, 'gold', 10, 0.055)
  b.col(x, y + 0.638, z, 0.087, 0.11, bronze, 'gold', 10, 0.26)
  b.col(x, y + 0.72, z, 0.093, rad, 0x8c512c, 'oak', 24)
  b.col(x, y + 0.773, z, 0.022, rad + 0.005, bronze, 'gold', 20)
  b.col(x, y + 0.815, z, 0.028, rad * 0.94, ivory, 'stone', 24)
  paths.disc(x, -z, rad + 0.015, 0.85, false, layer)
  if (shade) {
    umbrella(b, p, 1.58, r.pick([0xe1d4ad, 0xefc296, 0xefe0bf]))
    paths.overhead.push({ x, s: -z, r: 1.72, bottom: y + 2.01, top: y + 3.11 })
    paths.disc(x, -z, 0.058, 2.89)
  } else flowers(b, r, p.clone().add(v(0, 0.846, 0)), 0.24)
  const yaw = r(-0.12, 0.12) + angle
  for (const side of [-1, 1]) {
    const t = yaw + (side === 1 ? 0 : PI)
    const cp = v(x + sin(t) * (rad + 0.255), y, z + cos(t) * (rad + 0.255))
    const heading = t + PI + r(-0.12, 0.12)
    chair(b, cp, heading, c)
    paths.disc(cp.x, -cp.z, 0.275, 0.94, false, layer)
    const saucer = v(x + sin(t + 0.22) * 0.316, y + 0.847, z + cos(t + 0.22) * 0.316)
    cup(b, saucer, 1, y > 19 ? 0xadcfb7 : 0xffedcc, y > 19)
    const napkin = v(x + sin(t - 0.48) * 0.35, y + 0.846, z + cos(t - 0.48) * 0.35)
    b.box(napkin, 0.125, 0.006, 0.186, 0xfff0c9, 'cloth', t)
    b.box(napkin.clone().add(v(0.04 * sin(t), 0.004, 0.04 * cos(t))), 0.126, 0.003, 0.009, c, 'cloth', t)
    b.rod(
      napkin.clone().add(v(0.064 * sin(t), 0.009, 0.064 * cos(t))),
      napkin.clone().add(v(-0.039 * sin(t), 0.009, -0.039 * cos(t))),
      0.009,
      0.006,
      bronze,
      'gold',
      6,
    )
    b.oval(
      napkin.clone().add(v(-0.056 * sin(t), 0.012, -0.056 * cos(t))),
      0.016,
      0.005,
      0.024,
      bronze,
      'gold',
      t,
      9,
    )
    // Angle the seat toward the river so that the cup and the view both fit.
    const facing = PI - heading
    paths.spots.push({
      layer,
      x: cp.x,
      s: -cp.z,
      seat: heading,
      look: facing + (outdoor ? -0.43 * Math.sign(x * cos(t)) : 0.21),
      radius: 1.19,
      label: outdoor ? 'Sit under the parasol' : 'Sit at the table',
      kind: 'seat',
      cup: saucer,
    })
  }
}
export function bench(
  b: Batch,
  paths: Paths,
  p: V,
  yaw: number,
  withSeat = true,
  layer: Layer = 0,
  caption = 'Sit and watch the river',
) {
  const at = (u: number, h: number, w: number) =>
    v(p.x + u * cos(yaw) + w * sin(yaw), p.y + h, p.z - u * sin(yaw) + w * cos(yaw))
  const plank = 0xa05c36
  for (let i = -2; i <= 2; i++) b.box(at(0, 0.45, i * 0.102), 2.18, 0.072, 0.093, plank, 'oak', yaw)
  for (let i = 0; i < 3; i++)
    b.box(at(0, 0.684 + i * 0.115, -0.258 - 0.021 * i), 2.18, 0.093, 0.067, plank, 'oak', rot(-0.18, yaw))
  for (const d of [-1, 1]) {
    b.rod(at(0.87 * d, 0.032, -0.2), at(0.87 * d, 0.99, -0.302), 0.034, 0.031, iron, 'gold')
    b.rod(at(0.87 * d, 0, 0.2), at(0.87 * d, 0.639, 0.17), 0.036, 0.031, iron, 'gold')
    b.rod(at(0.87 * d, 0.387, -0.23), at(0.87 * d, 0.387, 0.235), 0.047, 0.047, iron, 'gold')
    b.box(at(0.87 * d, 0.655, 0.014), 0.107, 0.044, 0.504, plank, 'oak', yaw)
  }
  paths.box(p.x, -p.z, 0.59 + 1.56 * Math.abs(cos(yaw)), 0.59 + 1.56 * Math.abs(sin(yaw)), 1, false, layer)
  if (withSeat) {
    const spot = at(0, 0, 0.15)
    paths.spots.push({
      x: spot.x,
      s: -spot.z,
      radius: 1.95,
      layer,
      label: caption,
      seat: yaw,
      kind: 'seat',
    })
  }
}

// Billboard wisps from the actual cup positions, softened at their edges.
export function hotDrinks(g: Painter, paths: Paths) {
  const positions: number[] = [],
    coords: number[] = [],
    indices: number[] = []
  for (const { cup } of paths.spots) {
    if (!cup) continue
    const i = positions.length / 3
    for (let j = 0; j < 4; j++) positions.push(cup.x, cup.y + 0.105, cup.z)
    coords.push(0, 0, 1, 0, 1, 1, 0, 1)
    indices.push(i, i + 1, i + 2, i + 2, i + 3, i)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
  geo.setIndex(indices)
  const material = g.shader(
    `
    varying vec2 st;
    varying float phase;
    varying float fade;
    void main(){
      st=uv;
      phase=position.x+.77*position.z;
      vec4 p=viewMatrix*vec4(position,1.);
      fade=1.-smoothstep(3.,8.,length(p.xyz));
      p.xy+=vec2((uv.x-.5)*.234,uv.y*.284);
      gl_Position=projectionMatrix*p;
    }`,
    `
    varying vec2 st;
    varying float phase;
    varying float fade;
    void main(){
      float t=phase+time*1.33;
      float h=st.y;
      float x=st.x-.5+(.028+.053*h)*sin(8.*h-t)+.062*cos(t*.8+2.*h);
      vec2 uv=vec2(x*7.+phase,h*3.4-t);
      float w=fbm(uv+noise2(uv*1.84+time*.31));
      float shape=1.-smoothstep(.008,.18+.27*h,abs(x+w*.27-.13));
      float a=fade*shape*smoothstep(.0,.13,h)*(1.-smoothstep(.08,.98,h));
      gl_FragColor=vec4(.95,.89,.75,max(0.,w-.3)*a*.39);
    }`,
    {},
    { transparent: true, depthWrite: false },
  )
  const steam = new T.Mesh(geo, material)
  steam.name = 'Hot drinks'
  steam.layers.set(4)
  steam.renderOrder = 5
  g.scene.add(steam)
}
