import test from 'node:test'
import assert from 'node:assert/strict'
import { neighbor, readPads, stick, type PadLike } from '../src/gamepad.ts'

const pad = (axes: number[], held: number[] = [], mapping = 'standard'): PadLike => ({
  connected: true,
  mapping,
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: held.includes(i), value: +held.includes(i) })),
})

test('stick drift is ignored and tilt controls the pace', () => {
  assert.deepEqual(stick(0.1, -0.1), { x: 0, y: 0 })
  assert.deepEqual(stick(undefined, undefined), { x: 0, y: 0 })
  const half = stick(0, -0.5)
  assert.ok(half.y < -0.3 && half.y > -0.6)
  assert.ok(Math.abs(stick(0, -1).y + 1) < 1e-9)
  const diagonal = stick(1, 1)
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 1) < 1e-9)
})

test('several controllers act as one', () => {
  assert.equal(readPads([]), undefined)
  assert.equal(readPads([null, { ...pad([]), connected: false }]), undefined)
  const state = readPads([pad([0, 0, 0, 0], [0]), null, pad([0, -1, 1, 0], [7])])!
  assert.ok(Math.abs(state.left.y + 1) < 1e-9 && Math.abs(state.right.x - 1) < 1e-9)
  assert.deepEqual([...state.down].sort(), [0, 7])
  // An unknown device must not steer while a standard controller is connected.
  assert.equal(readPads([pad([1, 1], [3], ''), pad([0, 0, 0, 0])])!.down.size, 0)
  assert.equal(readPads([pad([0, 0], [3], '')])!.down.size, 1)
})

test('menu focus moves in the pressed direction', () => {
  const box = (x: number, y: number, w = 20) => ({ left: x, right: x + w, top: y, bottom: y + 10 })
  const items = [box(30, 0), box(60, 0), box(0, 40, 100), box(32, 80)]
  assert.equal(neighbor(box(0, 0), items, 'right'), 0)
  assert.equal(neighbor(box(0, 0), items, 'down'), 2)
  assert.equal(neighbor(box(32, 120), items, 'up'), 3)
  assert.equal(neighbor(box(0, 0), items, 'left'), -1)
})
