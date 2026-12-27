import * as T from 'three'
import { Batch, Geo } from './geo.ts'
import {
  v,
  type V,
  random,
  type RNG,
  noise,
  ease,
  lerp,
  PI,
  TAU,
  sin,
  cos,
  tint,
  abs,
  max,
  min,
} from './math.ts'
import type { Painter } from './render.ts'
import { reef, octagon } from './trails.ts'

const { hall, grotto, dome, half, depth } = reef
function sandyRun(x: number, s: number) {
  const channel = (a: number, b: number, w: number, d: number) =>
    ease(w + 2, w, abs(a)) * ease(d + 2, d, abs(b))
  return max(channel(x - 11.8, s - 20.45, 6.4, 4.7), channel(x, s - 61.37, 5, 3.6))
}
// Negative inside the dry gallery, positive in the water.
function clearance(x: number, s: number) {
  return -max(
    half - abs(s - hall),
    min(half - abs(x), s - grotto, dome - s),
    octagon(x, s - grotto),
    octagon(x, s - dome),
    octagon(x, s - hall),
  )
}
function sand(x: number, s: number) {
  const d = clearance(x, s),
    weight = ease(0.13, 5.2, d) * (1 - sandyRun(x, s))
  return (
    depth -
    2.14 +
    0.44 * noise(x * 0.29, s * 0.24) +
    0.26 * sin(0.74 * x + 0.57 * s) +
    0.062 * sin(s * 7.3 + x * 4.46 + 1.7 * sin(x * 0.89)) +
    weight * (1.9 + 1.46 * noise(x * 0.113, s * 0.13))
  )
}

function rock(b: Batch, r: RNG, p: V, size: number) {
  const a = r(0, TAU),
    w = r(0.63, 1.08),
    height = r(0.64, 1.32)
  const color = r.pick([0x4c595b, 0x596363, 0x426567, 0x464657, 0x536968])
  b.geo('cliff').grid(
    9,
    6,
    (u, t) => {
      const f = u * TAU,
        z = sin(f),
        x = cos(f)
      const k = size * (0.92 + 0.21 * noise(x * 1.57 + a, z * 1.51 + a + t * 4)) * Math.pow(sin(PI * t), 0.44)
      const q = v(p.x + x * k, p.y + size * height * (t * 1.74 - 0.92 + x * 0.19), p.z + w * z * k)
      return { p: q, c: tint(color, 0.61 + 1.24 * t), uv: [u * size * 0.84, t * size * 0.42] }
    },
    color,
    true,
  )
  return p.clone().add(v(0, size * height * 0.72, 0))
}
function antlers(b: Batch, r: RNG, p: V, size: number, col: number) {
  const branch = (q: V, a: number, k: number, n: number, spread: number) => {
    const d = k * size
    const z = q.clone().add(v(sin(a) * d * spread, d * r(0.61, 1.12), cos(a) * d * spread))
    const rad = size * (0.012 + 0.109 * k)
    b.rod(q, z, rad, rad * 0.7, tint(col, 1 - 0.074 * n), 'flat', 5, false, tint(col, 1.17 - 0.08 * n))
    if (n) {
      for (const side of [-1, 1]) branch(z, a + side * r(0.91, 2.24), k * r(0.54, 0.84), n - 1, r(0.35, 0.86))
    } else {
      b.rod(z, z.clone().add(v(0.004, rad * 1.17, 0)), rad * 0.73, 0.003, tint(col, 1.32), 'flat', 5, false)
    }
  }
  for (let k = 0; k < 5; k++) branch(p, k * 2.4 + r(-0.4, 0.4), r(0.29, 0.49), 2, r(0.24, 1.01))
}
function sponges(b: Batch, r: RNG, p: V, size: number, col: number) {
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4,
      k = size * r(0.33, 0.96),
      rad = k * r(0.105, 0.19),
      x = p.x + size * 0.18 * sin(a),
      z = p.z + size * 0.18 * cos(a)
    const to = (t: number) => v(x + sin(a) * k * t * 0.28, p.y + k * t, z + cos(a) * k * t * 0.28)
    b.rod(to(0), to(1), rad * 0.59, rad, col, 'flat', 9, false, tint(col, 1.24))
    b.rod(to(1), to(0.68), rad * 0.77, rad * 0.4, col, 'flat', 9, true, tint(col, 0.25))
    b.ring(to(1), rad * 0.901, rad * 0.14, tint(col, 1.42), 'flat', 0, 10)
  }
}
function fan(b: Batch, r: RNG, p: V, size: number, col: number) {
  const yaw = r(0, PI)
  for (let j = 0; j < 4; j++) {
    const dir = yaw + j * 2.2,
      rad = size * (0.42 - 0.052 * j)
    const center = p.clone().add(v(0.34 * size * sin(dir), j * 0.153 * size, 0.34 * size * cos(dir)))
    b.rod(p, center.clone().add(v(0, 0.12 * size, 0)), rad * 0.29, rad * 0.15, col, 'flat', 6)
    b.geo('flat').grid(
      26,
      4,
      (u, t) => {
        const a = u * TAU,
          d = t * rad * (1 + 0.108 * sin(7 * a + dir) + 0.14 * sin(5 * a))
        return {
          p: center
            .clone()
            .add(v(sin(a) * d, size * (0.07 + 0.182 * t * t + 0.034 * t * sin(a * 6)), cos(a) * d)),
          c: tint(col, 0.6 + t * 0.47 + (t === 1 ? 0.44 : 0)),
        }
      },
      col,
      true,
    )
  }
}
function blade(g: Geo, r: RNG, p: V, size: number) {
  const a = r(0, TAU),
    h = size * r(0.5, 1.29),
    tintLeaf = r.pick([0x2d9268, 0x187062, 0x90bd57, 0x4fab72, 0x60a760])
  const w = h * r(0.042, 0.089)
  g.grid(1, 7, (u, t) => {
    const d = t * h * (0.14 + 0.056 * sin(5 * t + a)),
      side = (u - 0.5) * w * (0.2 + 0.84 * sin(PI * t))
    return {
      p: v(p.x + d * sin(a) + side * cos(a), p.y + t * h, p.z + d * cos(a) - side * sin(a)),
      c: tint(tintLeaf, 0.34 + 0.82 * t),
      uv: [u, t],
    }
  })
}
function star(b: Batch, p: V, size: number, a: number) {
  const at = (theta: number, d: number, k: number) =>
    v(p.x + sin(theta) * size * d, p.y + size * k, p.z + cos(theta) * size * d)
  for (let j = 0; j < 5; j++) {
    const t = a + (j * TAU) / 5
    for (const d of [-1, 1])
      b.geo('flat').tri(
        at(t, 0, 0.29),
        at(t, 1, 0.08),
        at(t + (d * PI) / 5, 0.36, 0.06),
        0xff9647,
        0xf46544,
        0xfc7743,
      )
    const q = at(t, 0.45, 0.213)
    b.oval(q, 0.019, 0.019, 0.019, 0xffdd94, 'flat', 0, 5)
  }
}

export function seabed(g: Painter, parent: T.Object3D) {
  const rand = random(718245),
    b = new Batch(),
    grass = new Geo()
  b.geo('stone').grid(124, 206, (u, t) => {
    const x = lerp(-28, 28, u),
      s = lerp(-15, 74, t),
      d = clearance(x, s)
    const k =
      (0.74 +
        noise(x * 0.53, s * 0.64) * 0.065 +
        0.1 * noise(x * 0.18, s * 0.26) +
        0.109 * sin(s * 4.1 + x * 2.6 + sin(x * 0.92))) *
      lerp(0.52, 1, ease(-0.6, 1.5, d))
    return { p: v(x, sand(x, s), -s), c: tint(0xf5e2b9, k) }
  })
  // Model the submerged foundations below the short cliff meshes. A cave
  // widens around the crossing to leave the entire glass span visible.
  for (const side of [-1, 1])
    b.geo('cliff').grid(108, 19, (u, f) => {
      const s = lerp(-18, 80, u),
        y = lerp(-14, 0.42, f)
      const x =
        side *
        (18.9 +
          1.95 * noise(s * 0.15, y * 0.25) +
          0.77 * noise(s * 0.71, y * 0.77) +
          17.9 * ease(12, 3, abs(s - hall)))
      return { p: v(x, y, -s), c: tint(0x577578, 0.68 + 0.76 * f), uv: [s / 9, y / 7] }
    })
  // The dry stairs continue behind the cavern walls at either end.
  b.trim(['cliff'], (x, _, z) => abs(x) > 26 && -z > 15 && -z < hall - 2)
  // Split scenery by neighbourhood so turning toward one window can
  // cull the reefs behind it. Reuse the same seed and material batches.
  const plots = Array.from({ length: 12 }, () => new Batch())
  const plot = (x: number, s: number) =>
    plots[(x < -6 ? 0 : x < 6 ? 1 : 2) + 3 * (s < 13 ? 0 : s < 30 ? 1 : s < 46 ? 2 : 3)]
  const colors = [0xff644d, 0xef5275, 0xff9a3c, 0xffc562, 0xd565cc, 0xff7779, 0xae6ccd]
  for (let j = 0; j < 2080; j++) {
    const x = rand(-21, 21),
      s = rand(-9, 65),
      d = clearance(x, s)
    const size = rand(0.37, 1.61) * lerp(0.84, 2.23, ease(3, 10, d))
    if (d < size * 1.24 + 0.24 || (d < 4 && rand() < 0.64)) continue
    if (sandyRun(x, s) > 0.2) continue
    const p = v(x, sand(x, s) - size * 0.1, -s)
    const b = plot(x, s)
    const top = rock(b, rand, p, size)
    if (d > 11 || rand() < 0.36) continue
    const k = rand(0.44, 1.47),
      col = rand.pick(colors)
    if (j % 5 === 0) antlers(b, rand, top, k, col)
    else if (j % 5 === 1) sponges(b, rand, top, k, col)
    else if (j % 5 === 2) fan(b, rand, top, k, col)
    else for (let w = 0; w < 11; w++) blade(grass, rand, top, k * 1.8)
  }
  for (let i = 0; i < 760; i++) {
    const x = rand(-17, 17),
      s = rand(-6, 62),
      d = clearance(x, s)
    if (d < 0.64 || d > 8) continue
    const p = v(x, sand(x, s), -s)
    const b = plot(x, s)
    if (i % 7 === 0) star(b, p, rand(0.16, 0.44), rand(0, TAU))
    else if (i % 4 === 0) for (let k = 0; k < 7; k++) blade(grass, rand, p, rand(0.43, min(2.1, d)))
    else
      b.oval(
        p,
        rand(0.07, 0.35),
        rand(0.05, 0.19),
        rand(0.07, 0.35),
        rand.pick([0x817871, 0xbab595, 0xb6aa87]),
        'stone',
        0,
        6,
      )
  }
  // Deliberately composed foreground reefs for the three viewing windows.
  for (const [x, s, a] of [
    [-5.17, 39.84, 0],
    [6.43, grotto, 0],
    [-6.92, dome, 0],
    [16.91, hall - 4.71, PI / 2],
    [-12.4, hall + 5.45, PI / 2],
  ]) {
    for (let i = -3; i <= 3; i++) {
      const u = x + sin(a) * i * 0.84,
        w = s + cos(a) * i * 0.84
      const p = v(u, -9.72 + rand(-0.31, 0.3), -w)
      const b = plot(u, w)
      const top = rock(b, rand, p, rand(0.81, 1.28))
      if (i % 2) antlers(b, rand, top, rand(1.1, 1.69), i > 0 ? 0xff734d : 0xffbd55)
      else fan(b, rand, top, 1.67, rand.pick(colors))
      sponges(b, rand, p.clone().add(v(0.45, 0.16, 0.16)), rand(0.7, 1.38), rand.pick(colors))
    }
  }
  b.finish(g.materials, parent, 0, 'Reef')
  for (const plot of plots) plot.finish(g.materials, parent, 0, 'Reef bed')
  const mat = g.shader(
    `
    varying vec3 world;
    varying vec3 pigment;
    uniform float time;
    void main(){
      world=position;
      float t=time*1.56+position.x*.52+position.z*.83;
      world.xz+=uv.y*uv.y*vec2(.21*sin(t+uv.y*1.98)+.15,.095*cos(t));
      pigment=color;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    `
    varying vec3 world;
    varying vec3 pigment;
    void main(){
      vec3 c=pigment*pigment*(vec3(.3,.84,.81)+causticNet(world))*(1.-dusk*.47);
      gl_FragColor=vec4(deepWater(c,world,normalize(cameraPosition-world)),1.);
    }`,
    {},
    { side: T.DoubleSide, vertexColors: true },
  )
  const kelp = new T.Mesh(grass.bake(), mat)
  kelp.name = 'Eelgrass'
  parent.add(kelp)
  bubbles(g, parent, rand)
  surface(g, parent)
}

function bubbles(g: Painter, parent: T.Object3D, r: RNG) {
  const pos: number[] = [],
    data: number[] = []
  for (let i = 0; i < 500; i++) {
    const x = r(-18, 18),
      s = r(-5, 62),
      water = clearance(x, s)
    if (water < 1.04 || water > 13) continue
    const vent = i % 11 === 0
    for (let j = 0; j < (vent ? 17 : 4); j++) {
      const span = vent ? 0.13 : 0.68
      pos.push(x + r(-span, span), sand(x, s), -s + r(-span, span))
      data.push(
        r(),
        r(0.058, 0.115) * (vent ? 1 : 0.13),
        vent ? r(0.025, 0.095) : r(0.005, 0.021),
        vent ? 1 : 0,
      )
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('info', new T.Float32BufferAttribute(data, 4))
  const m = g.shader(
    `
    attribute vec4 info;
    uniform float time;
    varying vec2 data;
    void main(){
      float t=fract(info.x+time*info.y);
      float wave=time*1.2+position.x;
      vec3 q=position+vec3(.29*sin(11.*t+wave),t*(-.45-position.y),.21*cos(17.*t+wave));
      vec4 eye=viewMatrix*vec4(q,1.);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(1150.*info.z/max(1.,-eye.z),1.4,38.);
      data=vec2(info.w,sin(t*3.14159)*(1.-smoothstep(9.,21.,-eye.z)));
    }`,
    `
    varying vec2 data;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float d=length(p);
      if(d>1.)discard;
      float k=(.12+.67*smoothstep(.64,.94,d))*(1.-smoothstep(.86,1.,d));
      k+=.91*(1.-smoothstep(.11,.31,length(p+vec2(.32,.42))));
      gl_FragColor=vec4(.62,1.23,1.3,data.y*mix(.34*(1.-d),k,data.x));
    }`,
    {},
    { depthWrite: false, transparent: true, blending: T.AdditiveBlending },
  )
  const pts = new T.Points(geo, m)
  pts.frustumCulled = false
  pts.name = 'Bubble vents'
  pts.renderOrder = 1
  parent.add(pts)
}

function surface(g: Painter, parent: T.Object3D) {
  const water = new T.Mesh(
    new T.PlaneGeometry(49, 124).rotateX(-PI / 2),
    g.shader(
      `
    varying vec3 world;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
      `
    varying vec3 world;
    void main(){
      vec3 dir=normalize(world-cameraPosition);
      vec2 uv=world.xz;
      float ripples=fbm(uv*vec2(1.2,3.8)+vec2(.52*time,.28*time));
      float beams=causticNet(world+vec3(.2,ripples,.1));
      float horizon=smoothstep(.57,.87,dir.y+.29*(ripples-.5));
      float spec=pow(max(.001,dot(dir,normalize(vec3(.3,1.,.29)))),12.);
      vec3 c=mix(vec3(.002,.16,.26),vec3(.09,.79,.77),horizon);
      c+=vec3(.5,.93,.89)*spec*(.69+beams);
      c*=.36+1.32*ripples+1.79*beams;
      gl_FragColor=vec4(deepWater(c*(1.-dusk*.78),world,-dir),1.);
    }`,
      {},
      { side: T.DoubleSide },
    ),
  )
  water.position.set(0, -0.38, -28)
  water.name = 'Surface from below'
  parent.add(water)
}
