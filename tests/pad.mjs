// Play the packaged game with a simulated standard controller at the size of
// a handheld screen. Run on a virtual clock, like the main playtest.
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'

const target = new URL(process.env.MIRALUME_PLAY_URL || '../dist/Miralume.html', import.meta.url)
target.searchParams.set('inspect', '')
const folder = process.env.MIRALUME_SCREENSHOTS
if (folder) await mkdir(folder, { recursive: true })
const browser = await chromium.launch({ headless: true, channel: process.env.CHROME_CHANNEL || 'chrome' })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: 'en-US' })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()))
  await page.addInitScript(() => {
    window.pad = {
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    }
    navigator.getGamepads = () => [null, window.pad]
  })
  await page.goto(target.href)
  await page.waitForFunction(() => window.ready, null, { timeout: 50000 })
  await page.locator('#loading').waitFor({ state: 'hidden' })
  await page.evaluate(() => freeze())
  const shot = async (name) => {
    if (folder) await page.screenshot({ path: join(folder, 'pad-' + name + '.jpg'), quality: 88 })
  }
  // Hold sticks as [lx, ly, rx, ry] and buttons for a number of frames, then let go.
  const hold = (axes, buttons = [], frames = 1) =>
    page.evaluate(
      ([axes, buttons, frames]) => {
        const set = (axes, held) => {
          pad.axes = axes
          pad.buttons.forEach((b, i) => (b.pressed = held.includes(i)))
        }
        set(axes, buttons)
        for (let i = 0; i < frames; i++) step(0.025, false)
        set([0, 0, 0, 0], [])
        step(0.025)
      },
      [axes, buttons, frames],
    )
  const press = (button) => hold([0, 0, 0, 0], [button])
  const get = () =>
    page.evaluate(() => ({
      mode: ui.mode,
      s: player.s,
      x: player.x,
      yaw: player.desiredYaw,
      pitch: player.desiredPitch,
      range: player.cameraRange,
      input: document.documentElement.dataset.input,
      focus: document.activeElement?.dataset?.dest || document.activeElement?.className,
      light: g.clockMode,
      running: player.running,
    }))
  const reset = () => page.evaluate(() => ui.action('return'))

  assert.equal((await get()).input, undefined)
  assert.ok(await page.locator('#hints .keyOnly').filter({ hasText: 'Toggle run' }).isVisible())
  const start = await get()
  await hold([0.1, -0.1, 0.1, 0], [], 20)
  assert.equal((await get()).s, start.s, 'stick drift must not move the traveler')
  assert.equal((await get()).input, undefined)

  // Tilt sets the pace, R2 runs and a click of the left stick latches the run.
  const distance = async (axes, buttons) => {
    await reset()
    const from = await get()
    await hold(axes, buttons, 60)
    const to = await get()
    return Math.hypot(to.x - from.x, to.s - from.s)
  }
  const slow = await distance([0, -0.5, 0, 0], [])
  const walk = await distance([0, -1, 0, 0], [])
  const run = await distance([0, -1, 0, 0], [7])
  assert.ok(slow > 0.4 && walk > slow * 1.5 && run > walk * 1.7, JSON.stringify({ slow, walk, run }))
  assert.ok((await distance([0, -1, 0, 0], [10])) > walk * 1.7, 'L3 latch')
  assert.equal((await get()).running, false, 'the latch ends with the walk')
  await reset()
  await hold([0, 0, 0, 0], [], 2)
  await hold([0, -1, 0, 0], [], 4)
  assert.equal((await get()).input, 'pad')
  assert.ok(await page.locator('#hints .padOnly').filter({ hasText: 'Run' }).isVisible())
  assert.ok(await page.locator('#hints .keyOnly').filter({ hasText: 'Toggle run' }).isHidden())
  await shot('walk')

  let before = await get()
  await hold([0, 0, 1, 0.6], [], 12)
  let after = await get()
  assert.ok(after.yaw > before.yaw + 0.3 && after.pitch > before.pitch + 0.05, 'right stick looks around')
  await hold([0, 0, 0, 0], [12], 20)
  assert.ok((await get()).range < after.range - 0.3, 'D-pad zoom')

  // Pause: open with Menu, move around, change the light and the voice volume.
  await press(9)
  after = await get()
  assert.equal(after.mode, 'pause')
  assert.equal(after.focus, 'primary')
  assert.ok(await page.locator('#padlist').isVisible())
  assert.ok(await page.locator('#keylist').isHidden())
  await shot('menu')
  const focusUntil = async (button, selector) => {
    for (let i = 0; i < 14; i++) {
      if (await page.evaluate((s) => document.activeElement.matches(s), selector)) return
      await press(button)
    }
    assert.fail('could not reach ' + selector)
  }
  await focusUntil(12, '#voiceVolume')
  const volume = await page.evaluate(() => ui.voiceVolume)
  await press(14)
  assert.equal(await page.evaluate(() => ui.voiceVolume), volume - 5)
  await focusUntil(12, '[data-light]')
  await focusUntil(15, '[data-light="2"]')
  await press(0)
  assert.equal((await get()).light, 2)
  await focusUntil(12, '[data-language]')
  await focusUntil(15, '[data-language="zh"]')
  await press(0)
  assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN')
  assert.ok(await page.evaluate(() => document.activeElement.matches('[data-language="zh"]')))
  await shot('menu-zh')
  await focusUntil(14, '[data-language="en"]')
  await press(0)
  before = await get()
  await hold([0, -1, 0, 0], [], 1)
  await press(1)
  after = await get()
  assert.equal(after.mode, 'walk')
  assert.equal(after.s, before.s, 'the stick must not walk behind a menu')

  // Every place on the map can be reached with the D-pad.
  await reset()
  await press(3)
  assert.equal((await get()).mode, 'map')
  await shot('map')
  const reached = await page.evaluate(() => {
    const tap = (b) => {
      pad.buttons[b].pressed = true
      step(0.025, false)
      pad.buttons[b].pressed = false
      step(0.025, false)
    }
    const all = [...document.querySelectorAll('#mapSheet .dest,#entries button,#rooms button')]
    const seen = new Set([document.activeElement]),
      queue = [document.activeElement]
    while (queue.length) {
      const from = queue.shift()
      for (const b of [12, 13, 14, 15]) {
        from.focus()
        tap(b)
        const to = document.activeElement
        if (!seen.has(to)) seen.add(to) && queue.push(to)
      }
    }
    return {
      missing: all.filter((n) => !seen.has(n)).map((n) => n.dataset.dest || n.dataset.note || n.dataset.room),
      total: all.length,
    }
  })
  assert.deepEqual(reached.missing, [], 'unreachable map pins')
  await page.evaluate(() => document.querySelector('.dest[data-dest="lirio"]').focus())
  await press(0)
  assert.equal((await get()).mode, 'walk')
  assert.equal(await page.evaluate(() => player.destination), 'Café Lirio')
  await press(1)
  assert.equal(await page.evaluate(() => player.route.length), 0, 'B stops a guided walk')
  await press(8)
  await page.evaluate(() => document.querySelector('.dest[data-dest="lirio"]').focus())
  await press(0)
  await page.evaluate(() => {
    for (let i = 0; player.route.length && i < 3600; i++) step(0.03, false)
    step(0.03)
  })
  assert.ok(await page.locator('#interact .pads').isVisible())
  await shot('prompt')
  await press(0)
  assert.equal((await get()).mode, 'message')
  await shot('talk')
  await press(0)
  assert.equal((await get()).mode, 'walk')

  // Photo mode: change the light and save.
  await press(2)
  assert.equal((await get()).mode, 'photo')
  before = await get()
  await press(2)
  assert.notEqual((await get()).light, before.light)
  await shot('photo')
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), press(0)])
  assert.match(download.suggestedFilename(), /\.png$/)
  await press(1)
  assert.equal((await get()).mode, 'walk')
  await press(11)
  assert.ok(await page.locator('#hud').isHidden())
  await press(1)
  assert.ok(await page.locator('#hud').isVisible())

  // Open a note from the map, arrive on foot and turn the telescope dial.
  await press(3)
  await page.locator('#entries [data-note="scope"]').focus()
  await press(0)
  await press(10)
  assert.equal(await page.evaluate(() => player.jogging), true)
  await page.evaluate(() => {
    for (let i = 0; player.route.length && i < 4500; i++) step(0.038, false)
    step(0.03)
  })
  assert.equal(await page.evaluate(() => player.nearby?.spot?.note?.id), 'scope')
  assert.equal(await page.evaluate(() => player.jogging), false)
  await press(0)
  assert.equal((await get()).mode, 'message')
  const lens = () => page.evaluate(() => g.uniforms.scope.value)
  assert.equal(await lens(), 1)
  for (const star of [2, 3, 1]) {
    await press(2)
    assert.equal(await lens(), star)
  }
  await shot('scope')
  await press(1)
  assert.equal((await get()).mode, 'walk')
  assert.equal(await lens(), 0)

  // Unplugging mid-walk must not leave the traveler walking.
  await page.evaluate(() => {
    pad.axes = [0, -1, 0, 0]
    step(0.025)
    pad.connected = false
    for (let i = 0; i < 40; i++) step(0.025, false)
  })
  assert.equal(await page.evaluate(() => player.moving), false)
  assert.equal((await get()).input, undefined)
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#keylist').isVisible())
  assert.deepEqual(errors, [])
  console.log('Controller playtest passed, ' + reached.total + ' map places reachable')
} finally {
  await browser.close()
}
