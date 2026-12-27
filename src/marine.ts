import * as T from 'three'
import { Batch } from './geo.ts'
import { crabBays } from './trails.ts'
import { rockPool } from './crabs.ts'
import type { Point } from './routes.ts'
import type { Painter } from './render.ts'
import { v, type V, lerp, sin, cos, PI, TAU, abs, max, random, tint } from './math.ts'

// The eye at a viewing plaque and the animal are driven by the same clock,
// even if the player opens the map halfway through an observation.
export function rayAt(time: number) {
  const t = 0.304 * time
  return v(11.8 + 3.94 * sin(t), -6.98 + 0.52 * cos(2 * t - 0.48), -20.45 + 1.94 * cos(t))
}
export function turtleAt(time: number) {
  const t = 0.253 * time
  return v(3.65 * sin(t), -6.43 + 0.52 * sin(t + 0.66), -61.37 + 1.53 * cos(t))
}
const shoalSeed = random(4001)(0, TAU)
export function shoalAt(time: number) {
  const a = shoalSeed + 0.51 * time
  return v(-12.4 + 3.8 * sin(a), -5.84, -33.2 + 1.32 * cos(a))
}
function swim(object: T.Object3D, course: (t: number) => V, t: number) {
  object.position.copy(course(t))
  object.lookAt(course(t + 0.04))
  object.rotateZ(0.109 * sin(t * 0.64))
}

// All the fish of one species share a single indexed mesh. The school
// travels around a common ellipse with a little lag between neighbours.
function shoals(g: Painter, parent: T.Object3D) {
  const r = random(4001)
  const species = [
    [0x27668a, 0x99dbef, 0xf5fff9, 0xffc45c],
    [0xe68523, 0xffb742, 0xffd66c, 0xf05935],
    [0x253988, 0x397eef, 0x75e7ec, 0xffe151],
  ]
  const groups = [
    // species, school size, centre, orbit radii, speed, scale
    [0, 48, -12.4, -5.84, 33.2, 4.51, 1.55, 0.51, 0.81],
    [0, 38, -12, -3.1, 27.63, 4.81, 5.4, -0.44, 0.79],
    [1, 14, -7.88, -7.54, 22.65, 3.37, 1.52, 0.39, 1.04],
    [0, 52, 0, -1.43, 30, 11.6, 6.9, 0.24, 0.82],
    [2, 22, 10.82, -6.51, 33.85, 4.6, 1.36, 0.43, 0.92],
    [1, 17, 11.94, -5.3, 20.6, 4.1, 1.62, -0.34, 0.86],
    [0, 30, 6.18, -5.61, 39.5, 2.02, 4.52, -0.43, 0.87],
    [2, 14, -4.36, -7.51, 39.86, 1.06, 2.7, 0.55, 0.69],
    [1, 9, -5.74, -6.75, 39.91, 0.94, 2.1, -0.61, 0.53],
    [1, 24, 8.81, -6.43, 52.11, 1.6, 6.14, 0.32, 1.04],
    [2, 18, -8.58, -6.52, 52.2, 1.66, 5.1, -0.33, 1.18],
    [0, 44, 0, -1.22, 52.4, 9.32, 8.11, 0.29, 0.83],
    [0, 27, 0, -3.93, 63.7, 6.4, 2.32, 0.31, 0.81],
    [2, 21, 8.99, -6.13, 7.42, 1.59, 5.1, 0.39, 0.89],
    [1, 15, -7.71, -7.1, 8.6, 1.19, 4.97, -0.41, 0.7],
    [0, 32, -0.4, -1.6, 12.2, 7.23, 5.84, -0.29, 0.62],
  ]
  for (const [i, [back, flank, belly, fin]] of species.entries()) {
    const b = new Batch(),
      m = b.geo('flat'),
      deep = i === 0 ? 0.132 : 0.21
    m.grid(
      12,
      13,
      (u, w) => {
        const t = u * TAU,
          k = Math.pow(sin(w * PI), 0.64) * (0.56 + 0.73 * w),
          a = cos(t)
        let c = a > 0.55 ? back : a < -0.26 ? belly : flank
        if (i === 1 && ((w > 0.25 && w < 0.33) || (w > 0.64 && w < 0.76))) c = 0xfff7d6
        if (i === 0 && a > 0.15 && a < 0.36) c = 0xfbffff
        return { p: v(0.094 * k * sin(t), deep * k * a, (w - 0.45) * 0.7), c }
      },
      flank,
      true,
    )
    for (const d of [-1, 1]) {
      const eye = v(0.072 * d, 0.038, 0.219)
      b.oval(eye, 0.023, 0.029, 0.028, 0x212633, 'flat', 0, 6)
      b.oval(eye.clone().add(v(0.014 * d, 0.009, 0.009)), 0.012, 0.01, 0.009, 0xffffff, 'flat', 0, 5)
      m.tri(v(0, 0, -0.241), v(0, 0.154 * d, -0.49), v(0, 0, -0.418), back, fin, fin)
      m.tri(
        v(0, d * deep * 0.79, 0.091),
        v(0, d * deep * 1.35, -0.14),
        v(0, d * deep * 0.41, -0.22),
        back,
        fin,
        back,
      )
      m.tri(
        v(0.078 * d, -0.016, 0.091),
        v(0.172 * d, -0.057, -0.075),
        v(0.079 * d, -0.033, -0.057),
        flank,
        fin,
        flank,
      )
    }
    const geo = m.bake()
    const params: number[] = [],
      shift: number[] = [],
      center: number[] = []
    for (const [type, num, x, y, s, w, z, rate, sz] of groups) {
      if (type !== i) continue
      const seed = r(0, TAU)
      for (let j = 0; j < num; j++) {
        params.push(w, z, rate, sz * r(0.61, 1.09))
        shift.push(seed + r(-0.97, 0.97), r(0, TAU), r(0.51, 0.87), r(0.41, 0.73))
        center.push(x + r(-0.48, 0.48), y + r(-0.44, 0.44), -s + r(-0.42, 0.42))
      }
    }
    geo.setAttribute('orbit', new T.InstancedBufferAttribute(new Float32Array(params), 4))
    geo.setAttribute('phase', new T.InstancedBufferAttribute(new Float32Array(shift), 4))
    geo.setAttribute('origin', new T.InstancedBufferAttribute(new Float32Array(center), 3))
    const mat = g.shader(
      `
      attribute vec4 orbit;
      attribute vec4 phase;
      attribute vec3 origin;
      uniform float time;
      varying vec3 world;
      varying vec3 pigment;
      varying vec3 normalW;
      void main(){
        float a=phase.x+time*orbit.z;
        vec3 center=origin+vec3(orbit.x*sin(a),phase.w*.56*sin(2.*a+phase.y),orbit.y*cos(a));
        vec3 f=normalize(vec3(orbit.x*cos(a),phase.w*1.12*cos(2.*a+phase.y),-orbit.y*sin(a)))*sign(orbit.z);
        vec3 right=normalize(cross(vec3(0.,1.,0.),f));
        vec3 up=cross(f,right);
        float roll=.22*sin(2.5*a+phase.y)+.16*sign(orbit.z);
        mat3 basis=mat3(right*cos(roll)+up*sin(roll),up*cos(roll)-right*sin(roll),f);
        vec3 local=position;
        float beat=sin(time*(6.+phase.z*6.)+phase.y+local.z*6.7);
        local.x+=beat*(.014+.116*smoothstep(.04,.49,-local.z));
        world=center+basis*local*orbit.w;
        normalW=basis*normal;
        pigment=color;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
      `
      varying vec3 world;
      varying vec3 pigment;
      varying vec3 normalW;
      void main(){
        vec3 eye=normalize(cameraPosition-world);
        vec3 n=normalize(normalW);
        float flash=pow(max(0.,dot(n,normalize(eye+vec3(.33,1.,.28)))),14.);
        vec3 c=pigment*pigment*(.74+.61*n.y+.89*causticNet(world))+flash*vec3(.76,1.,1.25);
        gl_FragColor=vec4(deepWater(c*(1.-dusk*.52),world,eye),1.);
      }`,
      {},
      { vertexColors: true, side: T.DoubleSide },
    )
    const fish = new T.InstancedMesh(geo, mat, center.length / 3)
    fish.frustumCulled = false
    fish.name = ['Silver shoals', 'Amber reef fish', 'Royal blue tangs'][i]
    parent.add(fish)
  }
}

function eagleRay(g: Painter, parent: T.Object3D) {
  const b = new Batch(),
    m = b.geo('flat')
  for (const up of [-1, 1]) {
    m.grid(64, 18, (u, w) => {
      const x = 2 * u - 1,
        k = abs(x),
        f = 1 - Math.pow(k, 1.24)
      const z = lerp(-1.19 * f, 0.99 * f, w) - 0.49 * k
      const thickness = 0.214 * (1 - Math.pow(k, 0.57)) * Math.pow(sin(w * PI), 0.56)
      return {
        p: v(x * 2.27, up * thickness - 0.073 * k, z),
        c: up > 0 ? tint(0x365481, 1 + 0.57 * k) : 0xe4ede4,
        uv: [k, w],
      }
    })
  }
  b.oval(v(0, 0.011, 0.68), 0.346, 0.188, 0.484, 0x274064, 'flat', 0, 22)
  b.oval(v(0, -0.039, 0.959), 0.329, 0.095, 0.266, 0xb2c6c6, 'flat', 0, 16)
  for (const d of [-1, 1]) {
    b.oval(v(d * 0.259, 0.089, 0.857), 0.084, 0.074, 0.089, 0x14203b)
    b.oval(v(d * 0.291, 0.123, 0.901), 0.033, 0.028, 0.038, 0xffdfa5)
    m.tri(v(d * 0.06, 0.045, -0.74), v(0, 0.36, -1.21), v(0, 0.06, -1.33), 0x273565)
    for (let j = 0; j < 5; j++)
      b.oval(v(d * 0.22, -0.157, 0.34 - 0.084 * j), 0.104, 0.021, 0.013, 0x546b76, 'flat', 0, 7)
  }
  b.tube(
    Array.from({ length: 31 }, (_, i) => v(0, 0.04 + i * 0.001, -0.73 - 0.094 * i)),
    0.076,
    0x283550,
    'flat',
    8,
    0.006,
  )
  const mat = g.shader(
    `
    varying vec3 world;
    varying vec3 pigment;
    varying vec3 local;
    uniform float time;
    void main(){
      local=position;
      vec3 p=position;
      float k=abs(p.x)/2.27;
      float phase=2.57*time-.69*p.z-k*1.71;
      p.y+=k*k*(.91*sin(phase)+.219);
      p.x*=1.-.085*k*pow(sin(phase),2.);
      p.x+=smoothstep(1.14,3.6,-p.z)*.36*sin(2.*time+p.z*1.9);
      world=(modelMatrix*vec4(p,1.)).xyz;
      pigment=color;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    `
    varying vec3 world;
    varying vec3 pigment;
    varying vec3 local;
    void main(){
      vec3 eye=normalize(cameraPosition-world);
      vec3 n=normalize(cross(dFdx(world),dFdy(world)));
      vec2 st=local.xz*vec2(6.8,7.3);
      st.y+=.42*sin(local.x*5.);
      vec2 id=floor(st);
      float spots=1.-smoothstep(.091,.17,length(fract(st)-.32-.32*vec2(rand(id),rand(id.yx))));
      float mark=step(-1.21,local.z)*(1.-step(.55,pigment.r))*smoothstep(-.04,.45,abs(local.x));
      vec3 c=mix(pigment*pigment,vec3(.79,.87,.93),spots*mark);
      c*=.61+.51*n.y+causticNet(world);
      gl_FragColor=vec4(deepWater(c*(1.-.33*dusk),world,eye),1.);
    }`,
    {},
    { vertexColors: true, side: T.DoubleSide },
  )
  const ray = new T.Mesh(m.bake(), mat)
  ray.name = 'Spotted eagle ray'
  parent.add(ray)
  return (time: number) => swim(ray, rayAt, time)
}

function turtle(g: Painter, parent: T.Object3D, juvenile = false) {
  const root = new T.Group(),
    b = new Batch(),
    rand = random(445)
  root.name = juvenile ? 'Hatchling' : 'Green turtle'
  parent.add(root)
  if (juvenile) root.scale.setScalar(0.54)
  // The carapace is a shallow ellipsoid inlaid with raised polygonal scutes.
  const shell = (x: number, z: number, extra = 0) =>
    v(x * 0.816, 0.05 + Math.sqrt(max(0, 1 - x * x - z * z)) * 0.408 + extra, z * 1.067)
  b.oval(v(), 0.838, 0.277, 1.083, 0xb8bd75, 'flat', 0, 28)
  b.oval(v(0, -0.097, 0), 0.805, 0.214, 1.04, 0xf0dca2, 'flat', 0, 25)
  const top = b.geo('flat')
  top.grid(44, 10, (u, t) => ({ p: shell(sin(TAU * u) * t, cos(TAU * u) * t), c: 0x413b29 }))
  const points: V[] = []
  for (let j = 0; j < 38; j++) {
    const a = (j * TAU) / 38
    const p = shell(sin(a), cos(a))
    b.oval(p, 0.084, 0.097, 0.091, j % 2 ? 0xa98842 : 0xbda458, 'flat', a, 8)
  }
  // Clip the Voronoi cells to the oval so that neighbouring plates meet
  // along a narrow, dark seam instead of hovering above the shell.
  for (let j = 0; j < 5; j++) points.push(v(0, 0, (j - 2) * 0.377))
  for (const d of [-1, 1]) for (let i = 0; i < 4; i++) points.push(v(d * 0.517, 0, (i - 1.5) * 0.41))
  for (let i = 0; i < 20; i++) points.push(v(0.91 * sin((TAU * i) / 20), 0, 0.91 * cos((TAU * i) / 20)))
  for (const q of points) {
    let cell = Array.from({ length: 48 }, (_, i) =>
      v(0.974 * sin((i * TAU) / 48), 0, 0.974 * cos((i * TAU) / 48)),
    )
    for (const other of points) {
      if (q === other) continue
      const line = (p: V) => q.distanceToSquared(p) - other.distanceToSquared(p)
      const out: V[] = []
      for (const [i, a] of cell.entries()) {
        const end = cell[(i + 1) % cell.length],
          l = line(a),
          m = line(end)
        if (l < 0) out.push(a)
        if (l < 0 !== m < 0) out.push(a.clone().lerp(end, l / (l - m)))
      }
      cell = out
    }
    const c = rand.pick([0x946738, 0x6c7434, 0x917a39, 0xa4783a, 0x657033])
    for (const [i, p] of cell.entries()) {
      top.grid(3, 6, (u, w) => {
        const point = q.clone().lerp(p.clone().lerp(cell[(i + 1) % cell.length], u), w * 0.952)
        return {
          p: shell(point.x, point.z, 0.019 + 0.021 * (1 - w)),
          c: tint(c, w === 1 ? 1.48 : w === 0.5 ? 0.79 : 1.14),
        }
      })
    }
  }
  const skin = 0x91a663
  b.oval(v(0, -0.066, 1.029), 0.228, 0.198, 0.418, skin)
  b.oval(v(0, -0.026, 1.299), 0.291, 0.249, 0.333, 0xb0b26c, 'flat', 0, 18)
  b.oval(v(0, -0.119, 1.398), 0.265, 0.142, 0.248, 0xf8dfaa, 'flat', 0, 16)
  for (const d of [-1, 1]) {
    const p = v(0.235 * d, 0.019, 1.405)
    b.oval(p, 0.069, 0.079, 0.08, 0xffd264)
    b.oval(p.clone().add(v(0.016 * d, 0.004, 0.024)), 0.068, 0.072, 0.066, 0x0f201f)
    b.oval(p.clone().add(v(0.058 * d, 0.032, 0.066)), 0.019, 0.02, 0.021, 0xf1ffff, 'flat', 0, 7)
    b.oval(v(0.076 * d, 0.051, 1.606), 0.023, 0.017, 0.027, 0x505131)
    b.oval(v(0.555 * d, -0.149, -0.835), 0.204, 0.069, 0.394, skin, 'flat', -d * 0.58, 12)
    for (let k = 0; k < 4; k++)
      b.oval(v(d * 0.159, 0.152, 1.23 + k * 0.07), 0.053, 0.029, 0.044, 0x44512b, 'flat', 0, 7)
  }
  b.finish(g.materials, root, 0, 'Turtle')
  const fins = banksOfFins()
  function banksOfFins() {
    return [-1, 1].map((d) => {
      const fin = new T.Group()
      fin.position.set(0.581 * d, -0.094, 0.55)
      root.add(fin)
      b.geo('flat').grid(16, 12, (u, t) => {
        const a = TAU * u,
          k = Math.pow(sin(PI * t), 0.57)
        return {
          p: v(
            d * t * 1.07,
            k * 0.084 * cos(a) - t * t * 0.145,
            0.28 * k * sin(a) + 0.11 * sin(PI * t) - t * t * 0.57,
          ),
          c: cos(a) < -0.1 ? 0xd4c77a : skin,
        }
      })
      for (let i = 0; i < 9; i++) {
        const f = 0.16 + i * 0.087
        b.oval(
          v(
            d * 1.07 * f,
            0.079 * Math.pow(sin(PI * f), 0.57) - f * f * 0.145,
            0.111 * sin(f * PI) - f * f * 0.57,
          ),
          0.042,
          0.022,
          0.104 * sin(PI * f) + 0.014,
          0x516137,
          'flat',
          0,
          7,
        )
      }
      b.finish(g.materials, fin, 0, 'Flipper')
      return { d, fin }
    })
  }
  const course = juvenile
    ? (t: number) => v(5.7 + 2.3 * sin(t * 0.31), -3.46 + 0.39 * sin(t * 0.54), -40.42 + 4.95 * cos(t * 0.31))
    : turtleAt
  return (time: number) => {
    swim(root, course, time)
    for (const { d, fin } of fins) {
      const t = time * 2.46 + (juvenile ? 2.39 : 0)
      fin.rotation.set(0.21 * cos(t), d * 0.22 * cos(t), d * (0.65 * sin(t) - 0.29))
    }
  }
}

// The dome and the fringe share the bell's contraction. Long tentacles
// follow later in the cycle, tracing the path of the drifting animal.
function jellyfish(g: Painter, parent: T.Object3D) {
  const b = new Batch(),
    r = random(89623)
  const bell = b.geo('flat')
  bell.grid(
    48,
    16,
    (u, w) => {
      const a = u * TAU,
        t = w * PI * 0.586,
        scallop = cos(12 * a)
      const rad = 0.78 * sin(t) * (1 + 0.023 * scallop * w)
      const band = w > 0.9 || cos(a * 12) > 0.92
      return {
        p: v(sin(a) * rad, 0.638 * cos(t) + 0.042 * scallop * w * w, cos(a) * rad),
        c: band ? 0x9eebff : w < 0.5 ? 0xb78afc : 0x516adc,
        uv: [u, w],
      }
    },
    0x8be9ff,
    true,
  )
  for (let j = 0; j < 4; j++) {
    const a = PI * j * 0.5
    b.oval(v(0.224 * sin(a), 0.17, 0.224 * cos(a)), 0.111, 0.168, 0.19, 0xf7a6ed, 'flat', a, 10)
  }
  for (let j = 0; j < 26; j++) {
    const a = (j * TAU) / 26,
      long = j % 3 === 0
    const height = r(long ? 1.87 : 0.67, long ? 2.53 : 1.41)
    const points = Array.from({ length: 18 }, (_, n) => {
      const t = n / 17,
        d = (long ? 0.38 : 0.73) * (1 - 0.34 * t) + 0.093 * t * sin(9 * t + 3 * a)
      return v(d * sin(a + t * 0.22), -0.12 - height * t, d * cos(a + t * 0.22))
    })
    if (long) {
      bell.grid(2, 19, (u, t) => {
        const k = 0.132 * (1 - t * 0.79) * (u - 0.5)
        const q = points[Math.round(17 * t)].clone()
        q.x += k * cos(a + t * 12)
        q.z += k * sin(a + t * 12)
        return { p: q, c: u === 0.5 ? 0x6e74e5 : 0xe396fe }
      })
    }
    b.tube(points, long ? 0.027 : 0.012, long ? 0x7cefff : 0x76adff, 'flat', 4, 0.004)
  }
  const centers: number[] = [],
    params: number[] = []
  const add = (x: number, y: number, s: number, scale: number) => {
    centers.push(x, y, -s, scale)
    params.push(r(0, TAU), r(0.7, 1.4), r(0, 1.2))
  }
  add(0, -6.18, -1.73, 1.18)
  add(2.22, -5.14, -1.95, 0.91)
  add(-1.93, -6.79, -1.28, 0.72)
  for (let j = 0; j < 17; j++) add(r(-8.43, 8.43), r(-7.32, -2.68), r(-8.4, -3.87), r(0.38, 1.11))
  for (let j = 0; j < 5; j++) add(r(-6.1, -4.4), r(-6.89, -3.88), r(13.4, 19.6), r(0.38, 0.86))
  const geo = bell.bake()
  geo.setAttribute('center', new T.InstancedBufferAttribute(new Float32Array(centers), 4))
  geo.setAttribute('param', new T.InstancedBufferAttribute(new Float32Array(params), 3))
  const mat = g.shader(
    `
    uniform float time;
    attribute vec4 center;
    attribute vec3 param;
    varying vec3 world;
    varying vec3 tint;
    varying vec3 n;
    varying float bell;
    void main(){
      float t=param.x+time*param.y;
      float lag=max(0.,-position.y-.12);
      float pulse=sin(t*2.16-lag*1.45);
      vec3 p=position;
      p.xz*=.91+.11*pulse;
      p.xz+=lag*vec2(.145*sin(t+lag*2.),.108*cos(t+lag*3.));
      p.y*=1.-.15*pulse;
      world=p*center.w+center.xyz+vec3(.66*sin(t*.43),.46*cos(t*.55)+.133*cos(t*2.16),.38*sin(t*.83));
      n=normal;
      bell=smoothstep(-.35,.12,p.y);
      tint=mix(color,color.bgr,.57*param.z)*(.9+.18*pulse);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    `
    varying vec3 world;
    varying vec3 tint;
    varying vec3 n;
    varying float bell;
    void main(){
      vec3 eye=normalize(cameraPosition-world);
      float edge=1.-abs(dot(normalize(n),eye));
      float alpha=mix(.75,.23,bell)+.55*pow(edge,3.);
      vec3 glow=tint*tint*(1.3+edge*1.5+.51*dusk);
      gl_FragColor=vec4(deepWater(glow,world,eye),alpha);
    }`,
    {},
    { side: T.DoubleSide, vertexColors: true, transparent: true, depthWrite: false },
  )
  mat.forceSinglePass = true
  const colony = new T.InstancedMesh(geo, mat, centers.length / 4)
  // The instance matrices are generated in the vertex shader. Include
  // the current, bell pulse and longest tentacles in the aggregate bounds.
  const bounds = new T.Box3()
  for (let i = 0; i < centers.length; i += 4) bounds.expandByPoint(v().fromArray(centers, i))
  colony.boundingSphere = bounds.expandByScalar(4.03).getBoundingSphere(new T.Sphere())
  colony.name = 'Moon jellies'
  colony.renderOrder = 1
  parent.add(colony)
}
export function marineLife(g: Painter, parent: T.Object3D) {
  shoals(g, parent)
  jellyfish(g, parent)
  const updates = [eagleRay(g, parent), turtle(g, parent), turtle(g, parent, true)]
  const crabs = crabBays.map((bay) => rockPool(g, parent, bay))
  return (t: number, seat?: Point) => {
    for (const update of updates) update(t)
    for (const wave of crabs) wave(t, seat)
  }
}
