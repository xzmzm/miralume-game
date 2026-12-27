import type { Interface } from './ui.ts'
import { hypot, max, min } from './math.ts'

// Button and axis order of the W3C "standard" gamepad mapping.
const A = 0,
  B = 1,
  X = 2,
  Y = 3,
  RB = 5,
  RT = 7,
  VIEW = 8,
  MENU = 9,
  L3 = 10,
  R3 = 11,
  UP = 12,
  DOWN = 13,
  LEFT = 14,
  RIGHT = 15
const deadzone = 0.16

export type PadLike = {
  connected: boolean
  mapping: string
  axes: readonly number[]
  buttons: readonly { pressed: boolean; value: number }[]
}
export type Point2 = { x: number; y: number }
export type PadState = { left: Point2; right: Point2; down: Set<number> }
export type Direction = 'up' | 'down' | 'left' | 'right'
export type Box = { left: number; right: number; top: number; bottom: number }

// A radial deadzone keeps diagonals smooth. Rescale so that slow walking
// starts at zero, and full tilt is reached just before the physical rim.
export function stick(x = 0, y = 0): Point2 {
  const d = hypot(x, y)
  if (!(d > deadzone)) return { x: 0, y: 0 }
  const reach = min(1, (d - deadzone) / (0.95 - deadzone)) / d
  return { x: x * reach, y: y * reach }
}

// Handhelds can expose a virtual pad beside the built-in one. Combine every
// standard pad so it does not matter which of them reports the input.
export function readPads(pads: readonly (PadLike | null)[]): PadState | undefined {
  const connected = pads.filter((p): p is PadLike => !!p?.connected)
  const standard = connected.filter((p) => p.mapping === 'standard')
  const active = standard.length ? standard : connected.slice(0, 1)
  if (!active.length) return
  const state: PadState = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 }, down: new Set() }
  for (const pad of active) {
    const left = stick(pad.axes[0], pad.axes[1])
    const right = stick(pad.axes[2], pad.axes[3])
    if (hypot(left.x, left.y) > hypot(state.left.x, state.left.y)) state.left = left
    if (hypot(right.x, right.y) > hypot(state.right.x, state.right.y)) state.right = right
    pad.buttons.forEach((b, i) => {
      if (b.pressed || b.value > 0.4) state.down.add(i)
    })
  }
  return state
}

// Pick the closest item in a direction. Items in line with the current one
// win over nearer items off to the side.
export function neighbor(from: Box, items: readonly Box[], direction: Direction) {
  const vertical = direction === 'up' || direction === 'down'
  const sign = direction === 'up' || direction === 'left' ? -1 : 1
  const middle = (b: Box, y: boolean) => (y ? b.top + b.bottom : b.left + b.right) / 2
  let best = -1,
    lowest = Infinity
  items.forEach((b, i) => {
    const ahead = (middle(b, vertical) - middle(from, vertical)) * sign
    if (ahead < 4) return
    const gap = vertical
      ? max(0, b.left - from.right, from.left - b.right)
      : max(0, b.top - from.bottom, from.top - b.bottom)
    const offset = Math.abs(middle(b, !vertical) - middle(from, !vertical))
    const score = ahead + gap * 3 + offset * 0.2
    if (score < lowest) {
      lowest = score
      best = i
    }
  })
  return best
}

export class Controller {
  ui: Interface
  private previous = new Set<number>()
  private connected = false
  private runLatch = false
  private direction?: Direction
  private repeat = 0
  constructor(ui: Interface) {
    this.ui = ui
    const keyboard = () => this.prompts(false)
    addEventListener('keydown', keyboard, true)
    addEventListener('pointerdown', keyboard, true)
  }
  // Show button prompts for whichever device was used last.
  private prompts(pad: boolean) {
    const root = document.documentElement
    if ((root.dataset.input === 'pad') === pad) return
    if (pad) root.dataset.input = 'pad'
    else delete root.dataset.input
  }
  private release() {
    const p = this.ui.player
    p.stick = { x: 0, y: 0 }
    p.padRun = this.runLatch = this.connected = false
    this.previous.clear()
    this.direction = undefined
    this.prompts(false)
  }
  poll(dt: number) {
    const state = navigator.getGamepads ? readPads(navigator.getGamepads()) : undefined
    if (!state) {
      if (this.connected) this.release()
      return
    }
    this.connected = true
    const ui = this.ui,
      p = ui.player
    const { left, right, down } = state
    const pressed = [...down].filter((b) => !this.previous.has(b))
    this.previous = down
    const moved = left.x || left.y || right.x || right.y
    if (moved || pressed.length) this.prompts(true)
    if (pressed.length && !ui.sound.active) ui.sound.begin()
    for (const button of pressed) this.press(button)

    const direction = this.heading(state)
    const menu = ui.mode === 'pause' || ui.mode === 'map' || ui.mode === 'message'
    if (menu) this.navigate(direction, dt)
    else {
      // Remember a held direction so that opening a menu does not move focus.
      this.direction = direction
      this.repeat = 0.42
      if (right.x || right.y) {
        // Ease in for small corrections, with a quick turn at full tilt.
        const curve = 0.35 + 0.65 * hypot(right.x, right.y)
        p.look(right.x * curve * dt * 2.7, right.y * curve * dt * 1.7)
        ui.interacted = true
      }
      const zoom = (down.has(DOWN) ? 1 : 0) - (down.has(UP) ? 1 : 0)
      if (zoom) {
        p.zoom(zoom * dt * 1150)
        ui.syncZoom()
      }
    }
    // The touch joystick shares this vector. Leave it alone while a finger
    // is on it, and leave a paused or talking traveler standing still.
    if (ui.joystick === -1) p.stick = menu ? { x: 0, y: 0 } : left
    if (!left.x && !left.y) this.runLatch = false
    p.padRun = !menu && (this.runLatch || down.has(RT) || down.has(RB))
  }
  private heading({ left, down }: PadState): Direction | undefined {
    if (down.has(UP)) return 'up'
    if (down.has(DOWN)) return 'down'
    if (down.has(LEFT)) return 'left'
    if (down.has(RIGHT)) return 'right'
    if (hypot(left.x, left.y) < 0.5) return
    if (Math.abs(left.x) > Math.abs(left.y)) return left.x < 0 ? 'left' : 'right'
    return left.y < 0 ? 'up' : 'down'
  }
  private press(button: number) {
    const ui = this.ui,
      p = ui.player,
      mode = ui.mode
    if (button === MENU) ui.change(mode === 'walk' ? 'pause' : 'walk')
    else if (button === B) {
      if (mode !== 'walk') ui.change('walk')
      else if (ui.hidden) ui.toggleHidden()
      else if (p.route.length) p.stop()
      else if (p.seat) p.stand()
    } else if (button === A) {
      if (mode === 'walk') ui.interact()
      else if (mode === 'photo') ui.savePhoto()
      else this.activate()
    } else if (mode === 'message') {
      if (button === X) ui.action('dial')
      return
    } else if (button === VIEW || (button === Y && mode !== 'photo')) ui.action('map')
    else if (button === X) ui.action(mode === 'photo' ? 'lightNext' : 'photo')
    else if (button === L3 && mode === 'walk') {
      if (p.route.length) ui.action('pace')
      else this.runLatch = !this.runLatch
    } else if (button === R3 && mode === 'walk') ui.toggleHidden()
    if (ui.mode !== mode) this.focusFirst()
  }
  private focused() {
    const node = document.activeElement as HTMLElement
    return this.ui.focusable().includes(node) ? node : undefined
  }
  private focusFirst() {
    if (!this.ui.paused || this.focused()) return
    const panel = document.getElementById('panel')!
    const first = panel.querySelector<HTMLElement>(this.ui.mode === 'map' ? '.dest' : '.primary')
    first?.focus({ preventScroll: this.ui.mode === 'map' })
  }
  private activate() {
    const node = this.focused()
    if (!node) this.focusFirst()
    else if (node.dataset.dest) this.ui.go(node.dataset.dest)
    else if (!(node instanceof HTMLInputElement)) node.click()
  }
  private navigate(direction: Direction | undefined, dt: number) {
    if (direction !== this.direction) this.repeat = 0.42
    else if (direction) {
      this.repeat -= dt
      if (this.repeat > 0) return
      this.repeat = 0.13
    }
    this.direction = direction
    if (!direction) return
    const node = this.focused()
    if (!node) {
      this.focusFirst()
      return
    }
    if (node instanceof HTMLInputElement && (direction === 'left' || direction === 'right')) {
      if (direction === 'left') node.stepDown()
      else node.stepUp()
      node.dispatchEvent(new Event('input', { bubbles: true }))
      return
    }
    const items = this.ui.focusable().filter((n) => n !== node)
    const next = neighbor(
      node.getBoundingClientRect(),
      items.map((n) => n.getBoundingClientRect()),
      direction,
    )
    items[next]?.focus()
  }
}
