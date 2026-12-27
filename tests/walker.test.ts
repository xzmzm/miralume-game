import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Paths } from '../src/layout.ts'
import type { Painter } from '../src/render.ts'
import { REEF, RIDGE } from '../src/trails.ts'
import { Walker } from '../src/walker.ts'

const paths = new Paths()
function traveler(seed = 0) {
  const w = new Walker({ scene: new T.Scene(), materials: {} } as Painter, seed)
  w.root.position.set(-11.4, paths.height(-11.4, 0), 0)
  return w
}

// Read the final pose, including the pelvis and the entire chain down to
// each boot. Joint rotations alone don't tell us where the foot lands.
function legs(w: Walker) {
  const local = (joint: T.Group, z = 0) => w.root.worldToLocal(joint.localToWorld(new T.Vector3(0, 0, z)))
  return w.limbs.map(({ knee, shoe }) => {
    const ankle = local(shoe)
    const toe = local(shoe, 1).sub(ankle)
    return { ankle, knee: local(knee), yaw: Math.atan2(toe.x, toe.z), bend: knee.rotation.x }
  })
}

test('legs stay close and toes point forward through a full walk, jog and sprint', () => {
  for (const speed of [2.19, 3.2, 4.08, 5.18]) {
    const w = traveler()
    w.root.rotation.y = 1.3
    for (let i = 0; i < 120; i++) w.pose(i / 60, 1 / 60, speed / 60, paths)
    let spacing = 0
    for (let i = 0; i < 120; i++) {
      const distance = w.stride / 120
      w.pose(2 + (i * distance) / speed, distance / speed, distance, paths)
      const [a, b] = legs(w)
      const gap = b.ankle.x - a.ankle.x
      assert.ok(gap > 0.09 && gap < 0.18)
      assert.ok(b.knee.x - a.knee.x > 0.12 && b.knee.x - a.knee.x < 0.2)
      for (const foot of [a, b]) {
        assert.ok(Math.abs(foot.yaw) < 0.035)
        assert.ok(foot.bend > 0.1 && foot.bend < 2.2)
      }
      spacing += gap
    }
    assert.ok(spacing / 120 < 0.16)
  }
})

test('a flat boot stays planted in world space as the body moves over it', () => {
  for (const seed of [0, 6]) {
    const w = traveler(seed)
    w.cycle = 0
    w.moving = 1
    w.root.rotation.y = Math.PI
    w.pose(0, 0, 0, paths)
    const distance = w.stride / 100
    let planted: T.Vector3 | undefined
    for (let i = 1; i <= 28; i++) {
      w.root.position.z -= distance
      w.pose(i / 120, 1 / 120, distance, paths)
      if (i < 12) continue
      const heel = w.limbs[1].shoe.localToWorld(new T.Vector3(0, -0.107, -0.023))
      planted ??= heel
      assert.ok(Math.abs(heel.y - w.root.position.y) < 0.001)
      assert.ok(heel.distanceTo(planted) < 0.001)
    }
  }
})

test('standing up and stopping return to a close stance without residual boot twist', () => {
  const w = traveler()
  for (let i = 0; i < 75; i++) w.pose(i / 60, 1 / 60, 5.18 / 60, paths)
  w.seated = true
  w.pose(2, 1 / 60, 0, paths)
  for (const limb of w.limbs) assert.ok(limb.thigh.rotation.x < -1.4)
  w.seated = false
  for (let i = 0; i < 80; i++) w.pose(3 + i / 60, 1 / 60, 0, paths)
  const [a, b] = legs(w)
  const width = b.ankle.x - a.ankle.x
  assert.ok(width > 0.162 && width < 0.175)
  assert.ok(Math.abs(a.yaw) < 0.03 && Math.abs(b.yaw) < 0.03)
  assert.ok(b.knee.x - a.knee.x < 0.19)
})

test('boots clear intermediate steps smoothly on the summit and underwater stairs', () => {
  for (const [x, s, layer] of [
    [-16.85, 77, RIDGE],
    [-16.85, 83.9, RIDGE],
    [-30.65, 7.5, REEF],
    [16.1, 27.25, 0],
  ] as const) {
    for (const dir of [-1, 1]) {
      const w = traveler()
      w.root.rotation.y = dir === 1 ? Math.PI : 0
      w.moving = 1
      const previous = [0, 0]
      for (let i = 0; i < 180; i++) {
        const at = s + (dir === 1 ? i : 180 - i) * 0.013
        w.root.position.set(x, paths.height(x, at, false, layer), -at)
        w.pose(i / 160, 1 / 160, 0.013, paths, 0, 0, layer)
        w.limbs.forEach(({ shoe }, k) => {
          const height = shoe.getWorldPosition(new T.Vector3()).y
          if (i) assert.ok(Math.abs(height - previous[k]) < 0.05, `ankle jumped at ${x}, ${at}`)
          previous[k] = height
        })
      }
    }
  }
})
