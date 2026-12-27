import * as T from 'three'
import type { Painter } from './render.ts'
import { level, shore, banks } from './layout.ts'
import { random, TAU, v, sin, cos } from './math.ts'
import { ridge, gardenMargin, inSummitRoom } from './trails.ts'
import { Geo } from './geo.ts'

// Each swallow has two articulated wing segments, a tapered body and a
// forked tail. All of them share one draw call, including the reflected view.
function swallows(g: Painter) {
  const randomBird = random(27199)
  const positions: number[] = [],
    start: number[] = [],
    orbit: number[] = [],
    colors: number[] = []
  type P = [number, number, number]
  // Ellipses are kept above or below each of the bridge decks.
  const courses = [
    [0, 13, 21, 7.6, 20, 4],
    [0, 28.3, 51, 9.8, 26, 3],
    [1.2, 15.6, -29, 8.7, 19, 3],
    [0, 31, 96, 8.2, 23, 4],
    [0, 56.7, 32.2, 10.8, 5.8, 9],
    [-26, 65.3, 44, 6, 14.4, 4],
    [30, 66.6, 50, 5, 14, 5],
  ]
  for (const [x, y, s, w, d, count] of courses)
    for (let i = 0; i < count; i++) {
      const origin = [x + randomBird(-1, 1), y + randomBird(-1.8, 1.8), -s, randomBird(0, TAU)]
      const course = [
        w * randomBird(0.68, 1.06),
        d * randomBird(0.62, 1),
        randomBird(0.27, 0.43) * (i % 3 === 0 ? -1 : 1),
        randomBird(0.68, 1.08) * (y > 55 ? 1.57 : 1),
      ]
      const tri = (a: P, b: P, c: P, k = 0.05) => {
        for (const p of [a, b, c]) {
          positions.push(...p)
          colors.push(k, k * 1.23, k * 1.37)
          start.push(...origin)
          orbit.push(...course)
        }
      }
      const nose: P = [0, 0.006, 0.182],
        tail: P = [0, 0.007, -0.155]
      for (const side of [-1, 1]) {
        const front: P = [0.035 * side, 0, 0.082],
          back: P = [0.028 * side, 0, -0.062]
        const hand: P = [0.188 * side, 0.028, 0.099],
          elbow: P = [0.156 * side, 0.024, -0.038]
        const tip: P = [0.427 * side, 0.008, -0.103]
        tri(front, hand, elbow, 0.034)
        tri(elbow, front, back, 0.028)
        tri(hand, tip, elbow, 0.019)
        tri(tail, back, [0.098 * side, 0.015, -0.273], 0.022)
        for (const up of [-1, 1]) {
          const chest: P = [0, 0.043 * up, 0.027]
          const k = up === 1 ? 0.038 : 0.57
          tri(chest, back, front, k)
          tri(chest, front, nose, k * 0.6)
          tri(chest, tail, back, k * 0.9)
        }
      }
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('tint', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('origin', new T.Float32BufferAttribute(start, 4))
  geo.setAttribute('orbit', new T.Float32BufferAttribute(orbit, 4))
  const material = g.shader(
    `
    attribute vec4 origin;
    attribute vec4 orbit;
    attribute vec3 tint;
    uniform float time;
    varying vec3 world;
    varying vec3 pigment;
    void main(){
      float t=origin.w+time*orbit.z;
      float a=sin(t), b=cos(t);
      float swoop=sin(2.*t+origin.w);
      vec3 p=origin.xyz+vec3(a*orbit.x,2.18*swoop,b*orbit.y);
      vec3 forward=normalize(vec3(b*orbit.x,4.36*cos(2.*t+origin.w),-a*orbit.y))*sign(orbit.z);
      vec3 lr=normalize(cross(vec3(.0,1.,.0),forward));
      vec3 up=cross(forward,lr);
      float bank=.38*sin(t+1.9)-sign(orbit.z)*.37;
      vec3 side=lr*cos(bank)+up*sin(bank);
      up=cross(forward,side);
      float span=abs(position.x);
      float beat=time*(22.+origin.w*.83)+origin.w;
      float effort=smoothstep(-.45,.53,cos(t*4.+.4*origin.w));
      float hinge=effort*.89*sin(beat)+.084;
      float flick=effort*.81*sin(beat-1.22)-.154;
      float arm=clamp(span-.048,0.,.119),wrist=max(0.,span-.167);
      float h=position.y+arm*sin(hinge)+wrist*sin(flick);
      float u=position.x+sign(position.x)*(arm*(cos(hinge)-1.)+wrist*(cos(flick)-1.));
      world=p+orbit.w*(u*side+h*up+position.z*forward);
      pigment=tint;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    `
    varying vec3 world;
    varying vec3 pigment;
    void main(){
      gl_FragColor=vec4(air(pigment*skylight,world,normalize(cameraPosition-world)),1.);
    }`,
    {},
    { side: T.DoubleSide },
  )
  const mesh = new T.Mesh(geo, material)
  mesh.frustumCulled = false
  mesh.name = 'Swallows'
  g.scene.add(mesh)
}

// A few sunlit seeds drift between the planters and across the water.
// The same particles catch the lantern glow at twilight.
function seeds(g: Painter) {
  const r = random(31449),
    pos: number[] = [],
    seed: number[] = []
  for (const side of banks)
    for (let i = 0; i < 485; i++) {
      const s = r(-33, 81),
        bank = shore(side, s),
        h = level(side, s)
      const u = r()
      pos.push(
        side * (u < 0.84 ? bank + r(-6, 3) : r(0, bank)),
        u < 0.84 ? h + r(-0.73, 6.95) : r(0.6, h + 4),
        -s,
      )
      seed.push(r(0, TAU), r(0.62, 1.54), r(0.46, 1.12))
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('seed', new T.Float32BufferAttribute(seed, 3))
  const material = g.shader(
    `
    attribute vec3 seed;
    uniform float time;
    varying float weight;
    varying vec3 world;
    void main(){
      float t=time*.47*seed.y+seed.x;
      world=position+vec3(.87*sin(t)+.21*cos(3.4*t),.67*cos(.87*t+position.x),2.61*sin(.44*t));
      vec4 eye=viewMatrix*vec4(world,1.);
      gl_Position=projectionMatrix*eye;
      float d=length(eye.xyz);
      gl_PointSize=clamp(43.*seed.z/max(2.,d),1.6,10.);
      weight=smoothstep(.85,3.,d)*(1.-smoothstep(9.,21.,d))*(.46+.54*sin(2.83*t+seed.z))*seed.z;
    }`,
    `
    varying float weight;
    varying vec3 world;
    void main(){
      float d=length(gl_PointCoord-.5);
      if(d>.5||weight<=.0)discard;
      vec3 p=(sunMatrix*vec4(world,1.)).xyz*.5+.5;
      float sun=texture(sunMap,p);
      float glow=(.08+sun*.63+dusk*.82);
      float alpha=(1.-smoothstep(.03,.41,d))*weight*glow;
      gl_FragColor=vec4(vec3(1.57,1.23,.48),alpha);
    }`,
    {},
    { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
  )
  const motes = new T.Points(geometry, material)
  motes.layers.set(4)
  motes.renderOrder = 7
  motes.name = 'Pollen'
  g.scene.add(motes)
}
export function wildlife(g: Painter) {
  swallows(g)
  seeds(g)
  butterflies(g)
}

// Forewings and hindwings fold about the body. Offsetting their phases
// gives each wing stroke a little twist as the butterflies alight.
function butterflies(g: Painter) {
  const r = random(419)
  for (const side of banks) {
    const mesh = new Geo(),
      mid = side < 0 ? 0x318ed6 : 0xfc8a35,
      tip = side < 0 ? 0x7ff4fb : 0xffe599
    const ink = 0x1a202b,
      starts: number[] = []
    for (let j = 0; j < 46; j++) {
      const x = side * r(31, 49.4),
        s = r(29, 55)
      if (gardenMargin(Math.abs(x), s) < 1.75 || inSummitRoom(x, s, 2.54) || Math.abs(s - ridge.span) < 1.81)
        continue
      const seed = r(0, TAU),
        anchor = v(x, ridge.y + r(0.67, 1.19), -s)
      const k = r(0.107, 0.18),
        first = mesh.count
      for (const d of banks) {
        const p = (u: number, h: number, w: number) => v(d * u * k, h * k, w * k)
        mesh.tri(p(0, 0.06, 0.41), p(0.094, 0, -0.15), p(0.024, 0, -0.61), ink)
        mesh.tri(p(0.046, 0.036, 0.21), p(0.22, 0.14, 0.56), p(0.03, 0.034, 0.21), ink)
        for (const front of [true, false]) {
          const at = (a: number, q: number) => {
            const along = (front ? 0.55 : -0.38) + 0.44 * sin(a)
            return p(
              0.042 + q * (0.58 + (front ? 0.42 : 0.27) * cos(a) + 0.068 * sin(3 * a)),
              0,
              q * along - 0.14,
            )
          }
          const n = 13
          for (let i = 0; i < n; i++) {
            const a = (TAU * i) / n,
              z = (TAU * (i + 1)) / n
            const root = at(a, 0),
              lo = at(a, 0.79),
              hi = at(z, 0.79)
            mesh.tri(root, lo, hi, ink, i % 4 ? mid : tip, mid)
            mesh.quad(lo, at(a, 1), at(z, 1), hi, ink)
          }
        }
      }
      for (let j = first; j < mesh.count; j++) starts.push(anchor.x, anchor.y, anchor.z, seed)
    }
    const geo = mesh.bake()
    geo.setAttribute('anchor', new T.Float32BufferAttribute(starts, 4))
    geo.boundingSphere = new T.Sphere(v(40 * side, ridge.y + 1.14, -42), 19.8)
    const mat = g.shader(
      `
      attribute vec4 anchor;
      varying vec3 world;
      varying vec3 tint;
      uniform float time;
      void main(){
        float t=anchor.w+time*(.85+.26*cos(anchor.w));
        float rest=smoothstep(-.2,.88,sin(.65*t+anchor.w));
        float wing=.63+(.95-.63*rest)*cos(26.*t+position.z*3.);
        vec3 along=normalize(vec3(cos(t),.13*cos(4.2*t),cos(2.*t)));
        vec3 side=normalize(cross(vec3(0.,1.,0.),along));
        vec3 up=cross(along,side);
        vec3 pos=position.x*side*cos(wing)+position.z*along;
        pos+=(position.y+abs(position.x)*sin(wing))*up;
        world=anchor.xyz+pos+vec3(1.53*sin(t),.77-.86*rest+.153*sin(3.35*t),.82*sin(2.*t));
        tint=color*color;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
      `
      varying vec3 world;
      varying vec3 tint;
      void main(){
        vec3 c=tint*(.86*skylight+.51*sunlight+vec3(.19,.19,.26));
        gl_FragColor=vec4(air(c,world,normalize(cameraPosition-world)),1.);
      }`,
      {},
      { side: T.DoubleSide, vertexColors: true },
    )
    const flock = new T.Mesh(geo, mat)
    flock.layers.set(6)
    flock.name = 'Butterflies'
    g.scene.add(flock)
  }
}
