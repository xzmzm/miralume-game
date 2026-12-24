import * as T from 'three'
import { v, TAU, sin, cos, random, clamp } from './math.ts'
import { rockX, falls } from './terrain.ts'
import type { Painter } from './render.ts'
import riverShader from './shaders/river.glsl'
import fallShader from './shaders/falls.glsl'

function waterEdge() {
  const n = 1024,
    bytes = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) {
    const s = 180 - (i / (n - 1)) * 360
    bytes[4 * i] = Math.round(clamp((rockX(-1, s, 0) + 41) / 82) * 255)
    bytes[4 * i + 1] = Math.round(clamp((rockX(1, s, 0) + 41) / 82) * 255)
    bytes[4 * i + 3] = 255
  }
  const t = new T.DataTexture(bytes, 1, n)
  t.minFilter = t.magFilter = T.LinearFilter
  t.needsUpdate = true
  return t
}
export function addRiver(g: Painter) {
  const boats = Array.from({ length: 4 }, () => new T.Vector4(90, 0, 1, 0))
  const m = g.shader(
    `
    varying vec3 world;
    uniform mat4 mirrorMatrix;
    varying vec4 rp;
    uniform float time;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      world.y+=.022*sin(world.x*1.95+world.z*.82+time*1.82)+.011*cos(world.z*3.6-time*1.1);
      rp=mirrorMatrix*vec4(world,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    riverShader,
    {
      mirror: { value: g.reflection.texture },
      mirrorMatrix: { value: g.mirrorMatrix },
      banks: { value: waterEdge() },
      splashes: { value: falls.map((f) => v(f.x, -f.s, f.w * 0.77)) },
      boats: { value: boats },
    },
  )
  const river = new T.Mesh(new T.PlaneGeometry(98, 400, 56, 264).rotateX(-Math.PI / 2), m)
  river.name = 'River'
  river.layers.set(4)
  river.renderOrder = 1
  g.scene.add(river)
  return boats
}
export function addFalls(g: Painter) {
  const r = random(192)
  const mat = g.shader(
    `
    uniform float time;
    varying vec3 world;
    varying vec2 st;
    varying float weight;
    varying vec3 params;
    attribute vec3 info;
    attribute float opacity;
    void main(){
      st=uv;
      weight=opacity;
      params=info;
      world=position;
      world.z+=sin(world.y*.32+time*1.16+info.x)*.043
           +info.y*info.y*(.096*cos(info.x+world.y*.85+time*2.65)+.16*sin(info.x*.5+world.y*.42+time*1.94));
      world.x+=cos(world.y*.41+time*.84+world.z)*.075
           +info.y*info.y*.125*sin(info.x+world.y*.69+time*2.64);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    fallShader,
    {},
    { transparent: true, side: T.DoubleSide, depthWrite: false },
  )
  mat.forceSinglePass = true
  for (const f of falls) {
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = [],
      info: number[] = [],
      alpha: number[] = []
    const { w, h, x, s, side } = f
    for (let j = 0; j < 8; j++) {
      const off = j === 0 ? 0 : r(-0.58, 0.58) * w
      const depth = j === 0 ? 0 : r(-0.34, 0.34) * w
      const width = w * (j === 0 ? 1.52 : r(0.14, 0.63)),
        weight = j === 0 ? 0.78 : r(0.38, 0.8)
      const k = pos.length / 3,
        seed = r(0, 75),
        angle = j === 0 ? -0.11 : r(-1.4, 1.4)
      for (let a = 0; a <= 56; a++) {
        const t = a / 56,
          y = h + 1 - t * (h + 1.6)
        const X = x + side * (depth * (0.52 + t) + 1.63 * Math.exp(-t * 17) - 0.72 * t * t - 0.43 * t)
        const Z = -s + off * (0.78 + 0.48 * t * t) + sin(t * 7 + seed) * 0.12
        for (let b = 0; b <= 6; b++) {
          const u = b / 6,
            dist = (u - 0.5) * width * (0.76 + 0.56 * t * t + 0.31 * Math.exp(-t * 16))
          pos.push(X + sin(angle) * dist + side * dist * dist * 0.082, y, Z + cos(angle) * dist)
          uv.push(u, h + 1 - y)
          info.push(seed, t, width)
          alpha.push(weight)
          if (b < 6 && a < 56) {
            const i = k + a * 7 + b
            idx.push(i, i + 1, i + 8, i, i + 8, i + 7)
          }
        }
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setAttribute('info', new T.Float32BufferAttribute(info, 3))
    geo.setAttribute('opacity', new T.Float32BufferAttribute(alpha, 1))
    geo.setIndex(idx)
    const mesh = new T.Mesh(geo, mat)
    mesh.name = 'Cascade'
    mesh.renderOrder = 3
    g.scene.add(mesh)
  }
  const mist = g.shader(
    `
    uniform float time;
    attribute vec4 data;
    varying vec2 st;
    varying float a;
    varying vec3 world;
    void main(){
      float t=fract(data.x+time*data.w);
      float angle=data.y;
      vec3 center=position+vec3(cos(angle),0.,sin(angle))*t*data.z*.8;
      center.y+=(1.-pow(1.-t,2.))*data.z*.69;
      center.x-=t*t*.7;
      st=uv;
      a=sin(t*3.14159);
      vec2 xy=(uv-.5)*data.z*(.75+.84*t);
      vec4 p=viewMatrix*vec4(center,1.);
      p.xy+=xy;
      world=center;
      gl_Position=projectionMatrix*p;
    }`,
    `
    varying vec2 st;
    varying float a;
    varying vec3 world;
    void main(){
      float d=length(st-.5);
      float n=fbm(st*5.9+world.xz*.64+time*.23);
      float alpha=(1.-smoothstep(.02,.499,d+.29*(.54-n)))*a*(.022+.34*n*n);
      vec3 c=skylight*vec3(.91,.97,.99);
      gl_FragColor=vec4(air(c,world,normalize(cameraPosition-world)),alpha);
    }`,
    {},
    { transparent: true, depthWrite: false, side: T.DoubleSide },
  )
  mist.forceSinglePass = true
  const pos = [],
    uv = [],
    data = [],
    idx = []
  for (const f of falls)
    for (let i = 0; i < 45; i++) {
      const x = f.x - f.side * r(0, 1.48),
        z = -f.s + r(-0.47, 0.47) * f.w,
        y = r(-0.4, 0)
      const scale = f.w * r(0.39, 1.7),
        t = r(),
        a = r(0, TAU),
        speed = r(0.26, 0.69),
        k = pos.length / 3
      for (let j = 0; j < 4; j++) {
        pos.push(x, y, z)
        data.push(t, a, scale, speed)
      }
      uv.push(0, 0, 1, 0, 1, 1, 0, 1)
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('data', new T.Float32BufferAttribute(data, 4))
  geo.setIndex(idx)
  const mesh = new T.Mesh(geo, mist)
  mesh.renderOrder = 4
  mesh.name = 'Spray'
  g.scene.add(mesh)
}
