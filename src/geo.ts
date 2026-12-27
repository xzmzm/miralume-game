// Small geometry assembler. Static props are welded into per-material,
// per-neighbourhood draw calls. Moving parts keep their own local origins.
import * as T from 'three'
import { v, type V, TAU, cos, sin, rot, tint, up, lerp } from './math.ts'

export type Surface =
  | 'flat'
  | 'gold'
  | 'cliff'
  | 'moss'
  | 'paving'
  | 'oak'
  | 'stone'
  | 'wall'
  | 'bark'
  | 'leaf'
  | 'light'
  | 'pane'
  | 'print'
  | 'cloth'
  | 'ink'
  | 'skin'
  | 'mist'
  | 'window'
export type Materials = Record<Surface, T.Material>
export type Rotation = number | T.Quaternion
export type UV = readonly [number, number]
export type Vertex = { p: V; c?: number; uv?: UV; n?: V }
const X = v(1, 0, 0),
  Z = v(0, 0, 1)
const spheres = new Map<number, T.BufferGeometry>()
const unitCube = new T.BoxGeometry()
const tmp = v(),
  nrm = v(),
  q = new T.Quaternion()
const orient = (a: Rotation) => (typeof a === 'number' ? q.setFromAxisAngle(up, a) : a)

export class Geo {
  pos: number[] = []
  norm: number[] = []
  col: number[] = []
  uv: number[] = []
  idx: number[] = []
  // Closed props have to survive a clearance cut as a whole.
  solids: [number, number][] = []
  get count() {
    return this.pos.length / 3
  }
  add(p: V, n: V, c: number, u = 0, w = 0) {
    this.pos.push(p.x, p.y, p.z)
    this.norm.push(n.x, n.y, n.z)
    this.col.push((c >>> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255)
    this.uv.push(u, w)
  }
  face(a: number, b: number, c: number, d: number) {
    this.idx.push(a, b, c, a, c, d)
  }
  // The corners wind around the perimeter. UV order is lower left to upper left.
  quad(
    a: V,
    b: V,
    c: V,
    d: V,
    color: number,
    u = 1,
    w = 1,
    upperColor = color,
    uvX = 0,
    uvY = 0,
    normal?: V,
  ) {
    const k = this.count
    const n = normal || v().subVectors(b, a).cross(v().subVectors(d, a)).normalize()
    this.add(a, n, color, uvX, uvY)
    this.add(b, n, color, u, uvY)
    this.add(c, n, upperColor, u, w)
    this.add(d, n, upperColor, uvX, w)
    this.face(k, k + 1, k + 2, k + 3)
  }
  tri(a: V, b: V, c: V, col: number, colB = col, colC = col) {
    const k = this.count,
      n = v().subVectors(b, a).cross(v().subVectors(c, a)).normalize()
    this.add(a, n, col, 0, 0)
    this.add(b, n, colB, 1, 0)
    this.add(c, n, colC, 0.5, 1)
    this.idx.push(k, k + 1, k + 2)
  }
  grid(
    nx: number,
    ny: number,
    fn: (u: number, w: number, x: number, y: number) => Vertex,
    color = 0xffffff,
    loop = false,
  ) {
    const k = this.count,
      step = nx + 1,
      verts: Vertex[] = []
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) verts.push(fn(i / nx, j / ny, i, j))
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const ix = j * step + i,
          a = verts[ix]
        let n = a.n
        if (!n) {
          const right = verts[i < nx ? ix + 1 : loop ? ix - nx + 1 : ix].p
          const left = verts[i > 0 ? ix - 1 : loop ? ix + nx - 1 : ix].p
          const above = verts[j < ny ? ix + step : ix].p
          const below = verts[j > 0 ? ix - step : ix].p
          n = v().subVectors(right, left).cross(v().subVectors(above, below)).normalize()
        }
        this.add(a.p, n, a.c ?? color, a.uv?.[0] ?? i / nx, a.uv?.[1] ?? j / ny)
        if (j < ny && i < nx) this.face(k + ix, k + ix + 1, k + ix + step + 1, k + ix + step)
      }
  }
  shape(
    src: T.BufferGeometry,
    p: V,
    sx: number,
    sy: number,
    sz: number,
    c: number,
    rotation: Rotation = 0,
    bottom = 1,
  ) {
    const k = this.count,
      r = orient(rotation),
      attrs = src.attributes,
      ps = attrs.position,
      ns = attrs.normal,
      uv = attrs.uv
    for (let j = 0; j < ps.count; j++) {
      tmp
        .set(ps.getX(j) * sx, ps.getY(j) * sy, ps.getZ(j) * sz)
        .applyQuaternion(r)
        .add(p)
      nrm
        .set(ns.getX(j) / sx, ns.getY(j) / sy, ns.getZ(j) / sz)
        .normalize()
        .applyQuaternion(r)
      this.add(
        tmp,
        nrm,
        bottom === 1 ? c : tint(c, lerp(bottom, 1, 0.5 + ps.getY(j) * 0.5)),
        uv.getX(j),
        uv.getY(j),
      )
    }
    if (src.index) for (const i of src.index.array) this.idx.push(k + i)
    else for (let i = 0; i < ps.count; i++) this.idx.push(k + i)
  }
  bake() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.norm, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.idx)
    g.computeBoundingSphere()
    return g
  }
}
const axis = v(),
  dx = v(),
  dz = v(),
  nor = v(),
  at = v()
export class Batch {
  buffers = new Map<Surface, Geo>()
  geo(m: Surface = 'flat') {
    let geo = this.buffers.get(m)
    if (!geo) {
      geo = new Geo()
      this.buffers.set(m, geo)
    }
    return geo
  }
  box(p: V, sx: number, sy: number, sz: number, c: number, m: Surface = 'flat', a: Rotation = 0) {
    this.geo(m).shape(unitCube, p, sx, sy, sz, c, a)
  }
  beam(a: V, b: V, w: number, h: number, c: number, m: Surface = 'flat') {
    const dir = v().subVectors(b, a),
      l = dir.length()
    if (l < 0.0001) return
    const yaw = Math.atan2(dir.x, dir.z),
      pitch = -Math.asin(dir.y / l)
    this.box(v().lerpVectors(a, b, 0.5), w, h, l, c, m, rot(pitch, yaw, 0))
  }
  oval(
    p: V,
    rx: number,
    ry: number,
    rz: number,
    c: number,
    m: Surface = 'flat',
    a: Rotation = 0,
    seg = 10,
    ao = 1,
  ) {
    if (!spheres.has(seg)) spheres.set(seg, new T.SphereGeometry(1, seg, Math.max(4, Math.ceil(seg * 0.64))))
    this.geo(m).shape(spheres.get(seg)!, p, rx, ry, rz, c, a, ao)
  }
  rod(
    a: V,
    b: V,
    r0: number,
    r1: number,
    color: number,
    m: Surface = 'flat',
    seg = 8,
    caps = true,
    c2 = color,
  ) {
    const g = this.geo(m),
      k = g.count
    axis.subVectors(b, a)
    const len = axis.length()
    if (len < 0.00001) return
    axis.multiplyScalar(1 / len)
    dx.crossVectors(Math.abs(axis.z) < 0.9 ? Z : X, axis).normalize()
    dz.crossVectors(axis, dx)
    for (let i = 0; i <= seg; i++) {
      const theta = (i * TAU) / seg,
        cc = cos(theta),
        ss = sin(theta)
      nor.copy(dx).multiplyScalar(cc).addScaledVector(dz, ss)
      at.copy(a).addScaledVector(nor, r0)
      nrm
        .copy(nor)
        .addScaledVector(axis, (r0 - r1) / len)
        .normalize()
      g.add(at, nrm, color, i / seg, 0)
      at.copy(b).addScaledVector(nor, r1)
      g.add(at, nrm, c2, i / seg, 1)
      if (i < seg) {
        const j = k + i * 2
        g.face(j, j + 2, j + 3, j + 1)
      }
    }
    if (!caps) return
    const j = g.count,
      down = nrm.copy(axis).negate()
    for (let i = 0; i < seg; i++) {
      const cc = cos((i * TAU) / seg),
        ss = sin((i * TAU) / seg)
      nor.copy(dx).multiplyScalar(cc).addScaledVector(dz, ss)
      g.add(at.copy(a).addScaledVector(nor, r0), down, color, 0.5 + 0.5 * cc, 0.5 + 0.5 * ss)
      g.add(at.copy(b).addScaledVector(nor, r1), axis, c2, 0.5 + 0.5 * cc, 0.5 + 0.5 * ss)
      if (i >= 2) g.idx.push(j, j + i * 2, j + i * 2 - 2, j + 1, j + i * 2 - 1, j + i * 2 + 1)
    }
  }
  col(
    x: number,
    y: number,
    z: number,
    h: number,
    r: number,
    c: number,
    m: Surface = 'flat',
    seg = 12,
    rt = r,
  ) {
    this.rod(v(x, y, z), v(x, y + h, z), r, rt, c, m, seg)
  }
  tube(path: V[], r: number, color: number, m: Surface = 'flat', seg = 6, end = r) {
    for (let i = 1; i < path.length; i++)
      this.rod(
        path[i - 1],
        path[i],
        lerp(r, end, (i - 1) / (path.length - 1)),
        lerp(r, end, i / (path.length - 1)),
        color,
        m,
        seg,
        false,
      )
  }
  // Revolve a radius / height profile. Optional oval section, with radius in z.
  lathe(p: V, profile: number[][], c: number, m: Surface = 'flat', seg = 18, a: Rotation = 0) {
    const r = orient(a),
      g = this.geo(m)
    g.grid(
      seg,
      profile.length - 1,
      (u, _w, _i, j) => {
        const [y, rad, rz = rad, x0 = 0, z0 = 0, mul = 1] = profile[j]
        return {
          p: v(x0 + rad * sin(u * TAU), y, z0 + rz * cos(u * TAU))
            .applyQuaternion(r)
            .add(p),
          c: mul === 1 ? c : tint(c, mul),
        }
      },
      c,
      true,
    )
  }
  ring(p: V, r: number, tube: number, c: number, m: Surface = 'gold', a: Rotation = 0, seg = 18) {
    const rotQ = orient(a)
    this.geo(m).grid(
      seg,
      5,
      (u, w) => {
        const dist = r + tube * cos(TAU * w)
        return {
          p: v(sin(TAU * u) * dist, tube * sin(TAU * w), cos(TAU * u) * dist)
            .applyQuaternion(rotQ)
            .add(p),
        }
      },
      c,
      true,
    )
  }
  trim(surfaces: Surface[], test: (x: number, y: number, z: number) => boolean) {
    for (const m of surfaces) {
      const buffer = this.buffers.get(m)
      if (!buffer) continue
      const { pos, idx } = buffer,
        stride = m === 'leaf' ? 6 : 3
      const clipped = new Uint8Array(buffer.count)
      for (let i = 0; i < buffer.count; i++) {
        const off = i * 3
        if (test(pos[off], pos[off + 1], pos[off + 2])) clipped[i] = 1
      }
      for (const [start, end] of buffer.solids)
        if (clipped.subarray(start, end).includes(1)) clipped.fill(1, start, end)
      let write = 0
      for (let i = 0; i < idx.length; i += stride) {
        let keep = true
        for (let j = 0; j < stride; j++)
          if (clipped[idx[i + j]]) {
            keep = false
            break
          }
        // Hanging vines can span an entire gallery, with their upper
        // vertices above the ceiling and the lower pair below its floor.
        if (keep && m === 'leaf') {
          const lo = idx[i] * 3,
            hi = idx[i + 2] * 3
          const slices = Math.ceil(Math.abs(pos[hi + 1] - pos[lo + 1]) / 2.25)
          for (let k = 1; k < slices && keep; k++) {
            const t = k / slices
            keep = !test(
              lerp(pos[lo], pos[hi], t),
              lerp(pos[lo + 1], pos[hi + 1], t),
              lerp(pos[lo + 2], pos[hi + 2], t),
            )
          }
        }
        if (keep) for (let j = 0; j < stride; j++) idx[write++] = idx[i + j]
      }
      idx.length = write
    }
  }
  finish(materials: Materials, parent: T.Object3D, shadow: 0 | 1 | 2 = 1, label = '') {
    for (const [m, g] of this.buffers) {
      if (!g.count) continue
      const mesh = new T.Mesh(g.bake(), materials[m])
      mesh.name = label + ' ' + m
      // Thin rails and branches already fade out in the surface shader.
      mesh.userData.cameraSolid =
        m === 'cliff' ||
        m === 'moss' ||
        m === 'stone' ||
        m === 'wall' ||
        m === 'window' ||
        m === 'flat' ||
        m === 'paving'
      if (shadow && m !== 'light' && m !== 'pane' && m !== 'mist' && m !== 'print' && m !== 'ink')
        mesh.layers.enable(m === 'leaf' ? 3 : shadow)
      if (m === 'pane') mesh.renderOrder = 2
      parent.add(mesh)
    }
    this.buffers.clear()
  }
}
