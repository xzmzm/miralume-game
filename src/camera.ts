import * as T from 'three'
import { v, type V } from './math.ts'

// The town's collision map describes walkable areas and interiors. A
// camera can also swing outside them, under a balcony or behind a crag.
// Keep a small index over the already baked, world-space scenery. Nearby
// triangles are generated together, so most groups miss the arm entirely.
const stride = 48 * 3
interface Solid {
  positions: T.BufferAttribute | T.InterleavedBufferAttribute
  indices: T.TypedArray
  bounds: T.Box3
  groups: T.Box3[]
}
export class CameraSweep {
  private solids: Solid[] = []
  private rays = [new T.Ray(), new T.Ray(), new T.Ray()]
  private a = v()
  private b = v()
  private c = v()
  private hit = v()
  private bounds = new T.Box3()
  constructor(scene: T.Scene) {
    // Props that move in local coordinates are never registered.
    const scenery = scene.children.flatMap((object) =>
      object.userData.worldSpace ? object.children : [object],
    )
    for (const mesh of scenery) {
      if (!(mesh instanceof T.Mesh) || !mesh.userData.cameraSolid) continue
      const geometry: T.BufferGeometry = mesh.geometry
      if (!geometry.index) continue
      const positions = geometry.getAttribute('position'),
        indices = geometry.index.array,
        bounds = new T.Box3(),
        groups = []
      for (let i = 0; i < indices.length; i += stride) {
        const box = new T.Box3()
        for (let j = i; j < i + stride && j < indices.length; j++)
          box.expandByPoint(this.a.fromBufferAttribute(positions, indices[j]))
        groups.push(box)
        bounds.union(box)
      }
      this.solids.push({ positions, indices, bounds, groups })
    }
  }
  // Return the unobstructed fraction of the arm. The existing camera
  // damping handles easing back out when the obstacle clears.
  limit(center: V, desired: V, fraction: number) {
    const { rays, bounds, a, b, c, hit } = this
    const ray = rays[0]
    ray.origin.copy(center)
    ray.direction.subVectors(desired, center)
    const length = ray.direction.length()
    if (length < 0.12) return fraction
    ray.direction.divideScalar(length)
    let distance = length * fraction
    bounds.makeEmpty().expandByPoint(center).expandByPoint(ray.at(distance, hit))
    // A single ray can pass through a thin opening in a parapet. Protect
    // both the forehead and shoulders when grazing a ledge.
    rays[1].copy(ray).origin.y += 0.19
    rays[2].copy(ray).origin.y -= 0.3
    bounds.min.y -= 0.3
    bounds.max.y += 0.19
    for (const solid of this.solids) {
      if (!bounds.intersectsBox(solid.bounds)) continue
      const { positions, indices, groups } = solid
      for (let i = 0; i < groups.length; i++) {
        if (!bounds.intersectsBox(groups[i]) || !rays.some((r) => r.intersectsBox(groups[i]))) continue
        for (let j = i * stride; j < (i + 1) * stride && j < indices.length; j += 3) {
          a.fromBufferAttribute(positions, indices[j])
          b.fromBufferAttribute(positions, indices[j + 1])
          c.fromBufferAttribute(positions, indices[j + 2])
          for (const r of rays)
            if (r.intersectTriangle(a, b, c, false, hit))
              distance = Math.min(distance, Math.max(0.1, hit.distanceTo(r.origin) - 0.19))
        }
      }
    }
    return distance / length
  }
}
