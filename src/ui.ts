import { Explorer, spawn } from './explorer.ts'
import { lightModes, qualityModes } from './render.ts'
import { Fleet } from './launches.ts'
import { Soundscape } from './sound.ts'
import { subtitle, type Speaker, type Line } from './dialogue.ts'
import { Greetings } from './greetings.ts'
import { shops } from './layout.ts'
import { locations, mapArt, refreshChart } from './guide.ts'
import { observations, exhibits } from './observations.ts'
import { constellations, finder } from './encounters.ts'
import { crest, icon } from './icons.ts'
import { PI } from './math.ts'
import {
  language,
  preference,
  type LanguagePreference,
  t,
  setLanguage,
  read,
  save,
  loadLettering,
} from './locale.ts'

export const el = (id: string) => document.getElementById(id)!
const button = (action: string, symbol: string, tip: string) =>
  `<button class="circle" data-action="${action}" data-tip="${t(tip)}" aria-label="${t(tip)}">${icon(symbol, 21)}</button>`
const keys = (...codes: string[]) =>
  '<span class="keys">' +
  codes.map((k) => '<kbd' + (k.length > 1 ? ' class="wide"' : '') + '>' + k + '</kbd>').join('') +
  '</span>'
// Both prompts are in the page. The last device used decides which one shows.
const pads = (...codes: string[]) => keys(...codes).replace('class="keys"', 'class="keys pads"')
const options = (name: string, names: readonly string[]) =>
  `<div class="segment">${names.map((m, i) => `<button data-${name}="${i}">${t(m)}</button>`).join('')}</div>`
// Some versions of Safari expose only the prefixed fullscreen API.
const fullDoc = document as Document & {
  webkitFullscreenElement?: Element | null
  webkitFullscreenEnabled?: boolean
  webkitExitFullscreen?: () => void
}

type Mode = 'walk' | 'pause' | 'map' | 'message' | 'photo'
function markup(touchInput: boolean) {
  const close = `<button data-action="close" class="close" aria-label="${t('Close')}">${icon('cross', 20)}</button>`
  const badge = language === 'en' ? 'EN' : '中'
  const current = language === 'en' ? 'English' : '中文'
  const switchTip = language === 'en' ? 'Switch to 简体中文 · L' : '切换到 English · L'
  const languageControl = `data-action="language" aria-label="${current} · ${switchTip}" aria-keyshortcuts="L"`
  return `
 <div id="hud">
  <header>
   <div id="area">
     <div class="seal">${crest}</div>
     <div><div class="overline">${t('Miralume Canyon')}</div><div id="district" aria-live="polite">${t('Lirio Terrace')}</div></div>
   </div>
   <nav id="tools" aria-label="${t('Game tools')}">
    ${button('map', 'map', 'Map · M')}${button('photo', 'camera', 'Photo mode · P')}${button('audio', 'audio', 'Sound · N')}
    <button class="circle" ${languageControl} data-tip="${switchTip}">${badge}</button>
    <button class="circle" data-action="fullscreen" aria-keyshortcuts="F"></button>
    ${button('pause', 'menu', 'Menu · Esc')}
    <button id="soundHint" class="frost" data-action="startSound" hidden>${icon('audio', 17)}${t(touchInput ? 'Tap for sound' : 'Enable sound')}</button>
   </nav>
  </header>
   <button id="newWalks" data-action="map" class="frost" hidden>${icon('fish', 17)} ${t('The depths and the peaks')}${icon('arrow', 15)}</button>
   <div id="hints">
    <div class="hint">${keys('W', 'A', 'S', 'D')}${pads('L')} ${t('Move')}</div>
    <div class="hint keyOnly">${icon('mouse', 20)} <span class="lookOff">${t('Click to look around')}</span><span class="lookOn">${t('Click to show cursor')}</span></div>
    <div class="hint padOnly">${pads('R')} ${t('Look around')}</div>
    <div class="hint keyOnly">${keys('Shift')} ${t('Toggle run')}</div>
    <div class="hint padOnly">${pads('R2')} ${t('Run')}</div>
    <div class="hint">${keys('E')}${pads('A')} ${t('Interact')}</div>
    <div class="hint">${keys('M')}${pads('Y')} ${t('Map')}</div>
   </div>
   <div id="touch"><div id="pad" aria-label="${t('Movement joystick')}"><div id="thumb"></div></div><button id="run" class="circle" aria-label="${t('Run')}" aria-pressed="false">${icon('run', 30)}</button></div>
   <div id="actions">
    <div id="greeting" role="status" aria-live="polite" hidden><strong></strong><span></span></div>
    <div id="walking" hidden>
     <button id="pace" data-action="pace" aria-keyshortcuts="R" aria-label="${t('Switch to a jog')}">${icon('run', 22)}</button>
     <span></span><small id="remaining"></small>
     <button data-action="cancel" class="cancel" aria-label="${t('Stop walking')}">${icon('cross', 16)}</button>
    </div>
    <div id="rideInfo" hidden>${icon('boat', 19)} ${t('River cruise')} <div id="rideBar"><div></div></div></div>
    <button id="interact" class="keyAction" data-action="interact" hidden>${keys('E')}${pads('A')}<span></span></button>
   </div>
 </div>
 <div id="photomode" hidden>
   <div id="photoTray">
    <span id="zoomLabel">${t('Zoom')}</span><input id="zoom" type="range" min="25" max="88" value="53" aria-label="${t('Camera zoom')}">
    <button id="photoLight" data-action="lightNext" aria-label="${t('Change lighting')}">${icon('sun', 19)}${pads('X')}</button>
    <button id="save" data-action="save">${icon('save', 18)} ${t('Save photo')}${pads('A')}</button>
    <button data-action="close" aria-label="${t('Exit photo mode')}">${icon('cross', 18)}${pads('B')}</button>
   </div>
 </div>
 <div id="notice" role="status" hidden></div>
 <div id="panel" hidden>
   <section id="pause" role="dialog" class="sheet" aria-labelledby="pauseTitle" aria-modal="true" hidden>
    ${close}
    <div class="overline">${t('Miralume Canyon')}</div>
    <h2 id="pauseTitle">${t('Take a breather')}</h2>
    <div class="section">
      <div class="setting" id="languageSettings">
        <span>${t('Language')} ${keys('L')}</span>
        <div class="segment" role="group" aria-label="${t('Language')}">
          <button data-language="system">${t('System')}</button>
          <button data-language="en" lang="en">English</button>
          <button data-language="zh" lang="zh-CN">简体中文</button>
        </div>
      </div>
      <div class="setting"><span>${t('Time of day')}</span>${options('light', lightModes)}</div>
      <div class="setting"><span>${t('Graphics')}</span>${options('quality', qualityModes)}</div>
      <div class="setting" id="voiceSettings">
        <label for="voiceVolume">${t('Voice volume')}</label>
        <input id="voiceVolume" type="range" min="0" max="100" step="5">
        <output for="voiceVolume" id="voiceLevel"></output>
      </div>
    </div>
    <div class="section keylist padOnly" id="padlist">
      <span>${pads('L')} ${t('Move')}</span><span>${pads('R2')} ${t('Run')}</span>
      <span>${pads('R')} ${t('Look around')}</span><span>${pads('↑', '↓')} ${t('Zoom')}</span>
      <span>${pads('A')} ${t('Interact')}</span><span>${pads('B')} ${t('Back')}</span>
      <span>${pads('Y')} ${t('Canyon map')}</span><span>${pads('X')} ${t('Photo mode')}</span>
      <span>${pads('R3')} ${t('Hide controls')}</span><span>${pads('☰')} ${t('Menu')}</span>
    </div>
    <div class="section keylist keyOnly" id="keylist">
      <span>${keys('W', 'A', 'S', 'D')} ${t('Move')}</span><span>${keys('Shift')} <span id="shiftAction"></span></span>
      <span>${icon('mouse', 20)} ${t('Click to look around')}</span><span>${icon('mouse', 20)} ${t('Right-click to walk')}</span>
      <span>${keys('←', '→')} ${t('Turn camera')}</span><span>${icon('lens', 19)} ${t('Scroll to zoom')}</span>
      <span>${keys('M')} ${t('Canyon map')}</span><span>${keys('E')} ${t('Interact')}</span>
      <span>${keys('P')} ${t('Photo mode')}</span><span>${keys('H')} ${t('Hide controls')}</span>
    </div>
    <div class="section menurow">
      <button data-action="audio" id="audioText"></button>
      <button data-action="fullscreen" id="fullscreen" aria-keyshortcuts="F"></button>
      <button data-action="return" title="${t('Return to Lirio Terrace')}">${icon('reset', 16)} ${t('Return to start')}</button>
    </div>
    <button data-action="close" class="primary">${icon('play', 17)} ${t('Resume walk')}</button>
   </section>
   <section id="mapSheet" role="dialog" aria-modal="true" aria-labelledby="mapTitle" class="sheet" hidden>
    ${close}
    <h2 id="mapTitle">${t('Canyon map')}</h2>
    <p id="mapHint">${t('Choose a destination to walk there.')}</p>
    <div id="atlasBody">
      ${mapArt()}
      <section id="notebook" aria-labelledby="notebookTitle">
        <h3 id="notebookTitle">${t('Field notes')}<span id="noteCount"></span></h3>
        <div id="entries"></div>
      </section>
    </div>
    <div id="mapFooter">
      <div id="keepsakes"><span id="count"></span><div id="stampIcons"></div></div>
      <div id="rooms">${exhibits.map((n) => `<button data-room="${n.id}" title="${t('Walk here')} · ${t(n.name)}">${icon(n.icon, 17)}${t(n.name)}</button>`).join('')}</div>
    </div>
   </section>
   <div id="eyepiece" aria-hidden="true" hidden></div>
   <section id="dialogue" role="dialog" aria-modal="true" aria-labelledby="who" aria-describedby="what" class="sheet" hidden>
     <div id="tag" class="overline"></div><h2 id="who"></h2><p id="what"></p>
     <div id="dialogueActions">
       <button id="dial" data-action="dial" hidden>${icon('reset', 16)}${t('Turn the dial')} ${keys('R')}${pads('X')}</button>
       <button id="voice" data-action="voice" hidden></button>
       <button id="dialogueLanguage" ${languageControl} title="${switchTip}">${icon('language', 17)} ${current}</button>
       <button id="continue" data-action="close">${t('Continue')} ${keys('E')}${pads('A')}</button>
     </div>
   </section>
 </div>`
}
export class Interface {
  notes = new Set(
    read('notes', '')
      .split(',')
      .filter((id) => observations.some((n) => n.id === id)),
  )
  dial = 0
  mode: Mode = 'walk'
  hidden = false
  seen = new Set(
    read('visits', '')
      .split(',')
      .filter((id) => shops.some((s) => s.id === id)),
  )
  player: Explorer
  fleet: Fleet
  sound: Soundscape
  voiceVolume = Number(read('voiceVolume', '80'))
  line?: Line
  repeatVisit = new Set<Speaker>()
  canvas: HTMLCanvasElement
  noticeTimer = 0
  hintAge = 0
  interacted = false
  lastZone = ''
  lastAction = ''
  gesture = 0
  lastPointer = new Map<number, { x: number; y: number }>()
  joystick = -1
  // The browser has captured the mouse, so moving it turns the camera.
  looking = false
  completedFinds = false
  private greetings = new Greetings()
  private greetingAge = 0
  private pendingGreeting?: Line
  constructor(canvas: HTMLCanvasElement, player: Explorer, fleet: Fleet, sound: Soundscape) {
    this.canvas = canvas
    this.player = player
    this.fleet = fleet
    this.sound = sound
    const ui = el('interface')
    sound.enabled = read('audio', 'true') !== 'false'
    sound.onChange = () => this.syncAudio()
    const quality = Number(read('quality', '1'))
    if ([0, 2].includes(quality)) player.g.setQuality(quality)
    this.mount()
    ui.addEventListener('click', (e) => {
      const node = e.target as Element
      const target = node.closest<HTMLElement>(
        '[data-action],[data-light],[data-quality],[data-dest],[data-language],[data-note],[data-room]',
      )
      if (node === el('panel')) this.change('walk')
      if (!target) return
      const a = target.dataset
      if (a.action) this.action(a.action)
      if (a.language === 'en' || a.language === 'zh' || a.language === 'system')
        this.switchLanguage(a.language)
      if (a.light !== undefined) {
        player.g.setLight(+a.light)
        this.syncMenu()
      }
      if (a.quality !== undefined) {
        player.g.setQuality(+a.quality)
        save('quality', a.quality)
        this.syncMenu()
      }
      if (a.dest) this.go(a.dest)
      if (a.note) this.go(a.note)
      if (a.room) this.go(a.room)
    })
    addEventListener('languagechange', () => {
      if (preference === 'system') this.switchLanguage('system')
    })
    addEventListener('keydown', (e) => this.key(e))
    addEventListener('keyup', (e) => player.keys.delete(e.code))
    for (const event of ['fullscreenchange', 'webkitfullscreenchange'])
      document.addEventListener(event, () => this.syncFullscreen())
    document.addEventListener('webkitfullscreenerror', () => this.notice('Full screen is unavailable here.'))
    // WebKit grants user activation on finger/pen release, but on mouse
    // press. Listen above the joystick and canvas so pointer capture and
    // dragging (which can suppress click) don't swallow the first gesture.
    const unlock = (event: Event) => {
      if (!sound.enabled || sound.active) return
      if (event.type === 'pointerdown' && (event as PointerEvent).pointerType !== 'mouse') return
      // A joystick drag can end without granting activation on iPad.
      if (event.type !== 'click' && navigator.userActivation?.isActive === false) return
      // These controls handle activation in their own click handler. Starting
      // on release here would make the same tap immediately turn sound off.
      if ((event.target as Element)?.closest?.('[data-action="audio"],[data-action="voice"],#soundHint'))
        return
      sound.begin()
    }
    for (const event of ['pointerdown', 'pointerup', 'touchend', 'click'])
      window.addEventListener(event, unlock, { capture: true, passive: true })
    const release = () => {
      player.clearKeys(!this.fleet.riding)
      this.lastPointer.clear()
      this.padUp()
      canvas.classList.remove('dragging')
    }
    window.addEventListener('blur', release)
    const hide = () => {
      release()
      sound.suspend()
    }
    const restore = () => sound.begin()
    document.addEventListener('visibilitychange', () => (document.hidden ? hide() : restore()))
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', restore)
    window.addEventListener('focus', restore)
    this.pointers()
  }
  // Only the controls inside #interface are recreated. Canvas, keyboard,
  // and delegated click listeners stay attached to their original nodes.
  mount() {
    const ui = el('interface')
    ui.innerHTML = markup(this.sound.touchInput)
    ui.hidden = false
    const volume = el('voiceVolume') as HTMLInputElement
    volume.value = String(this.voiceVolume)
    const updateVolume = () => {
      this.voiceVolume = volume.valueAsNumber
      const level = this.voiceVolume ? this.voiceVolume + '%' : t('Off')
      el('voiceLevel').textContent = level
      volume.setAttribute('aria-valuetext', level)
    }
    updateVolume()
    volume.addEventListener('input', () => {
      updateVolume()
      save('voiceVolume', volume.value)
    })
    el('zoom').addEventListener(
      'input',
      (e) => (this.player.photoFov = 113 - Number((e.target as HTMLInputElement).value)),
    )
    const pad = el('pad')
    pad.addEventListener('pointerdown', (e) => {
      this.joystick = e.pointerId
      pad.setPointerCapture(e.pointerId)
      this.padMove(e)
    })
    pad.addEventListener('pointermove', (e) => this.padMove(e))
    pad.addEventListener('pointerup', () => this.padUp())
    pad.addEventListener('pointercancel', () => this.padUp())
    el('run').addEventListener('click', () => this.toggleRun())
    this.syncRun()
    this.syncMenu()
    this.syncMode()
  }
  switchLanguage(next: LanguagePreference) {
    const before = language
    setLanguage(next)
    if (language === before) {
      this.syncMenu()
      return
    }
    if (this.joystick !== -1) this.padUp()
    this.sound.speech?.stop()
    this.player.g.refreshSigns()
    // Type immediately with available system fonts, then redraw the canvas
    // lettering with the downloaded subset if the user is still in Chinese.
    void loadLettering()?.then(() => {
      if (language === 'zh') this.player.g.refreshSigns()
    })
    this.lastZone = this.lastAction = ''
    this.mount()
    if (this.mode === 'map') this.refreshMap()
    if (this.mode === 'photo') this.syncZoom()
    if (this.player.locals.greeting) this.greet(this.player.locals.greeting.speaker)
    if (this.line) {
      this.line.language = language
      this.presentLine()
      el('continue').focus({ preventScroll: true })
    } else if (this.player.observing) {
      this.presentNote()
      el('continue').focus({ preventScroll: true })
    } else if (this.mode === 'pause') {
      document.querySelector<HTMLElement>('[data-language="' + next + '"]')?.focus({ preventScroll: true })
    } else this.canvas.focus({ preventScroll: true })
    this.update(0)
  }
  get paused() {
    return this.mode === 'map' || this.mode === 'pause'
  }
  action(action: string) {
    switch (action) {
      case 'close':
        this.change('walk')
        break
      case 'map':
        this.change(this.mode === 'map' ? 'walk' : 'map')
        break
      case 'pause':
        this.change(this.mode === 'pause' ? 'walk' : 'pause')
        break
      case 'photo':
        this.change(this.mode === 'photo' ? 'walk' : 'photo')
        break
      case 'dial':
        if (this.player.observing?.id === 'scope') {
          this.dial = (this.dial + 1) % constellations.length
          this.presentNote()
          this.sound.chime()
        }
        break
      case 'interact':
        this.interact()
        break
      case 'language':
        this.switchLanguage(language === 'en' ? 'zh' : 'en')
        break
      case 'startSound':
        this.sound.begin()
        break
      case 'audio':
        this.sound.toggle()
        save('audio', String(this.sound.enabled))
        this.syncMenu()
        if (this.line) this.playLine()
        break
      case 'voice':
        if (!this.sound.active) this.action('audio')
        else if (this.sound.speech?.state === 'playing' || this.sound.speech?.state === 'loading')
          this.sound.speech.stop()
        else this.playLine()
        break
      case 'save':
        this.savePhoto()
        break
      case 'lightNext':
        this.player.g.setLight((this.player.g.clockMode + 1) % 3)
        this.syncMenu()
        this.notice(lightModes[this.player.g.clockMode])
        break
      case 'pace':
        if (this.player.route.length) this.player.jogging = !this.player.jogging
        break
      case 'cancel':
        this.player.stop()
        break
      case 'return':
        if (this.fleet.riding) this.fleet.disembark(this.player)
        this.hintAge = 0
        this.interacted = false
        this.player.cameraRange = 4.89
        this.player.place(spawn, spawn.yaw)
        this.hidden = false
        this.change('walk')
        break
      case 'fullscreen':
        void this.toggleFullscreen()
        break
    }
  }
  focusable() {
    const group = this.mode === 'photo' ? el('photomode') : el('panel')
    return [...group.querySelectorAll<HTMLElement>('button,[tabindex="0"],input')].filter(
      (n) => n.getClientRects().length > 0,
    )
  }
  toggleHidden() {
    this.hidden = !this.hidden
    this.syncMode()
  }
  private syncRun() {
    const riding = this.fleet.riding
    el('run').setAttribute('aria-pressed', String(this.player.runToggled))
    el('run').setAttribute('aria-label', t(riding ? 'Speed up the boat' : 'Run'))
    el('shiftAction').textContent = t(riding ? 'Hold to speed up' : 'Toggle run')
  }
  private toggleRun() {
    this.player.runToggled = !this.player.runToggled
    this.syncRun()
  }
  key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Tab' && this.mode !== 'walk') {
      const items = this.focusable()
      const i = items.indexOf(document.activeElement as HTMLElement)
      items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length]?.focus()
      e.preventDefault()
      return
    }
    if (e.code === 'Enter' || e.code === 'Space') {
      const node = e.target as HTMLElement
      if (node.dataset.dest) {
        this.go(node.dataset.dest)
        e.preventDefault()
        return
      }
      if (node instanceof HTMLButtonElement) return
    }
    if (e.target instanceof HTMLInputElement && e.code.startsWith('Arrow')) return
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageDown', 'PageUp'].includes(e.code))
      e.preventDefault()
    if (!e.repeat && e.code !== 'KeyN') this.sound.begin()
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !this.fleet.riding) {
      if (!e.repeat && this.mode === 'walk') {
        this.toggleRun()
        if (!this.hidden) this.notice(this.player.runToggled ? 'Run on' : 'Run off')
      }
      return
    }
    if (e.repeat && !this.player.keys.has(e.code)) return
    if (!e.repeat) {
      if (e.code === 'Escape') {
        // Most browsers release the mouse themselves and swallow this key.
        if (this.looking) this.releaseLook()
        else if (this.mode === 'walk' && this.hidden) {
          this.hidden = false
          this.syncMode()
        } else if (this.mode === 'walk' && this.player.route.length) this.player.stop()
        else if (this.mode === 'walk' && this.player.seat) this.player.stand()
        else this.change(this.mode === 'walk' ? 'pause' : 'walk')
        return
      }
      if (e.code === 'KeyL') {
        this.action('language')
        return
      }
      if (e.code === 'KeyN') {
        this.action('audio')
        return
      }
      if (this.mode === 'message') {
        if (e.code === 'KeyR') this.action('dial')
        if (['KeyE', 'Space', 'Enter'].includes(e.code)) this.change('walk')
        return
      }
      if (e.code === 'KeyM') {
        this.action('map')
        return
      }
      if (e.code === 'KeyP') {
        this.action('photo')
        return
      }
      if (e.code === 'KeyH' && this.mode === 'walk') {
        this.toggleHidden()
        return
      }
      if (e.code === 'KeyF') {
        this.action('fullscreen')
        return
      }
      if (e.code === 'KeyR' && this.mode === 'walk') {
        this.action('pace')
        return
      }
      if (e.code === 'KeyE' && this.mode === 'walk') {
        this.interact()
        return
      }
      if (e.code === 'Space' && this.mode === 'photo') {
        this.savePhoto()
        return
      }
    }
    if (!this.paused && this.mode !== 'message') this.player.keys.add(e.code)
  }
  private async captureLook() {
    try {
      // Older versions of Safari return nothing and only fire the events.
      await this.canvas.requestPointerLock()
    } catch {
      // Chrome refuses for about a second after Escape releases the mouse.
      this.notice('Click again or drag to look around.')
    }
  }
  private releaseLook() {
    if (document.pointerLockElement) document.exitPointerLock()
  }
  pointers() {
    const p = this.player,
      c = this.canvas
    document.addEventListener('pointerlockchange', () => {
      this.looking = document.pointerLockElement === c
      document.documentElement.toggleAttribute('data-looking', this.looking)
      // A panel can open while the browser is still granting the request.
      if (this.looking && this.mode !== 'walk' && this.mode !== 'photo') this.releaseLook()
    })
    c.addEventListener('contextmenu', (e) => e.preventDefault())
    c.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'walk' && this.mode !== 'photo') return
      c.focus({ preventScroll: true })
      // Release on the press, and leave it untracked so that letting go of
      // the button does not capture the mouse again.
      if (this.looking) {
        this.releaseLook()
        return
      }
      c.setPointerCapture(e.pointerId)
      if (!this.lastPointer.size) this.gesture = 0
      else this.gesture = 20
      this.lastPointer.set(e.pointerId, { x: e.clientX, y: e.clientY })
    })
    c.addEventListener('pointermove', (e) => {
      if (this.looking && e.pointerType === 'mouse') {
        p.look(e.movementX * 0.003, e.movementY * 0.0028)
        this.interacted = true
        return
      }
      const prev = this.lastPointer.get(e.pointerId)
      if (!prev) return
      const dx = e.clientX - prev.x,
        dy = e.clientY - prev.y
      this.gesture += Math.abs(dx) + Math.abs(dy)
      if (this.gesture > 4) {
        c.classList.add('dragging')
        if (this.lastPointer.size >= 2) {
          const o = [...this.lastPointer.values()].find((i) => i !== prev)!
          const delta = Math.hypot(prev.x - o.x, prev.y - o.y) - Math.hypot(e.clientX - o.x, e.clientY - o.y)
          p.zoom(delta * 5)
          this.syncZoom()
        } else {
          const k = e.pointerType === 'touch' ? 0.0058 : 0.0041
          p.look(dx * k, dy * k * 0.93)
          this.interacted = true
        }
      }
      prev.x = e.clientX
      prev.y = e.clientY
    })
    const pointerEnd = (e: PointerEvent) => {
      const click = this.lastPointer.has(e.pointerId) && this.gesture < 5
      this.lastPointer.delete(e.pointerId)
      c.classList.remove('dragging')
      if (e.type !== 'pointerup' || !click) return
      // A finger or pen taps the path to walk. A mouse uses its left button
      // to look around, so walking moves to the right button or Ctrl-click.
      const mouse = e.pointerType === 'mouse' && 'requestPointerLock' in c
      const walk = mouse ? e.button === 2 || (e.button === 0 && e.ctrlKey) : e.button === 0
      if (walk) {
        if (this.mode === 'walk' && !this.fleet.riding && p.pick(e.clientX, e.clientY)) this.interacted = true
      } else if (mouse && e.button === 0) void this.captureLook()
    }
    c.addEventListener('pointerup', pointerEnd)
    c.addEventListener('pointercancel', pointerEnd)
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        p.zoom(e.deltaY * (e.deltaMode === 1 ? 22 : 1))
        this.syncZoom()
      },
      { passive: false },
    )
  }
  padMove(e: PointerEvent) {
    if (e.pointerId !== this.joystick) return
    const rect = el('pad').getBoundingClientRect()
    const dx = e.clientX - rect.x - rect.width * 0.5,
      dy = e.clientY - rect.y - rect.height * 0.5
    const reach = rect.width * 0.33,
      d = Math.max(reach, Math.hypot(dx, dy))
    this.player.stick = { x: dx / d, y: dy / d }
    el('thumb').style.transform = 'translate(' + (reach * dx) / d + 'px,' + (reach * dy) / d + 'px)'
  }
  padUp() {
    this.joystick = -1
    this.player.stick = { x: 0, y: 0 }
    el('thumb').style.transform = ''
    this.syncRun()
  }
  change(mode: Mode) {
    const p = this.player
    this.endGreeting()
    if (this.mode === 'message') {
      this.greetings.afterConversation()
      this.line = undefined
      const speech = this.sound.speech
      if (speech) {
        speech.stop()
        speech.onChange = undefined
      }
      p.talking?.body.speak(0)
      p.talking = undefined
      p.observing = undefined
      p.g.uniforms.scope.value = 0
      el('eyepiece').hidden = el('dial').hidden = true
      el('dialogue').classList.remove('field')
    }
    this.mode = mode
    if (mode !== 'walk') this.releaseLook()
    el('notice').hidden = true
    window.clearTimeout(this.noticeTimer)
    this.canvas.classList.remove('dragging')
    // A map visit or conversation releases held keys but keeps the selected pace.
    p.clearKeys(!this.fleet.riding)
    this.padUp()
    this.lastPointer.clear()
    p.photo = mode === 'photo'
    p.g.needsFrame = true
    if (p.photo) {
      p.stop()
      p.photoFov = p.g.camera.fov
      this.syncZoom()
    }
    if (mode === 'map') this.refreshMap()
    if (mode === 'pause') this.syncMenu()
    this.syncMode()
    if (mode === 'walk') this.canvas.focus({ preventScroll: true })
    else if (mode === 'message') el('continue').focus({ preventScroll: true })
  }
  refreshMap() {
    refreshChart(this.player, this.seen, this.notes)
    el('noteCount').textContent = this.notes.size + ' / ' + observations.length
    el('entries').innerHTML = observations
      .map((n) => {
        const found = this.notes.has(n.id)
        return `<button data-note="${n.id}" class="${found ? 'recorded' : ''}" title="${t('Walk here')} · ${t(n.name)}" aria-label="${t('Walk here')} · ${t(n.name)}${found ? ' · ' + t('Recorded') : ''}">
        <span>${icon(n.icon, 20)}</span>${t(n.name)}${icon(found ? 'tick' : 'arrow', 15)}
      </button>`
      })
      .join('')
    el('mapHint').textContent = t(
      this.fleet.riding
        ? 'You’re on the river. Return to the landing to walk.'
        : 'Choose a destination to walk there.',
    )
    el('count').textContent = t('Local finds') + '  ·  ' + this.seen.size + ' / 5'
    el('stampIcons').innerHTML = shops
      .map(
        (sh) =>
          `<span class="${this.seen.has(sh.id) ? 'owned' : ''}" title="${t(this.seen.has(sh.id) ? sh.souvenir : sh.name)}">${icon(locations.find((l) => l.id === sh.id)!.symbol, 18)}</span>`,
      )
      .join('')
  }
  syncMode() {
    const m = this.mode
    el('hud').hidden = m !== 'walk' || this.hidden
    el('panel').hidden = m === 'walk' || m === 'photo'
    el('panel').classList.toggle('message', m === 'message')
    el('mapSheet').hidden = m !== 'map'
    el('pause').hidden = m !== 'pause'
    el('dialogue').hidden = m !== 'message'
    el('photomode').hidden = m !== 'photo'
  }
  syncZoom() {
    ;(el('zoom') as HTMLInputElement).value = String(113 - this.player.photoFov)
  }
  syncMenu() {
    const g = this.player.g
    for (const node of document.querySelectorAll<HTMLElement>('[data-language]'))
      node.setAttribute('aria-pressed', String(node.dataset.language === preference))
    for (const node of document.querySelectorAll<HTMLElement>('[data-light]'))
      node.setAttribute('aria-pressed', String(Number(node.dataset.light) === g.clockMode))
    for (const node of document.querySelectorAll<HTMLElement>('[data-quality]'))
      node.setAttribute('aria-pressed', String(Number(node.dataset.quality) === g.quality))
    this.syncAudio()
    this.syncFullscreen()
  }
  private async toggleFullscreen() {
    // Request the whole document so the HUD and touch controls stay usable.
    const root = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void }
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (fullDoc.webkitFullscreenElement && fullDoc.webkitExitFullscreen)
        await fullDoc.webkitExitFullscreen()
      else if (document.fullscreenEnabled) await root.requestFullscreen()
      else if (fullDoc.webkitFullscreenEnabled && root.webkitRequestFullscreen)
        await root.webkitRequestFullscreen()
      else this.notice('Full screen is unavailable here.')
    } catch {
      this.notice('Full screen is unavailable here.')
    }
  }
  private syncFullscreen() {
    const active = !!(document.fullscreenElement || fullDoc.webkitFullscreenElement)
    const symbol = active ? 'exit' : 'enter'
    const label = t(active ? 'Exit full screen' : 'Full screen')
    const tool = document.querySelector<HTMLElement>('#tools [data-action="fullscreen"]')!
    tool.innerHTML = icon(symbol, 21)
    tool.dataset.tip = label + ' · F'
    tool.setAttribute('aria-label', label)
    tool.setAttribute('aria-pressed', String(active))
    el('fullscreen').innerHTML = icon(symbol, 17) + label
    el('fullscreen').setAttribute('aria-pressed', String(active))
  }
  private syncAudio() {
    const active = this.sound.active
    const symbol = active ? 'audio' : 'mute'
    const audio = document.querySelector<HTMLElement>('#tools [data-action="audio"]')!
    audio.innerHTML = icon(symbol, 21)
    audio.dataset.tip = t(active ? 'Mute · N' : 'Sound on · N')
    audio.setAttribute('aria-label', audio.dataset.tip)
    audio.setAttribute('aria-pressed', String(active))
    el('soundHint').hidden = active || !this.sound.enabled || !window.AudioContext
    el('audioText').innerHTML =
      icon(symbol, 17) + t(active ? 'Sound on' : this.sound.enabled ? 'Enable sound' : 'Sound off')
    if (this.line) this.syncVoice()
  }
  go(id: string) {
    if (this.fleet.riding) return
    const place =
      locations.find((p) => p.id === id) ?? [...observations, ...exhibits].find((n) => n.id === id)
    if (!place) return
    this.change('walk')
    if (this.player.walkTo(place, 'title' in place ? place.title : place.name, place.yaw)) {
      this.interacted = true
      this.sound.chime()
    } else this.notice('Move a little closer to the open path and try again.')
  }
  notice(message: string) {
    el('notice').textContent = t(message)
    el('notice').hidden = false
    window.clearTimeout(this.noticeTimer)
    this.noticeTimer = window.setTimeout(() => (el('notice').hidden = true), 2460)
  }
  say(speaker: Speaker, completedFinds = false) {
    const take = this.repeatVisit.has(speaker) ? 1 : 0
    if (take) this.repeatVisit.delete(speaker)
    else this.repeatVisit.add(speaker)
    this.line = { speaker, take, language }
    this.completedFinds = completedFinds
    this.presentLine()
  }
  private greet(speaker: Speaker) {
    this.endGreeting()
    const locals = this.player.locals
    const local = locals.all.find((n) => n.speaker === speaker)
    if (!local) return
    locals.greeting = local
    this.greetingAge = 0
    const line: Line = { speaker, take: 'hello', language }
    const caption = el('greeting')
    caption.querySelector('strong')!.textContent = t(local.name)
    caption.querySelector('span')!.textContent = subtitle(line)
    caption.hidden = false
    // The first joystick drag can reach someone before the finger lifts
    // and iPadOS unlocks audio. Only the current caption may start a voice.
    this.pendingGreeting = line
  }
  private endGreeting() {
    const locals = this.player.locals
    if (!locals.greeting) return
    this.pendingGreeting = undefined
    locals.greeting.body.speak(0)
    locals.greeting = undefined
    this.sound.speech?.stop()
    el('greeting').hidden = true
  }
  private updateGreetings(dt: number) {
    const p = this.player
    if (this.mode !== 'walk' || this.fleet.riding || p.seat) {
      this.endGreeting()
      return
    }
    const speaker = this.greetings.update(dt, p, p.nearby?.local)
    if (speaker) this.greet(speaker)
    const local = p.locals.greeting
    if (!local) return
    const speech = this.sound.speech
    if (this.pendingGreeting && speech && this.sound.active && this.voiceVolume) {
      void speech.play(this.pendingGreeting, this.voiceVolume / 100)
      this.pendingGreeting = undefined
    }
    local.body.speak(speech?.articulation ?? 0)
    this.greetingAge += dt
    if (
      this.greetingAge > 7 ||
      (this.greetingAge > 2.65 && speech?.state !== 'playing' && speech?.state !== 'loading')
    )
      this.endGreeting()
  }
  presentNote() {
    const n = this.player.observing
    if (!n) return
    el('voice').hidden = true
    el('dialogue').classList.add('field')
    const complete = this.notes.size === observations.length
    el('tag').textContent = complete
      ? t('All eight field notes')
      : t('Field notes') + '  ·  ' + this.notes.size + ' / ' + observations.length
    el('who').innerHTML = icon(n.icon, 25) + '<span>' + t(n.name) + '</span>'
    el('what').textContent = t(n.text)
    if (n.id === 'millstone' || n.id === 'orrery')
      el('tag').textContent = t(n.id === 'millstone' ? 'Windmill Meadow' : 'Brass Star Deck')
    if (n.id !== 'scope') return
    this.player.g.uniforms.scope.value = this.dial + 1
    el('eyepiece').hidden = el('dial').hidden = false
    el('eyepiece').innerHTML = finder(this.dial)
    const star = constellations[this.dial]
    el('who').querySelector('span')!.textContent = language === 'zh' ? star.zh : star.name
    const page = document.createElement('small')
    page.textContent = this.dial + 1 + ' / ' + constellations.length
    el('who').append(page)
    el('what').textContent = language === 'zh' ? star.chinese : star.text
  }
  presentLine() {
    if (!this.line) return
    const sh = shops.find((shop) => shop.id === this.line!.speaker)
    if (sh) {
      const finds = this.seen.size + ' / ' + shops.length
      el('tag').textContent = this.completedFinds
        ? t('All five local finds') + '  ·  ' + t(sh.name)
        : t(sh.name) + '  ·  ' + (language === 'zh' ? '当地特产 ' + finds : finds + ' finds')
      el('who').textContent = t(sh.souvenir)
    } else {
      el('tag').textContent = t('Canyon local')
      el('who').textContent = t(this.player.talking!.name)
    }
    el('what').textContent = subtitle(this.line)
    this.playLine()
  }
  playLine() {
    this.sound.begin()
    const speech = this.sound.speech
    this.syncVoice()
    if (!this.line || !this.voiceVolume || !this.sound.enabled || !speech) return
    speech.onChange = () => this.syncVoice()
    void speech.play(this.line, this.voiceVolume / 100)
  }
  private syncVoice() {
    const speech = this.sound.speech
    const control = el('voice')
    control.hidden = !window.AudioContext || !this.voiceVolume
    if (!this.line || control.hidden) return
    if (!this.sound.active || !speech) {
      control.innerHTML = icon('mute', 17) + t('Enable sound')
      return
    }
    if (speech.state === 'loading' || speech.state === 'playing')
      control.innerHTML = icon('stop', 16) + t('Stop voice')
    else control.innerHTML = icon('reset', 16) + t(speech.state === 'failed' ? 'Retry voice' : 'Replay voice')
  }
  interact() {
    const p = this.player,
      n = p.nearby
    if (this.fleet.riding) {
      this.fleet.disembark(p)
      return
    }
    if (p.seat) {
      p.stand()
      return
    }
    if (!n) return
    p.stop()
    this.interacted = true
    if (n.local) {
      this.change('message')
      p.talking = n.local
      p.heading = Math.atan2(n.local.x - p.x, p.s - n.local.s)
      this.say(n.local.speaker)
    } else if (n.spot) {
      const spot = n.spot,
        sh = spot.shop
      if (spot.kind === 'seat') p.sit(spot)
      else if (spot.kind === 'boat') {
        el('notice').hidden = true
        this.fleet.board(p)
      } else if (spot.note) {
        this.change('message')
        p.observing = spot.note
        if (spot.note.id !== 'orrery') this.notes.add(spot.note.id === 'millstone' ? 'mill' : spot.note.id)
        save('notes', [...this.notes].join(','))
        this.sound.chime()
        this.presentNote()
      } else if (sh) {
        this.change('message')
        const newFind = !this.seen.has(sh.id)
        this.seen.add(sh.id)
        save('visits', [...this.seen].join(','))
        const vendor = p.locals.all.find((local) => local.vendor && local.name === sh.name)
        p.talking = vendor
        p.heading = vendor ? Math.atan2(vendor.x - p.x, p.s - vendor.s) : sh.side * PI * 0.5
        this.sound.chime()
        this.say(sh.id, this.seen.size === shops.length && newFind)
      }
    }
  }
  savePhoto() {
    const g = this.player.g
    const quality = g.quality
    const frameTime = g.uniforms.time.value as number
    if (quality !== 2) g.setQuality(2)
    g.draw(frameTime, this.player.body.root.position)
    this.canvas.toBlob((blob) => {
      if (!blob) {
        this.notice('This browser could not save the frame.')
        return
      }
      const link = document.createElement('a')
      const url = URL.createObjectURL(blob)
      link.href = url
      link.download =
        t('Miralume') +
        ' · ' +
        t(this.fleet.riding ? 'River' : this.player.district) +
        ' · ' +
        Date.now() +
        '.png'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 30000)
      this.sound.chime()
      this.notice('Photo captured')
    }, 'image/png')
    if (quality !== 2) g.setQuality(quality)
  }
  update(dt: number) {
    const p = this.player,
      f = this.fleet
    const zone = t(f.riding ? 'Río Miralume' : p.district)
    this.updateGreetings(dt)
    if (p.talking) p.talking.body.speak(this.sound.speech?.articulation ?? 0)
    if (zone !== this.lastZone) {
      this.lastZone = zone
      this.syncRun()
      const label = el('district')
      label.textContent = zone
      label.classList.remove('enter')
      void label.offsetWidth
      label.classList.add('enter')
    }
    const text = f.riding
      ? t('Return to the landing')
      : p.route.length
        ? ''
        : p.nearby?.local && language === 'zh'
          ? '与' + t(p.nearby.local.name) + '交谈'
          : p.nearby?.spot?.note?.id === 'millstone' && this.notes.has('mill')
            ? t('Watch the millstone')
            : p.nearby?.spot?.note?.id === 'mill' && this.notes.has('mill')
              ? t('Watch the sails')
              : t(p.nearby?.label || '')
    if (text !== this.lastAction) {
      el('interact').hidden = !text
      el('interact').querySelector('span:not(.keys)')!.textContent = text
      this.lastAction = text
    }
    if (p.moving) this.interacted = true
    if (this.interacted) this.hintAge += dt
    el('hints').classList.toggle(
      'dim',
      !!text || !!p.locals.greeting || p.route.length > 0 || this.hintAge > 3.9,
    )
    el('newWalks').hidden =
      this.notes.size > 0 || this.interacted || this.looking || p.route.length > 0 || !!text
    el('walking').hidden = p.route.length === 0 || !p.destination
    if (p.destination) {
      const target = el('walking').querySelector('span')!
      const msg = language === 'zh' ? '正在前往' + t(p.destination) : 'Walking to ' + p.destination
      if (target.textContent !== msg) target.textContent = msg
      const remaining = el('remaining'),
        meters = Math.ceil(p.metersLeft)
      const left = language === 'zh' ? '剩 ' + meters + ' 米' : meters + ' m left'
      if (remaining.textContent !== left) remaining.textContent = left
      const pace = el('pace'),
        label = t(p.jogging ? 'Back to a walk' : 'Switch to a jog')
      if (pace.getAttribute('aria-label') !== label || !pace.title) {
        pace.setAttribute('aria-label', label)
        pace.setAttribute('aria-pressed', String(p.jogging))
        pace.title = label + ' · R'
      }
    }
    el('rideInfo').hidden = !f.riding
    el('pad').hidden = f.riding
    if (f.riding) el('rideBar').querySelector('div')!.style.width = (100 * f.rideTime) / f.duration + '%'
    if (p.arrived) {
      this.sound.tone(659.25, 0.68, 0.04)
      this.sound.tone(987.77, 0.85, 0.028, 0.093)
      p.arrived = ''
    }
  }
}
