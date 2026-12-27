// Test the packaged HTML or an explicit web build in a fresh browser profile.
// Walks run on a virtual clock, playback uses the browser's own audio clock.
import { chromium, firefox, webkit } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { dialogue, subtitle, takes } from '../src/dialogue.ts'

const target = new URL(process.env.MIRALUME_PLAY_URL || '../dist/Miralume.html', import.meta.url)
target.searchParams.set('inspect', '')
const folder = process.env.MIRALUME_SCREENSHOTS
if (folder) await mkdir(folder, { recursive: true })
const engines = { chromium, webkit, firefox }
const engine = process.env.BROWSER_ENGINE || 'chromium'
const browser = await engines[engine].launch({
  headless: true,
  ...(engine === 'chromium' ? { channel: process.env.CHROME_CHANNEL || 'chrome' } : {}),
})
const errors = [],
  outside = [],
  requests = []
function observe(page) {
  page.on('response', (response) => {
    if (response.status() >= 400) console.error('HTTP', response.status(), new URL(response.url()).pathname)
  })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (
      msg.type() === 'error' ||
      /GL_INVALID|INVALID_OPERATION|incomplete framebuffer|shader error/i.test(msg.text())
    ) {
      errors.push(msg.text().slice(0, 1250))
      console.error(errors.at(-1))
    }
  })
  page.on('request', (req) => {
    if (!/^https?:/.test(req.url())) return
    const url = new URL(req.url())
    requests.push(url.pathname)
    if (url.origin !== target.origin) outside.push(req.url())
  })
}
async function shot(page, name) {
  if (!folder) return
  await page.waitForTimeout(220)
  await page.screenshot({ path: join(folder, engine + '-' + name + '.jpg'), quality: 91 })
}
async function ready(page) {
  observe(page)
  await page.goto(target.href)
  await page.waitForFunction(
    () => window.ready || document.querySelector('#loadError')?.textContent,
    undefined,
    { timeout: 50000 },
  )
  assert.equal(await page.locator('#loadError').textContent(), '')
  await page.locator('#loading').waitFor({ state: 'hidden' })
}
async function checkLanguage(page, lang) {
  const control = page.locator('#tools [data-action="language"]')
  const en = lang === 'en'
  assert.equal(await page.locator('html').getAttribute('lang'), en ? 'en' : 'zh-CN')
  assert.equal(await control.textContent(), en ? 'EN' : '中')
  assert.match(await control.getAttribute('data-tip'), en ? /简体中文/ : /English/)
  assert.equal((await page.locator('#dialogueLanguage').textContent()).trim(), en ? 'English' : '中文')
}
async function checkFullscreen(page, touch = false) {
  const tool = page.locator('#tools [data-action="fullscreen"]')
  const menu = page.locator('#fullscreen')
  const zh = (await page.locator('html').getAttribute('lang')) === 'zh-CN'
  const toggle = () => (touch ? tool.tap() : tool.click())
  async function check(active, label) {
    await page
      .locator(`#tools [data-action="fullscreen"][aria-pressed="${active}"]`)
      .waitFor({ timeout: 5000 })
    assert.equal(await tool.getAttribute('aria-label'), label)
    assert.equal(await tool.getAttribute('data-tip'), label + ' · F')
    assert.equal(await menu.textContent(), label)
    assert.equal(
      await page.evaluate(
        () => (document.fullscreenElement || document.webkitFullscreenElement) === document.documentElement,
      ),
      active,
    )
  }
  const label = zh ? '全屏' : 'Full screen'
  const exit = zh ? '退出全屏' : 'Exit full screen'
  await check(false, label)
  const enter = await tool.locator('path').getAttribute('d')
  await toggle()
  // Headless browsers can reject a trusted click even when fullscreenEnabled is true.
  await page.waitForFunction(
    () =>
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      !document.getElementById('notice').hidden,
    null,
    { timeout: 5000 },
  )
  if (await page.locator('#notice').isVisible()) {
    assert.equal(
      await page.locator('#notice').textContent(),
      zh ? '当前无法进入全屏模式。' : 'Full screen is unavailable here.',
    )
  } else {
    await check(true, exit)
    assert.notEqual(await tool.locator('path').getAttribute('d'), enter)
    await toggle()
    await check(false, label)
    if (!touch) {
      await page.keyboard.press('f')
      await check(true, exit)
      await page.evaluate(() => document.exitFullscreen())
    }
  }
  await check(false, label)
  assert.equal(await tool.locator('path').getAttribute('d'), enter)
  assert.equal(await page.evaluate(() => ui.mode), 'walk')
}
async function checkContinue(page) {
  assert.deepEqual(
    await page.locator('#continue').evaluate((button) => {
      const css = getComputedStyle(button)
      return [document.activeElement === button, css.outlineStyle, css.borderTopWidth]
    }),
    [true, 'none', '0px'],
  )
}
async function checkSoundOnLoad(page) {
  // A browser may withhold playback until it has a trusted gesture. The
  // game must still try, and a browser restriction must never save a mute.
  const state = await page.evaluate(() => ({
    enabled: sound.enabled,
    attempted: !!sound.ctx,
    playing: sound.active,
    hint: !document.querySelector('#soundHint').hidden,
  }))
  assert.equal(state.enabled, true)
  assert.equal(state.attempted, true)
  assert.equal(state.hint, !state.playing)
  if (state.playing) await page.waitForFunction(() => sound.ctx.currentTime > 0)
  console.log('Initial audio', state.playing ? 'playing' : 'awaiting gesture')
}
async function checkTouchSound(page) {
  const button = page.locator('#tools [data-action="audio"]')
  const hint = page.locator('#soundHint')
  // The audio thread can change state just before the browser sends the
  // statechange event that updates the controls.
  const speakerState = (pressed) =>
    page.locator(`#tools [data-action="audio"][aria-pressed="${pressed}"]`).waitFor({ timeout: 5000 })
  const heard = async () => {
    await page.waitForFunction(() => sound.active && sound.ctx.currentTime > 0, null, { timeout: 8000 })
    await speakerState(true)
    assert.ok(await hint.isHidden())
  }
  const paused = async () => {
    await page.waitForFunction(() => sound.ctx.state === 'suspended', null, { timeout: 5000 })
    await speakerState(false)
  }
  await heard()
  // Check samples at the shared output, not just the user's saved preference.
  await page.evaluate(() => {
    window.meter = sound.ctx.createAnalyser()
    sound.master.connect(window.meter)
  })
  await page.waitForFunction(
    () => {
      const samples = new Float32Array(meter.fftSize)
      meter.getFloatTimeDomainData(samples)
      return samples.some((sample) => Math.abs(sample) > 0.001)
    },
    null,
    { timeout: 8000 },
  )
  await page.evaluate(() => sound.master.disconnect(meter))
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  await paused()
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')))
  await heard()
  // Restart a suspended context with a single tap. The same tap must not
  // turn audio off again in the click handler.
  await page.evaluate(() => sound.ctx.suspend())
  await paused()
  assert.equal(await hint.textContent(), 'Tap for sound')
  await hint.tap()
  await heard()
  await page.evaluate(() => sound.ctx.suspend())
  await paused()
  await button.tap()
  await heard()
  await button.tap()
  await paused()
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')))
  assert.equal(await page.evaluate(() => sound.enabled), false)
  assert.ok(await hint.isHidden(), 'a deliberate mute must not prompt for sound')
  await button.tap()
  await heard()
  console.log('Touch audio, output signal, app resume, speaker retry and mute passed')
}
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 820 },
    acceptDownloads: true,
    locale: 'en-US',
  })
  await ready(page)
  await checkSoundOnLoad(page)
  await checkLanguage(page, 'en')
  assert.ok(!requests.some((name) => /\.(mp3|wasm)$/.test(name)), 'audio should be loaded on demand')
  assert.equal(await page.locator('[data-language=system]').getAttribute('aria-pressed'), 'true')
  await shot(page, 'opening')
  console.log(
    engine,
    await page.evaluate(() => [g.width, g.height, g.frame, g.calls, g.triangles, player.district]),
  )
  assert.equal(await page.locator('#district').textContent(), 'Lirio Terrace')
  await page.evaluate(() => freeze())
  const advance = (frames) =>
    page.evaluate((n) => {
      for (let f = 0; f < n - 1; f++) step(0.025, false)
      step(0.025)
    }, frames)
  const state = () =>
    page.evaluate(() => ({
      mode: ui.mode,
      near: player.nearby?.label,
      zone: player.district,
      s: player.s,
      x: player.x,
      steps: player.steps,
      cam: player.yaw,
      running: player.running,
      cruise: fleet.riding,
      seat: !!player.seat,
      light: g.clockMode,
      quality: g.quality,
      trip: player.route.length,
      found: ui.seen.size,
      visible: person.root.visible,
      muted: !sound.enabled,
    }))
  const key = (k) => page.keyboard.press(k)
  const speaking = async (speaker, language, take = 0) => {
    await page.waitForFunction(() => ['playing', 'failed'].includes(sound.speech?.state), null, {
      timeout: 5000,
    })
    assert.equal(await page.evaluate(() => sound.speech.state), 'playing')
    const line = { speaker, language, take }
    assert.deepEqual(await page.evaluate(() => ui.line), line)
    assert.equal(await page.locator('#what').textContent(), subtitle(line))
  }
  await page.keyboard.down('w')
  await advance(75)
  await page.keyboard.up('w')
  assert.ok((await state()).s > 3.3)
  // The second keydown is an OS repeat. Neither it nor keyup changes the latch.
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.up('ShiftLeft')
  assert.equal((await state()).running, true)
  assert.equal(await page.locator('#run').getAttribute('aria-pressed'), 'true')
  await page.keyboard.down('w')
  await advance(60)
  await page.keyboard.up('w')
  assert.ok((await state()).s > 9.1, 'a tap before moving should run the whole way')
  await advance(12)
  await key('m')
  await key('ShiftRight')
  await key('m')
  assert.equal((await state()).running, true, 'stopping and Shift in the map preserve the selected pace')
  await key('ShiftRight')
  assert.equal((await state()).running, false)
  assert.equal(await page.locator('#run').getAttribute('aria-pressed'), 'false')
  const oldYaw = (await state()).cam
  await page.mouse.move(760, 430)
  await page.mouse.down()
  await page.mouse.move(494, 404, { steps: 6 })
  await page.mouse.up()
  await advance(36)
  assert.ok(Math.abs((await state()).cam - oldYaw) > 0.45)
  // One click captures the mouse, and the next one shows the cursor again.
  // Headless browsers refuse pointer lock because their window has no focus,
  // so stand in for the browser's side of it. The mouse events are real.
  await page.evaluate(() => {
    let locked = null
    const set = (node) => {
      locked = node
      setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')))
    }
    Object.defineProperty(document, 'pointerLockElement', { get: () => locked })
    ui.canvas.requestPointerLock = async () => set(ui.canvas)
    document.exitPointerLock = () => set(null)
  })
  const looking = async (on) => {
    await page.waitForFunction(
      (on) => ui.looking === on && (document.pointerLockElement === ui.canvas) === on,
      on,
      { timeout: 5000 },
    )
    assert.equal(await page.locator('#hints .lookOn').isVisible(), on)
    assert.equal(await page.locator('#hints .lookOff').isVisible(), !on)
  }
  await looking(false)
  await page.mouse.click(680, 400)
  await looking(true)
  assert.equal((await state()).trip, 0, 'a left click should not start a walk')
  const lookYaw = await page.evaluate(() => player.desiredYaw)
  await page.mouse.move(880, 400, { steps: 5 })
  assert.ok((await page.evaluate(() => player.desiredYaw)) > lookYaw + 0.4, 'look without a button held')
  await page.mouse.click(880, 400)
  await looking(false)
  const freeYaw = await page.evaluate(() => player.desiredYaw)
  await page.mouse.move(680, 400, { steps: 5 })
  assert.equal(await page.evaluate(() => player.desiredYaw), freeYaw, 'a free cursor leaves the view alone')
  // Panels need the cursor.
  await page.mouse.click(680, 400)
  await looking(true)
  await key('m')
  await page.waitForFunction(() => !ui.looking && !document.pointerLockElement)
  await key('m')
  await key('Escape')
  assert.equal((await state()).mode, 'pause')
  await page.locator('[data-action="return"]').click()
  await advance(70)
  await page.mouse.click(520, 563, { button: 'right' })
  await advance(15)
  assert.ok((await state()).trip > 0 || Math.abs((await state()).s - 0.21) > 0.28, 'right-click to move')
  await page.evaluate(() => player.stop())
  await key('n')
  assert.equal((await state()).muted, true)
  await key('n')
  await key('Escape')
  await shot(page, 'menu')
  for (const mode of [1, 2, 0]) {
    await page.locator('[data-light="' + mode + '"]').click()
    await page.locator('[data-quality="' + mode + '"]').click()
    await advance(1)
    assert.equal((await state()).light, mode)
    assert.equal((await state()).quality, mode)
  }
  await page.locator('[data-quality="1"]').click()
  await key('Escape')

  async function walk(id, source = 'dest') {
    await key('m')
    assert.equal((await state()).mode, 'map')
    if (id === 'lirio') await shot(page, 'map')
    await page
      .locator('[data-' + source + '="' + id + '"]' + (source === 'dest' ? ' circle' : ''))
      .last()
      .click()
    if (id === 'scope') {
      await advance(2)
      const far = await page.evaluate(() => player.metersLeft)
      assert.ok(far > 200, 'show the full walking distance from the river to the summit')
      await key('r')
      await advance(29)
      const jog = await page.evaluate(() => [player.jogging, player.metersLeft])
      assert.ok(jog[0] && far - jog[1] > 2.5, 'jogging should shorten the remaining route')
      assert.match(await page.locator('#remaining').textContent(), /m left/)
      await shot(page, 'pace')
      await key('Shift')
      assert.equal((await state()).running, true)
      await key('Shift')
      assert.deepEqual(await page.evaluate(() => [player.running, player.jogging]), [false, true])
      await page.locator('#pace').click()
      assert.equal(await page.evaluate(() => player.jogging), false)
    }
    const result = await page.evaluate(() => {
      const id = player.destination
      const welcomes = new Set()
      const districts = new Set()
      let maxStep = 0,
        blocked = false
      let frames = 0
      player.runToggled = true
      while (player.route.length && frames < 3600) {
        frames++
        const y = player.y
        step(0.032, false)
        maxStep = Math.max(maxStep, Math.abs(player.y - y))
        blocked ||= !paths.clear(player.x, player.s, 0.31, player.layer)
        districts.add(player.district)
        if (player.locals.greeting?.vendor) welcomes.add(player.locals.greeting.speaker)
      }
      player.clearKeys()
      for (let i = 0; i < 38; i++) step(0.031, false)
      step(0.031)
      return {
        id,
        frames,
        at: player.district,
        layer: player.layer,
        len: player.route.length,
        welcomes: [...welcomes],
        districts: [...districts],
        maxStep,
        blocked,
      }
    })
    assert.ok(
      result.id && result.frames > 0 && result.len === 0,
      'Could not walk to ' + id + ' ' + JSON.stringify(result),
    )
    assert.ok(!result.blocked && result.maxStep < 0.13, 'Collision or floor jump on approach to ' + id)
    if (id in dialogue) assert.ok(result.welcomes.includes(id), 'Missing welcome at ' + id)
    console.log('Reached', result.id, 'in', result.frames, 'simulation frames')
    await shot(page, id)
    return result
  }
  for (const id of ['lirio', 'high', 'nube', 'azul', 'sol', 'low', 'boat', 'atlas']) {
    await walk(id)
    if (id === 'high' || id === 'low') {
      assert.match((await state()).zone, /Bridge$/)
      continue
    }
    assert.ok((await state()).near)
    if (id === 'lirio') {
      assert.equal((await state()).mode, 'walk')
      assert.equal((await state()).found, 0)
      assert.equal(await page.locator('#greeting strong').textContent(), 'Café Lirio')
      await page.waitForFunction(() => sound.speech.state === 'playing', null, { timeout: 7000 })
      assert.equal(
        await page.locator('#greeting span').textContent(),
        subtitle({ speaker: id, take: 'hello', language: 'en' }),
      )
      await key('l')
      await advance(3)
      await checkLanguage(page, 'zh')
      await page.waitForFunction(() => sound.speech.state === 'playing', null, { timeout: 7000 })
      assert.equal(
        await page.locator('#greeting span').textContent(),
        subtitle({ speaker: id, take: 'hello', language: 'zh' }),
      )
      await shot(page, 'welcome')
      await key('l')
    }
    if (id === 'boat') await key('Shift')
    await key('e')
    await advance(8)
    if (id === 'boat') {
      assert.ok((await state()).cruise)
      assert.equal((await state()).running, false, 'running on shore must not latch the throttle')
      assert.equal(await page.locator('#run').getAttribute('aria-pressed'), 'false')
      await key('Escape')
      assert.equal(await page.locator('#shiftAction').textContent(), 'Hold to speed up')
      await key('Escape')
      const start = await page.evaluate(() => fleet.rideTime)
      await page.keyboard.down('Shift')
      await advance(20)
      const fast = await page.evaluate(() => fleet.rideTime)
      await page.keyboard.up('Shift')
      await advance(20)
      const slow = await page.evaluate(() => fleet.rideTime)
      assert.ok(fast - start > 1 && Math.abs(slow - fast - 0.5) < 0.001, 'boat boost only while held')
      // Keep the same position on the river after the faster section.
      await advance(942 - 20 * 2.3 - 20)
      await shot(page, 'onboard')
      await key('e')
      assert.equal((await state()).cruise, false)
      assert.equal((await state()).running, false)
      continue
    }
    assert.equal((await state()).mode, 'message')
    assert.ok(await page.locator('#greeting').isHidden())
    await speaking(id, 'en')
    await checkContinue(page)
    if (id === 'lirio') {
      await shot(page, 'interaction')
      const atlas = () =>
        page.evaluate(() => {
          const canvas = g.materials.print.uniforms.albedo.value.image
          const ctx = canvas.getContext('2d')
          // Signs occupy the upper three quarters and framed prints the rest.
          return [
            [0, 1536],
            [1536, 512],
          ].map(([y, h]) => {
            const bytes = ctx.getImageData(0, y, 2048, h).data
            let sum = 0
            for (let i = 0; i < bytes.length; i += 28) sum += bytes[i]
            return sum
          })
        })
      const signs = await atlas()
      await page.locator('#dialogueLanguage').click()
      await speaking(id, 'zh')
      await checkLanguage(page, 'zh')
      await checkContinue(page)
      await advance(5)
      assert.equal(await page.locator('#who').textContent(), '百合特调咖啡')
      assert.equal((await state()).found, 1)
      const chinese = await atlas()
      assert.ok(chinese.every((v, i) => v !== signs[i]))
      await shot(page, 'mandarin')
      await key('l')
      await speaking(id, 'en')
      assert.deepEqual(await atlas(), signs)
      await page.locator('#voice').click()
      assert.equal(await page.locator('#voice').textContent(), 'Replay voice')
      await page.locator('#voice').click()
      await speaking(id, 'en')
      await key('n')
      assert.equal(await page.evaluate(() => sound.speech.state), 'idle')
      await key('n')
      await speaking(id, 'en')
    }
    await key('e')
    assert.equal(await page.evaluate(() => sound.speech.state), 'idle')
    await advance(2)
    if (id === 'lirio') {
      await key('e')
      await speaking(id, 'en', 1)
      await page.waitForFunction(() => sound.speech.state === 'idle', null, { timeout: 12000 })
      assert.equal(await page.locator('#voice').textContent(), 'Replay voice')
      await key('Escape')
    }
  }
  assert.equal((await state()).found, 5)
  // Follow the new circuit with real map clicks and no resets between destinations.
  await walk('start')
  await walk('passage')
  const river = await walk('cascade')
  assert.deepEqual(river.districts.slice(-2), ['Sunspire Passage', 'Cascade Bridge'])
  const loft = await walk('nube-upper')
  assert.equal(loft.layer, 1)
  assert.deepEqual(loft.districts, ['Cascade Bridge', 'Cloud Tea Passage', 'Nube Upstairs'])
  assert.ok(!loft.welcomes.includes('nube'))
  const counter = await walk('nube')
  assert.deepEqual(counter.districts, ['Nube Upstairs', 'Nube Stairs', 'Nube'])
  assert.equal(counter.layer, 0)
  assert.equal((await state()).near, 'Sip the cloud tea')
  await key('e')
  assert.equal((await state()).mode, 'message')
  assert.equal(await page.evaluate(() => ui.line.speaker), 'nube')
  await key('Escape')
  assert.deepEqual((await walk('nube-upper')).districts, ['Nube', 'Nube Stairs', 'Nube Upstairs'])
  assert.deepEqual((await walk('cascade')).districts, [
    'Nube Upstairs',
    'Cloud Tea Passage',
    'Cascade Bridge',
  ])
  assert.ok((await walk('passage')).districts.includes('Sunspire Passage'))
  await walk('start')
  console.log('Walked both passages, the waterfall bridge and both tea floors in both directions')
  // From the west bank go under the river, emerge on the east bank,
  // climb that side, follow the suspended deck, then walk home from the mill.
  const stops = [
    ['arcade', 'shoal'],
    ['grotto', 'jellies'],
    ['coral', 'coral'],
    ['dome', 'turtle'],
    ['ray', 'ray'],
    ['scope', 'scope'],
    ['skybridge', 'flock'],
    ['mill', 'mill'],
  ]
  for (const [i, [id, note]] of stops.entries()) {
    const leg = await walk(id, ['coral', 'ray'].includes(id) ? 'note' : 'dest')
    assert.equal(leg.layer, i < 5 ? 2 : 3)
    if (i === 0) assert.ok(leg.districts.includes('Tide Steps'))
    if (id === 'scope') assert.ok(leg.districts.includes('East Ridge Trail'))
    assert.equal(await page.evaluate(() => player.nearby?.spot?.note?.id), note)
    await key('e')
    await advance(35)
    assert.equal((await state()).mode, 'message')
    assert.equal(await page.evaluate(() => ui.notes.size), i + 1)
    assert.equal(await page.evaluate(() => player.body.root.visible), false)
    assert.ok(await page.locator('#voice').isHidden())
    assert.ok((await page.locator('#what').innerText()).length > 20)
    await shot(page, 'field-' + note)
    if (note === 'jellies') {
      await key('l')
      assert.equal(await page.locator('#who').textContent(), '发光水母')
      await key('l')
      assert.equal(await page.locator('#who').textContent(), 'Glowing Jellyfish')
    }
    if (note === 'scope') {
      const light = (await state()).light
      await key('r')
      await advance(4)
      assert.match(await page.locator('#who').textContent(), /Wind Sail/)
      await page.locator('#dial').click()
      await advance(4)
      assert.match(await page.locator('#who').textContent(), /Flying Swallow/)
      assert.equal((await state()).light, light)
      assert.ok(await page.locator('#eyepiece').isVisible())
    }
    await key('e')
    await advance(12)
    assert.equal(await page.evaluate(() => g.uniforms.scope.value), 0)
    assert.ok(await page.locator('#eyepiece').isHidden())
    assert.equal((await state()).mode, 'walk')
    if (id === 'grotto' || id === 'dome') {
      // Both crab benches are reached from the gallery floor, without
      // placing the player at a seat or teleporting across the exhibits.
      const label = await page.evaluate(() => {
        const seat = paths.spots.find(
          (spot) => spot.label === 'Sit to watch the crabs' && Math.abs(spot.s - player.s) < 4,
        )
        player.walkTo({ x: seat.x + 0.8 * Math.sign(seat.x), s: seat.s, layer: seat.layer })
        for (let j = 0; player.route.length && j < 320; j++) step(0.036, false)
        step(0.032)
        return player.nearby?.label
      })
      assert.equal(label, 'Sit to watch the crabs')
      await key('e')
      await advance(84)
      const seated = await page.evaluate((red) => {
        const crab = g.scene.getObjectByName(red ? 'Vermilion crab' : 'Blue crab')
        const pose = crab.getObjectByName('Waving claw')
        return !!player.seat && Math.abs(crab.position.x) < 0.024 && Math.abs(pose.rotation.z) > 0.34
      }, id === 'grotto')
      assert.ok(seated, 'the crab comes to the glass and raises its claw')
      await shot(page, 'crab-' + id)
      await key('e')
      await advance(8)
      assert.equal(await page.evaluate(() => !!player.seat), false)
    }
    if (id === 'scope' || id === 'mill') {
      const exhibit = id === 'mill' ? 'millstone' : 'orrery'
      await walk(exhibit, 'room')
      assert.equal(await page.evaluate(() => player.nearby?.spot?.note?.id), exhibit)
      await key('e')
      await advance(40)
      assert.equal(await page.evaluate(() => ui.notes.size), i + 1)
      assert.equal(await page.evaluate(() => player.observing?.id), exhibit)
      await shot(page, 'inside-' + exhibit)
      await key('Escape')
    }
  }
  const descent = await walk('start')
  assert.ok(descent.districts.includes('West Ridge Trail'))
  console.log('Walked the glass gallery, both domes and both summits, collected all eight field notes')
  // Talk to a resident, try a terrace seat, and stand again by walking.
  await page.evaluate(() => {
    const local = player.locals.all.find((n) => !n.vendor && n.name === 'Luz')
    const options = [
      { x: local.x, s: local.s + 0.91 },
      { x: local.x - 0.87, s: local.s },
      { x: local.x + 0.87, s: local.s },
    ]
    const near = options.find((q) => paths.clear(q.x, q.s))
    player.place(near, Math.atan2(local.x - near.x, local.s - near.s))
  })
  await advance(4)
  assert.match((await state()).near, /Talk to/)
  await key('e')
  assert.equal((await state()).mode, 'message')
  assert.equal(await page.locator('#who').textContent(), 'Luz')
  await speaking('luz', 'en')
  await advance(18)
  await page.waitForFunction(
    () => {
      step(0.016, false)
      return sound.speech.articulation > 0.08 && player.talking.body.mouth.visible
    },
    null,
    { timeout: 5000 },
  )
  await shot(page, 'conversation')
  await key('l')
  await speaking('luz', 'zh')
  assert.equal(await page.locator('#who').textContent(), '露丝')
  await key('l')
  await key('Escape')
  // Esc during a pending decode must not resurrect playback.
  assert.equal(await page.evaluate(() => sound.speech.state), 'idle')
  const decoded = await page.evaluate(
    async ({ speakers, takes }) => {
      const { speech } = sound
      const durations = []
      for (const language of ['en', 'zh']) {
        for (const speaker of speakers) {
          for (const take of takes) {
            await speech.play({ language, speaker, take }, 0.1)
            const buffer = speech.current?.source.buffer
            if (
              !buffer ||
              buffer.duration < (take === 'hello' ? 0.45 : 1) ||
              !buffer.getChannelData(0).some((sample) => Math.abs(sample) > 0.04)
            )
              throw Error('Missing dialogue ' + language + '/' + speaker + '/' + take)
            durations.push(buffer.duration)
            speech.stop()
          }
        }
      }
      const stale = speech.play({ language: 'zh', speaker: 'mina', take: 0 }, 0.1)
      speech.stop()
      await stale
      if (speech.state !== 'idle' || speech.current) throw Error('Cancelled voice started playing')
      return durations
    },
    { speakers: Object.keys(dialogue), takes },
  )
  assert.equal(decoded.length, 66)
  console.log('Decoded all', decoded.length, 'English and Mandarin clips')
  await page.evaluate(() => {
    const seat = paths.spots.filter((s) => s.cup)[15]
    const aisle = player.routes.find(player, seat).at(-1)
    player.place(aisle, 0)
  })
  await advance(3)
  assert.match((await state()).near, /parasol/)
  await key('e')
  await advance(24)
  assert.ok((await state()).seat)
  await shot(page, 'table')
  await page.keyboard.down('w')
  await advance(3)
  await page.keyboard.up('w')
  assert.equal((await state()).seat, false)
  await page.evaluate(() => {
    const s = paths.spots.find((s) => s.kind === 'seat' && !s.cup)
    player.place({ x: s.x + 0.84, s: s.s }, 1.57)
  })
  await advance(4)
  await key('e')
  await advance(64)
  assert.ok((await state()).seat)
  await shot(page, 'bench')
  await key('e')
  assert.equal((await state()).seat, false)
  await key('p')
  await advance(12)
  assert.equal((await state()).visible, false)
  await shot(page, 'photo')
  const originalZoom = await page.locator('#zoom').inputValue()
  await key('l')
  assert.equal((await page.locator('#save').innerText()).trim(), '保存照片')
  assert.equal(await page.locator('#zoom').inputValue(), originalZoom)
  await key('l')
  const download = page.waitForEvent('download', { timeout: 18000 })
  await page.locator('#save').click()
  const photo = await download
  assert.match(photo.suggestedFilename(), /\.png$/)
  const image = await readFile(await photo.path())
  assert.equal(image.toString('ascii', 1, 4), 'PNG')
  assert.ok(image.length > 80000)
  await key('p')
  await advance(25)
  assert.equal((await state()).visible, true)
  assert.equal(await page.evaluate(() => g.renderer.getContext().getError()), 0)
  await key('m')
  assert.equal(await page.locator('#stampIcons .owned').count(), 5)
  await key('m')
  await key('h')
  assert.equal(await page.locator('#hud').isVisible(), false)
  await key('Escape')
  assert.equal(await page.locator('#hud').isVisible(), true)
  await key('Escape')
  await page.locator('[data-language="zh"]').click()
  await page.locator('#voiceVolume').press('Home')
  assert.equal(await page.locator('#voiceLevel').textContent(), '关闭')
  await page.locator('#audioText').click()
  assert.equal((await state()).muted, true)
  await page.reload()
  await page.waitForFunction(() => window.ready, null, { timeout: 60000 })
  assert.ok(await page.evaluate(() => !sound.enabled && !sound.ctx), 'honor saved mute before startup')
  assert.ok(await page.locator('#soundHint').isHidden())
  await key('n')
  await page.waitForFunction(() => sound.active)
  assert.equal(await page.evaluate(() => localStorage.getItem('miralume-v1-audio')), 'true')
  assert.equal((await state()).found, 5, 'finds persisted across reloading the offline copy')
  assert.equal((await state()).quality, 1)
  assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN')
  assert.equal(await page.locator('#voiceVolume').inputValue(), '0')
  await page.evaluate(() => freeze())
  await key('m')
  assert.equal(await page.locator('[data-dest="lirio"] text').textContent(), '百合咖啡馆')
  assert.equal(await page.locator('#entries .recorded').count(), 8, 'field notes persisted')
  assert.equal(await page.locator('#noteCount').textContent(), '8 / 8')
  await shot(page, 'chinese-map')
  await key('l')
  assert.equal(await page.locator('[data-dest="lirio"] text').textContent(), 'Café Lirio')
  await key('m')
  await walk('lirio')
  assert.equal(await page.evaluate(() => sound.speech.state), 'idle')
  await key('e')
  assert.ok(await page.locator('#what').textContent())
  assert.ok(await page.locator('#voice').isHidden())
  assert.equal(await page.evaluate(() => sound.speech.state), 'idle')
  await key('Escape')
  await key('Escape')
  await page.locator('[data-language=system]').click()
  await checkLanguage(page, 'en')
  assert.equal(await page.locator('[data-language=system]').getAttribute('aria-pressed'), 'true')
  await key('Escape')
  await checkFullscreen(page)
  await page.close()

  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'zh-CN',
    hasTouch: true,
    ...(engine === 'firefox' ? {} : { isMobile: true }),
  })
  await ready(mobile)
  await checkSoundOnLoad(mobile)
  await checkLanguage(mobile, 'zh')
  assert.equal(await mobile.locator('#district').textContent(), '百合露台')
  await mobile.setViewportSize({ width: 320, height: 568 })
  assert.equal(await mobile.locator('#soundHint').textContent(), '轻点开启声音')
  // Exercise the fallback even when this browser allows autoplay.
  await mobile.evaluate(() => (sound.active ? sound.ctx.suspend() : undefined))
  await mobile.locator('#soundHint').waitFor()
  await mobile.evaluate(() => {
    window.addEventListener('pointerdown', () => (window.earlyAudio = sound.active), { once: true })
  })
  await mobile.locator('#tools [data-action="language"]').tap()
  assert.equal(await mobile.evaluate(() => window.earlyAudio), false, 'touch must unlock on release')
  await mobile.waitForFunction(() => sound.active, null, { timeout: 8000 })
  await mobile.locator('#soundHint').waitFor({ state: 'hidden' })
  await checkLanguage(mobile, 'en')
  assert.equal(await mobile.locator('#district').textContent(), 'Lirio Terrace')
  assert.ok(
    await mobile.evaluate(
      () =>
        document.querySelector('#area').getBoundingClientRect().right <
        document.querySelector('#tools').getBoundingClientRect().left,
    ),
  )
  await shot(mobile, 'compact')
  const checkMapControls = async () => {
    await mobile.locator('#mapSheet').waitFor()
    const targets = await mobile.evaluate(() => {
      const map = document.querySelector('#mapSheet')
      const all = [...map.querySelectorAll('.dest,#entries button,#rooms button')]
      const missed = all.filter((el) => {
        const b = (el.querySelector('.pin') || el).getBoundingClientRect()
        return !el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
      })
      return {
        length: all.length,
        missing: missed.map((el) => el.dataset.dest || el.dataset.note || el.dataset.room),
        overflow: Math.max(map.scrollWidth - map.clientWidth, map.scrollHeight - map.clientHeight),
      }
    })
    assert.deepEqual(targets.missing, [], 'map targets must be tappable')
    assert.equal(targets.length, 29)
    assert.ok(targets.overflow <= 1, 'map overflow: ' + targets.overflow)
  }
  await mobile.locator('#tools [data-action="map"]').tap()
  await checkMapControls()
  await mobile.keyboard.press('l')
  await checkLanguage(mobile, 'zh')
  await checkMapControls()
  await shot(mobile, 'compact-map')
  await mobile.keyboard.press('l')
  await mobile.locator('#mapSheet .close').tap()
  await mobile.setViewportSize({ width: 390, height: 844 })
  await shot(mobile, 'touch')
  const heroX = await mobile.evaluate(() => person.root.position.clone().project(g.camera).x)
  assert.ok(Math.abs(heroX) < 0.63, 'portrait camera')
  const originalS = await mobile.evaluate(() => player.s)
  await mobile.evaluate(() => {
    const pad = document.getElementById('pad')
    const p = pad.getBoundingClientRect()
    // Synthetic pointer movement follows a real touch event path, without
    // device-specific mouse emulation for this drag.
    ui.joystick = 72
    pad.dispatchEvent(
      new PointerEvent('pointermove', {
        pointerId: 72,
        pointerType: 'touch',
        clientX: p.left + p.width / 2,
        clientY: p.top + 2,
      }),
    )
    for (let i = 0; i < 23; i++) step(0.027, false)
    pad.dispatchEvent(new PointerEvent('pointerup', { pointerId: 72, pointerType: 'touch' }))
    step(0.027)
  })
  assert.ok((await mobile.evaluate(() => player.s)) > originalS + 0.64)
  await mobile.locator('[data-action="map"]').first().tap()
  await checkMapControls()
  await shot(mobile, 'portrait-map')
  await mobile.locator('[data-dest="high"] circle').last().tap()
  await mobile.waitForFunction(() => player.route.length > 0)
  await mobile.locator('[data-action="cancel"]').tap()
  await mobile.locator('#run').tap()
  assert.equal(await mobile.locator('#run').getAttribute('aria-pressed'), 'true')
  await mobile.setViewportSize({ width: 844, height: 390 })
  await checkTouchSound(mobile)
  await mobile.locator('[data-action="map"]').first().tap()
  await checkMapControls()
  await shot(mobile, 'landscape-map')
  await mobile.locator('#mapSheet .close').tap()
  await shot(mobile, 'landscape')
  await mobile.evaluate(() => freeze())
  await mobile.locator('#tools [data-action="map"]').tap()
  await mobile.locator('[data-dest="lirio"] circle').last().tap()
  const route = await mobile.evaluate(() => [player.destination, player.route.length])
  assert.equal(route[0], 'Café Lirio')
  assert.ok(route[1] > 0)
  await mobile.locator('#tools [data-action="language"]').tap()
  await checkLanguage(mobile, 'zh')
  await checkFullscreen(mobile, true)
  assert.deepEqual(await mobile.evaluate(() => [player.destination, player.route.length]), route)
  assert.match(await mobile.locator('#walking').textContent(), /正在前往百合咖啡馆/)
  await mobile.locator('#pace').tap()
  assert.equal(await mobile.evaluate(() => player.jogging), true)
  assert.match(await mobile.locator('#remaining').textContent(), /米/)
  await mobile.evaluate(() => {
    for (let i = 0; player.route.length && i < 3600; i++) step(0.032, false)
    for (let i = 0; i < 36; i++) step(0.03, false)
    step(0.03)
    // Simulate a stalled OS decoder. The offline fallback must still produce
    // a real audio buffer and the dialogue must remain interactive.
    sound.ctx.decodeAudioData = () => new Promise(() => {})
  })
  await mobile.locator('#interact').tap()
  await mobile.waitForFunction(() => sound.speech.state === 'playing', null, { timeout: 5000 })
  assert.equal(await mobile.locator('#who').textContent(), '百合特调咖啡')
  assert.ok(await mobile.evaluate(() => sound.speech.current.source.buffer.duration > 5))
  for (const [width, height] of [
    [844, 390],
    [568, 320],
    [390, 844],
  ]) {
    await mobile.setViewportSize({ width, height })
    for (const language of ['zh', 'en']) {
      if ((await mobile.evaluate(() => ui.line.language)) !== language)
        await mobile.locator('#dialogueLanguage').tap()
      await mobile.waitForFunction(() => sound.speech.state === 'playing', null, { timeout: 5000 })
      const bounds = await mobile.evaluate(() => {
        g.resize()
        step(0.035)
        const actor = player.talking.body
        const face = actor.root.position.clone()
        face.y += actor.scale * 1.54
        face.project(g.camera)
        const box = document.getElementById('dialogue')
        return {
          face: ((1 - face.y) * innerHeight) / 2,
          top: box.getBoundingClientRect().top,
          overflow: box.scrollWidth - box.clientWidth,
        }
      })
      assert.ok(
        bounds.face + 12 < bounds.top && bounds.overflow <= 1,
        JSON.stringify({ width, language, bounds }),
      )
      assert.equal(
        await mobile.locator('#what').textContent(),
        subtitle({ speaker: 'lirio', take: 0, language }),
      )
      if (language === 'zh') await shot(mobile, 'talk-' + width)
    }
  }
  await mobile.locator('#continue').tap()
  assert.equal(await mobile.evaluate(() => sound.speech.state), 'idle')
  // Make a chance encounter repeatable and walk right past a resident. The
  // greeting must animate the speaker without claiming the player's camera.
  // Audio can still be locked during the first held joystick gesture.
  await mobile.evaluate(() => sound.ctx.suspend())
  await mobile.evaluate(() => {
    const n = player.locals.all.find((n) => n.speaker === 'luz')
    n.x = 0
    n.s = 58.6
    n.wait = 60
    player.place({ x: -3.3, s: 59.6 }, Math.PI / 2)
    ui.greetings.random = () => 0
    for (let i = 0; i < 255; i++) step(0.06, false)
    player.keys.add('KeyW')
    for (let i = 0; i < 26; i++) step(0.032, false)
    step(0.032)
  })
  assert.equal(await mobile.locator('#greeting strong').textContent(), 'Luz')
  assert.equal(await mobile.evaluate(() => sound.speech.state), 'idle')
  await mobile.locator('#pad').tap()
  await mobile.waitForFunction(() => sound.active, null, { timeout: 5000 })
  await mobile.evaluate(() => step(0.032, false))
  await mobile.waitForFunction(() => sound.speech.state === 'playing', null, { timeout: 7000 })
  assert.ok(
    await mobile.evaluate(
      () => ui.mode === 'walk' && player.moving && !player.talking && player.locals.greeting.wave > 0.2,
    ),
  )
  await shot(mobile, 'passerby')
  await mobile.evaluate(() => {
    for (let i = 0; i < 61; i++) step(0.032, false)
    player.keys.clear()
    step(0.032)
  })
  assert.ok(await mobile.evaluate(() => player.x > 0.3))
  await mobile.keyboard.press('Escape')
  assert.equal(await mobile.evaluate(() => sound.speech.state), 'idle')
  assert.ok(await mobile.locator('#greeting').isHidden())
  assert.deepEqual(outside, [])
  assert.deepEqual(errors, [])
  console.log(target.protocol + ' playtest passed on ' + engine)
} finally {
  await browser.close()
}
