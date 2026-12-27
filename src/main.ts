import { Group } from 'three'
import { ridgeTrails, skybridge } from './highlands.ts'
import { workshops } from './workshops.ts'
import { summits } from './summits.ts'
import { tideSteps } from './trailwork.ts'
import { underwaterWalk } from './aquarium.ts'
import { marineLife } from './marine.ts'
import { seabed } from './seafloor.ts'
import { addObservations } from './observations.ts'
import { Painter } from './render.ts'
import { buildLand } from './terrain.ts'
import { addRiver, addFalls } from './water.ts'
import { promenades } from './stonework.ts'
import { Paths } from './layout.ts'
import { galleries } from './pavilions.ts'
import { markets } from './shops.ts'
import { hotDrinks } from './furnish.ts'
import { gardens } from './gardens.ts'
import { Explorer } from './explorer.ts'
import { groundLight, movingShade } from './contact.ts'
import { Fleet } from './launches.ts'
import { Soundscape } from './sound.ts'
import { Interface, el } from './ui.ts'
import { Controller } from './gamepad.ts'
import { crest } from './icons.ts'
import { wildlife } from './wildlife.ts'
import { language, localizePage, loadLettering } from './locale.ts'

function advance(percent: number) {
  el('progress').style.width = percent + '%'
  return new Promise<void>((r) => requestAnimationFrame(() => r()))
}
async function start() {
  localizePage()
  const lettering = loadLettering()
  el('splashLogo').innerHTML = crest
  const canvas = el('game') as HTMLCanvasElement
  await advance(9)
  const painter = new Painter(canvas)
  const paths = new Paths()
  await painter.init(lettering)
  await advance(37)
  buildLand(painter)
  await advance(52)
  promenades(painter, paths)
  galleries(painter)
  markets(painter, paths)
  hotDrinks(painter, paths)
  gardens(painter, paths)
  tideSteps(painter)
  ridgeTrails(painter)
  skybridge(painter)
  const turnSails = summits(painter, paths)
  const animateRooms = workshops(painter, paths)
  await advance(71)
  const reef = new Group()
  underwaterWalk(painter, paths, reef)
  seabed(painter, reef)
  const swim = marineLife(painter, reef)
  reef.traverse((object) => object.layers.set(5))
  painter.scene.add(reef)
  addObservations(paths)
  await advance(78)
  const fleet = new Fleet(painter, paths, addRiver(painter))
  addFalls(painter)
  wildlife(painter)
  const player = new Explorer(painter, paths)
  player.body.root.traverse((object) => object.layers.enable(5))
  groundLight(painter, paths)
  const shade = movingShade(painter, player)
  const sound = new Soundscape()
  const ui = new Interface(canvas, player, fleet, sound)
  const controller = new Controller(ui)
  await advance(90)
  addEventListener('resize', () => painter.resize())
  let t = 0,
    last = performance.now(),
    running = true,
    prevRide = false,
    still = false
  function step(dt: number, draw = true) {
    // Poll before the pause check so a controller can also leave a menu.
    controller.poll(dt)
    const paused = ui.paused
    if (paused && still && !painter.needsFrame && !painter.shadowDirty) return
    still = paused
    if (!paused) {
      t += dt
      const started = ui.notes.has('mill')
      const angle = turnSails(dt, started)
      animateRooms(dt, t, angle, started, player.observing?.id === 'orrery')
    }
    if (!fleet.riding && !paused) player.update(dt, t, ui.mode === 'message')
    if (!paused) fleet.update(dt, t, player)
    if (prevRide && !fleet.riding) ui.notice('Back at Willow Quay')
    prevRide = fleet.riding
    shade()
    painter.showTraveler = player.body.root.visible
    ui.update(dt)
    sound.update(t, player, fleet.riding, paused)
    if (!paused && player.y < -3.5) swim(t, player.seat)
    if (draw) painter.draw(t, player.body.root.position)
  }
  const loop = () => {
    const now = performance.now(),
      dt = Math.max(0.001, Math.min(0.06, (now - last) / 1000))
    last = now
    if (running && !document.hidden) step(dt)
    requestAnimationFrame(loop)
  }
  step(0.016)
  await advance(100)
  // The interface has restored the player's preference. Start with the
  // opening view, or let the next gesture resume a blocked context.
  sound.begin()
  last = performance.now()
  loop()
  el('loading').classList.add('out')
  window.setTimeout(() => (el('loading').hidden = true), 570)
  if (new URLSearchParams(location.search).has('inspect')) {
    Object.assign(window, {
      g: painter,
      fleet,
      shade,
      person: player.body,
      player,
      paths,
      ui,
      sound,
      ready: true,
      freeze: () => (running = false),
      resume: () => (running = true),
      step,
    })
  }
}
start().catch((e) => {
  el('loadError').textContent =
    (language === 'zh'
      ? '峡谷加载失败。请使用支持 WebGL 2 的浏览器并开启硬件加速。'
      : 'The canyon could not load. Use a browser with WebGL 2 and hardware acceleration enabled. ') +
    e.message
  console.error(e)
})
