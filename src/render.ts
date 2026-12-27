import * as T from 'three'
import { v, type V } from './math.ts'
import { shops, entrance, level } from './layout.ts'
import { foliageTexture, noiseTexture, signTexture } from './atlas.ts'
import type { Materials, Surface } from './geo.ts'
import cliff from '../assets/cliff.webp'
import cliffN from '../assets/cliff-n.webp'
import moss from '../assets/moss.webp'
import mossN from '../assets/moss-n.webp'
import stone from '../assets/stone.webp'
import wall from '../assets/wall.webp'
import wallN from '../assets/wall-n.webp'
import oak from '../assets/oak.webp'
import paving from '../assets/paving.webp'
import pavingN from '../assets/paving-n.webp'
import bark from '../assets/bark.webp'
import common from './shaders/common.glsl'
import vert from './shaders/surface.vert.glsl'
import frag from './shaders/surface.frag.glsl'
import skyFrag from './shaders/sky.frag.glsl'
import postFrag from './shaders/post.glsl'

const maps = { cliff, cliffN, moss, mossN, stone, wall, wallN, oak, paving, pavingN, bark }
const screenVS = `
varying vec2 tex;
void main(){ tex=uv; gl_Position=vec4(position.xy,0.,1.); }`
const glowFS = `
varying vec2 tex;
uniform sampler2D base;
uniform vec2 delta;
uniform float first;
vec3 read(vec2 p){
  vec3 s=texture2D(base,p).rgb;
  if(first>0.)s=min(vec3(5.),max(s-.65,0.));
  return s;
}
void main() {
  vec3 c=read(tex)*.227027;
  c+=read(tex+delta*1.384615)*.316216;
  c+=read(tex-delta*1.384615)*.316216;
  c+=read(tex+delta*3.230769)*.07027;
  c+=read(tex-delta*3.230769)*.07027;
  gl_FragColor=vec4(c,1.);
}`
type Uniforms = Record<string, T.IUniform>
function props(o: Record<string, unknown>) {
  const ret: Uniforms = {}
  for (const k in o) ret[k] = { value: o[k] }
  return ret
}
function target(depth = false, samples = 0) {
  const rt = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: depth, samples })
  if (depth) rt.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
  return rt
}
function shadow(size: number, span: number) {
  const tex = new T.DepthTexture(size, size, T.UnsignedIntType)
  tex.compareFunction = T.LessEqualCompare
  tex.minFilter = tex.magFilter = T.LinearFilter
  const rt = new T.WebGLRenderTarget(size, size, { depthTexture: tex, depthBuffer: true })
  const cam = new T.OrthographicCamera(-span, span, span, -span, 1, 300)
  const mat = new T.Matrix4()
  return { rt, cam, mat, tex }
}
export const lightModes = ['Sunlit', 'Golden hour', 'Twilight'] as const
export const qualityModes = ['Light', 'Balanced', 'Cinematic'] as const
const lighting = [
  {
    dir: v(-0.132, 1, -0.715),
    sun: v(2.13, 1.85, 1.41),
    sky: v(0.91, 1, 1.1),
    fog: v(0.47, 0.772, 1.1),
    lamp: 1,
    exposure: 1.02,
  },
  {
    dir: v(0.3, 0.84, -1),
    sun: v(2.75, 1.39, 0.55),
    sky: v(1.02, 0.8, 0.83),
    fog: v(1.17, 0.78, 0.54),
    lamp: 1.44,
    exposure: 1.06,
  },
  {
    dir: v(-0.12, 0.47, 1),
    sun: v(0.48, 0.52, 0.72),
    sky: v(0.26, 0.39, 0.67),
    fog: v(0.23, 0.35, 0.64),
    lamp: 2.35,
    exposure: 0.98,
  },
]
export class Painter {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(56, 1, 0.075, 590)
  mirror = new T.PerspectiveCamera()
  reflection = target(true)
  main = target(true, 2)
  glowA = target()
  glowB = target()
  sun = shadow(4096, 73)
  near = shadow(1024, 10.5)
  sunDir = lighting[0].dir.clone().normalize()
  noise = noiseTexture()
  materials = {} as Materials
  uniforms = props({
    sunMap: this.sun.tex,
    peopleMap: this.near.tex,
    grainMap: this.noise,
    floorLight: null,
    sunMatrix: this.sun.mat,
    peopleMatrix: this.near.mat,
    sunDir: this.sunDir,
    sunTexel: 1 / this.sun.rt.width,
    sunlight: lighting[0].sun,
    skylight: lighting[0].sky,
    horizon: lighting[0].fog,
    lampStrength: 1,
    time: 0,
    reflection: 0,
    scope: 0,
    dusk: 0,
    traveler: new T.Vector4(0, 0, 0, 1),
    inn: shops.map(
      (sh) => new T.Vector4(sh.side * (entrance(sh) + 2.1), level(sh.side, sh.s) + 1.9, -sh.s, 1 / 55),
    ),
  })
  mirrorMatrix = new T.Matrix4()
  reflectedAt = v(1e5, 0, 0)
  reflectedRotation = new T.Quaternion()
  depth = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide })
  cutoutDepth = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide, alphaTest: 0.45 })
  quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial())
  flatCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  post = new T.ShaderMaterial({
    vertexShader: screenVS,
    fragmentShader: postFrag,
    depthTest: false,
    depthWrite: false,
    uniforms: props({
      image: this.main.texture,
      depths: this.main.depthTexture,
      bloom: this.glowB.texture,
      pixel: new T.Vector2(1, 1),
      planes: new T.Vector2(this.camera.near, this.camera.far),
      fovScale: 0.5,
      detail: 1,
      exposure: 1,
      fade: 1,
      time: 0,
      dusk: 0,
      sunDepth: this.sun.tex,
      sunView: this.sun.mat,
      eyeFrame: this.camera.matrixWorld,
      scatter: lighting[0].sun,
      toSun: this.sunDir,
    }),
  })
  glow = new T.ShaderMaterial({
    vertexShader: screenVS,
    fragmentShader: glowFS,
    depthTest: false,
    depthWrite: false,
    uniforms: props({ base: this.main.texture, delta: new T.Vector2(), first: 1 }),
  })
  sky: T.Mesh
  showTraveler = true
  clockMode = 0
  quality = 1
  frame = 0
  shadowDirty = true
  needsFrame = true
  width = 0
  height = 0
  calls = 0
  triangles = 0
  constructor(canvas: HTMLCanvasElement) {
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    }))
    renderer.autoClear = false
    renderer.info.autoReset = false
    this.camera.layers.enable(4)
    this.quad.frustumCulled = false
    this.sky = new T.Mesh(
      new T.SphereGeometry(450, 32, 18),
      this.shader(
        `
      varying vec3 dir;
      void main(){
        dir=position;
        vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
        gl_Position=p.xyww;
      }`,
        skyFrag,
        {},
        { depthWrite: false, side: T.BackSide },
      ),
    )
    this.sky.layers.enable(5)
    this.sky.frustumCulled = false
    this.sky.renderOrder = 4
    this.scene.add(this.sky)
    this.resize()
  }
  shader(
    vertexShader: string,
    source: string,
    uniforms: Uniforms = {},
    opts: T.ShaderMaterialParameters = {},
  ) {
    return new T.ShaderMaterial({
      vertexShader,
      fragmentShader: common + '\n' + source,
      uniforms: { ...this.uniforms, ...uniforms },
      ...opts,
    })
  }
  async init(lettering?: Promise<unknown>) {
    const loader = new T.TextureLoader()
    const textures: Record<string, T.Texture> = {}
    const wait = Promise.all(
      Object.entries(maps).map(async ([k, url]) => {
        const t = await loader.loadAsync(url)
        t.wrapS = t.wrapT = T.RepeatWrapping
        t.anisotropy = k === 'paving' || k === 'pavingN' ? 8 : 4
        textures[k] = t
      }),
    )
    textures.leaf = foliageTexture()
    await lettering
    textures.print = signTexture()
    this.cutoutDepth.map = textures.leaf
    await wait
    const types: Surface[] = [
      'flat',
      'gold',
      'cliff',
      'moss',
      'paving',
      'oak',
      'stone',
      'wall',
      'bark',
      'leaf',
      'light',
      'pane',
      'print',
      'cloth',
      'ink',
      'skin',
      'mist',
      'window',
    ]
    for (const m of types) {
      const alpha = m === 'pane'
      const material = this.shader(
        vert,
        frag,
        props({
          albedo: textures[m] || textures.stone,
          normals: textures[m + 'N'] || textures.cliffN,
          moss: textures.moss,
          stone: textures.stone,
        }),
        {
          name: m,
          defines: { [m.toUpperCase()]: 1 },
          vertexColors: true,
          transparent: alpha,
          depthWrite: !alpha,
          side: T.DoubleSide,
        },
      )
      material.forceSinglePass = true
      this.materials[m] = material
    }
    this.setLight(0)
  }
  refreshSigns() {
    const albedo = (this.materials.print as T.ShaderMaterial).uniforms.albedo
    const previous: T.Texture = albedo.value
    albedo.value = signTexture()
    previous.dispose()
    this.needsFrame = true
  }
  setLight(mode: number) {
    const l = lighting[mode]
    this.clockMode = mode
    this.sunDir.copy(l.dir).normalize()
    this.uniforms.sunlight.value = l.sun
    this.post.uniforms.scatter.value = l.sun
    this.uniforms.skylight.value = l.sky
    this.uniforms.horizon.value = l.fog
    this.post.uniforms.dusk.value = this.uniforms.dusk.value = [0, 0.29, 1][mode]
    this.uniforms.lampStrength.value = l.lamp
    this.post.uniforms.exposure.value = l.exposure
    this.shadowDirty = true
    this.needsFrame = true
  }
  setQuality(q: number) {
    this.quality = q
    const samples = [0, 2, 4][q]
    if (this.main.samples !== samples) {
      this.main.dispose()
      this.main.samples = samples
    }
    this.post.uniforms.detail.value = q
    this.resize()
  }
  resize() {
    this.needsFrame = true
    const w = window.innerWidth,
      h = window.innerHeight
    const scale = Math.min(devicePixelRatio, Math.sqrt([940000, 1840000, 3850000][this.quality] / (w * h)))
    const x = (this.width = Math.max(1, Math.round(w * scale))),
      y = (this.height = Math.max(1, Math.round(h * scale)))
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(x, y, false)
    this.main.setSize(x, y)
    const f = [0.37, 0.48, 0.65][this.quality]
    this.reflection.setSize(Math.ceil(x * f), Math.ceil(y * f))
    this.glowA.setSize(Math.ceil(x / 5), Math.ceil(y / 5))
    this.glowB.setSize(Math.ceil(x / 5), Math.ceil(y / 5))
    this.post.uniforms.pixel.value.set(1 / x, 1 / y)
  }
  cast(pass: ReturnType<typeof shadow>, p: V, layer: number) {
    const { rt, cam, mat } = pass,
      ren = this.renderer
    cam.position.copy(p).addScaledVector(this.sunDir, 147)
    cam.lookAt(p)
    cam.updateMatrixWorld()
    mat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    ren.setRenderTarget(rt)
    ren.clear()
    this.scene.overrideMaterial = this.depth
    cam.layers.set(layer)
    ren.render(this.scene, cam)
    if (layer === 1) {
      this.scene.overrideMaterial = this.cutoutDepth
      cam.layers.set(3)
      ren.render(this.scene, cam)
    }
    this.scene.overrideMaterial = null
  }
  reflect() {
    const { camera, mirror, renderer } = this
    this.reflectedAt.copy(camera.position)
    this.reflectedRotation.copy(camera.quaternion)
    mirror.position.copy(camera.position)
    mirror.position.y *= -1
    mirror.up.copy(camera.up).applyQuaternion(camera.quaternion)
    mirror.up.y *= -1
    const dir = camera.getWorldDirection(v())
    dir.y *= -1
    mirror.lookAt(dir.add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    mirror.updateMatrixWorld()
    this.mirrorMatrix.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    this.uniforms.reflection.value = 1
    renderer.setRenderTarget(this.reflection)
    renderer.clear()
    renderer.render(this.scene, mirror)
    this.uniforms.reflection.value = 0
  }
  draw(t: number, focus: V) {
    const r = this.renderer
    this.post.uniforms.time.value = this.uniforms.time.value = t
    // Marine life is only visible from the galleries, never through the
    // reflective river above. Keep it out of shadows and mirror renders.
    if (focus.y > 37) this.camera.layers.enable(6)
    else this.camera.layers.disable(6)
    if (focus.y < -3.5) this.camera.layers.enable(5)
    else this.camera.layers.disable(5)
    if (focus.y < -5.68) this.camera.layers.disable(0)
    else this.camera.layers.enable(0)
    this.uniforms.traveler.value.set(focus.x, focus.y + 1.16, focus.z, this.showTraveler ? 1 : 0)
    r.info.reset()
    if (this.shadowDirty) {
      this.cast(this.sun, v(0, 17, -21), 1)
      this.shadowDirty = false
    }
    this.cast(this.near, focus, 2)
    // An idle observer still gets full rate waves. Reuse the reflection
    // between frames unless the camera has moved appreciably.
    const refresh =
      this.camera.position.distanceToSquared(this.reflectedAt) > 0.004 ||
      Math.abs(this.reflectedRotation.dot(this.camera.quaternion)) < 0.99998
    if (
      this.camera.position.y > 0 &&
      (this.quality === 2 || this.frame % 2 === 0 || this.needsFrame || (this.quality === 1 && refresh))
    )
      this.reflect()
    r.setRenderTarget(this.main)
    r.clear()
    r.render(this.scene, this.camera)
    this.glow.uniforms.base.value = this.main.texture
    this.glow.uniforms.first.value = 1
    this.glow.uniforms.delta.value.set(1.75 / this.glowA.width, 0)
    this.quad.material = this.glow
    r.setRenderTarget(this.glowA)
    r.render(this.quad, this.flatCamera)
    this.glow.uniforms.base.value = this.glowA.texture
    this.glow.uniforms.first.value = 0
    this.glow.uniforms.delta.value.set(0, 1.75 / this.glowB.height)
    r.setRenderTarget(this.glowB)
    r.render(this.quad, this.flatCamera)
    this.post.uniforms.fovScale.value = Math.tan((this.camera.fov * Math.PI) / 360)
    this.quad.material = this.post
    r.setRenderTarget(null)
    r.render(this.quad, this.flatCamera)
    this.calls = r.info.render.calls
    this.triangles = r.info.render.triangles
    this.needsFrame = false
    this.frame++
  }
}
