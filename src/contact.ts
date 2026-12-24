import * as T from 'three'
import { canvas, canvasTexture } from './atlas.ts'
import type { Painter } from './render.ts'
import { shore, back, type Paths } from './layout.ts'
import { type Explorer } from './explorer.ts'
import { clamp, max } from './math.ts'

// Soft static contact under planters, masonry, shelves, and furniture. A red
// channel gives the warm pool from the lamps, a green channel stores visibility.
export function groundLight(g: Painter, path: Paths) {
  const c = canvas(1024, 1792)
  c.fillStyle = '#00ff00'
  c.fillRect(0, 0, 1024, 1792)
  c.translate(512, 1316)
  c.scale(14, -14)
  function disc(x: number, s: number, r: number, light = false, k = 1) {
    const grad = c.createRadialGradient(x, s, 0, x, s, r)
    if (light) {
      grad.addColorStop(0, 'rgba(255,255,0,1)')
      grad.addColorStop(0.23, 'rgba(255,255,0,.55)')
      grad.addColorStop(1, 'rgba(255,255,0,0)')
    } else {
      grad.addColorStop(0, 'rgba(0,0,0,' + 0.88 * k + ')')
      grad.addColorStop(0.44, 'rgba(0,0,0,' + 0.51 * k + ')')
      grad.addColorStop(0.78, 'rgba(0,0,0,' + 0.13 * k + ')')
      grad.addColorStop(1, 'rgba(0,0,0,0)')
    }
    c.fillStyle = grad
    c.fillRect(x - r, s - r, r * 2, r * 2)
  }
  for (const o of path.discs) if (!o.layer && o.h > 2.4) disc(o.x, o.s, 2.32, true)
  for (const d of [-1, 1] as const)
    for (let s = -29; s < 74; s += 0.24) {
      disc(d * (shore(d, s) - 0.07), s, 0.47, false, 0.24)
      disc(d * back(d, s), s, 1.01, false, 0.23)
    }
  for (const o of path.discs)
    if (!o.layer) disc(o.x, o.s, max(0.37, o.r * 2.04), false, o.r < 0.34 ? 0.64 : 0.91)
  for (const o of path.rects) {
    if (o.layer) continue
    const reach = 0.2 + clamp(o.h * 0.16, 0, 0.62)
    c.fillStyle = 'rgba(0,0,0,.098)'
    for (let i = 1; i <= 9; i++) {
      const r = reach * (i / 9) ** 1.55
      c.beginPath()
      c.roundRect(o.x - o.w - r, o.s - o.d - r, 2 * (o.w + r), 2 * (o.d + r), r)
      c.fill()
    }
  }
  // Blue stores lantern spill in the passages. The enlarged coverage
  // uses the existing texture budget, with no new light draw calls.
  c.globalCompositeOperation = 'lighter'
  for (const { x, s, r } of path.lanterns) {
    const g = c.createRadialGradient(x, s, 0, x, s, r)
    g.addColorStop(0, '#0000ff')
    g.addColorStop(0.34, 'rgba(0,0,255,0.45)')
    g.addColorStop(1, 'rgba(0,0,255,0)')
    c.fillStyle = g
    c.fillRect(x - r, s - r, r * 2, r * 2)
  }
  const tex = canvasTexture(c)
  g.uniforms.floorLight.value = tex
}

export function movingShade(g: Painter, player: Explorer) {
  const actors = [player.body, ...player.locals.all.map((n) => n.body)]
  const shader = new T.ShaderMaterial({
    vertexShader: `varying vec2 coord;
      void main(){
        coord=uv*2.-1.;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 coord;
      void main(){
        float d=dot(coord,coord);
        gl_FragColor=vec4(.014,.013,.011,.57*max(0.,1.-d)*max(0.,1.-d));
      }`,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  })
  shader.forceSinglePass = true
  const shadows = actors.map((actor) => {
    const geo = new T.PlaneGeometry(1, 1, 5, 8)
    const mesh = new T.Mesh(geo, shader)
    mesh.name = 'Contact'
    mesh.frustumCulled = false
    mesh.layers.set(4)
    g.scene.add(mesh)
    const ps = geo.attributes.position,
      uv = geo.attributes.uv
    return () => {
      const { x, z } = actor.root.position
      mesh.visible = actor.root.visible && !actor.seated
      if (!mesh.visible) return
      const indoors = Math.abs(x) > back(x < 0 ? -1 : 1, -z) - 0.91
      const layer = actor === player.body ? player.layer : 0
      const slope =
        Math.abs(
          player.paths.height(x, -z + 0.46, false, layer) - player.paths.height(x, -z - 0.46, false, layer),
        ) > 0.12
      for (let j = 0; j < ps.count; j++) {
        const xx = x + (uv.getX(j) - 0.5) * 1.18,
          zz = z + (uv.getY(j) - 0.5) * 0.94
        const h = player.paths.height(xx, -zz, true, layer)
        ps.setXYZ(j, xx, h + (slope ? 0.046 : indoors ? 0.055 : 0.015), zz)
      }
      ps.needsUpdate = true
    }
  })
  return () => shadows.forEach((update) => update())
}
