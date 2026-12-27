import { type Explorer } from './explorer.ts'
import { inPassage, inStairwell } from './circuit.ts'
import { reef, ridge, REEF, RIDGE } from './trails.ts'
import { falls } from './terrain.ts'
import { shopAt, entrance } from './layout.ts'
import { clamp, random, cos, sin, hypot, min, abs } from './math.ts'
import { Speech } from './speech.ts'

// This part of the Audio Session API is available on newer iPads. It can
// be absent or read-only in an embedded web view.
type AudioSession = { type: string }

// Locally synthesized ambience. Water is filtered pink noise, with an
// independent low-frequency layer and a moving stereo image at each fall.
export class Soundscape {
  enabled = true
  readonly touchInput = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches
  onChange?: () => void
  private session?: { audio: AudioSession; previous: string }
  ctx?: AudioContext
  master?: GainNode
  ambience?: GainNode
  speech?: Speech
  noise?: AudioBuffer
  rush?: GainNode
  hiss?: GainNode
  hum?: GainNode
  pan?: StereoPannerNode
  bubblesAt = 0
  birdsAt = 2.7
  tonesAt = 5.6
  nextWash = 0
  r = random(4771)
  get active() {
    return this.enabled && this.ctx?.state === 'running'
  }
  private mediaPlayback(on: boolean) {
    // iPadOS treats Web Audio as ambient by default. Request media playback
    // for the voices and soundscape together, only while the game has sound.
    try {
      if (!on) {
        const session = this.session
        this.session = undefined
        if (session?.audio.type === 'playback') session.audio.type = session.previous
        return
      }
      if (this.session || !this.touchInput) return
      const audio = (navigator as Navigator & { audioSession?: AudioSession }).audioSession
      if (audio && (audio.type === 'auto' || audio.type === 'ambient')) {
        const previous = audio.type
        audio.type = 'playback'
        this.session = { audio, previous }
      }
    } catch {
      // Continue with ordinary Web Audio when the session type is fixed.
    }
  }
  begin() {
    if (!this.enabled || document.hidden || !window.AudioContext) return
    this.mediaPlayback(true)
    if (this.ctx && this.ctx.state !== 'closed') {
      // Safari can be interrupted after locking the screen or switching apps.
      if (!this.active) void this.ctx.resume().catch(() => this.onChange?.())
      return
    }
    try {
      const ctx = (this.ctx = new AudioContext())
      ctx.onstatechange = () => {
        if (this.ctx !== ctx) return
        if (ctx.state === 'closed') this.mediaPlayback(false)
        this.onChange?.()
      }
      // Try immediately. If autoplay is blocked, begin() retries on a gesture
      // without changing the saved preference or rebuilding the audio graph.
      void ctx.resume().catch(() => this.onChange?.())
      const master = (this.master = ctx.createGain())
      master.gain.value = 0.0001
      master.connect(ctx.destination)
      master.gain.setTargetAtTime(0.37, ctx.currentTime, 0.54)
      const ambience = (this.ambience = ctx.createGain())
      ambience.connect(master)
      this.speech = new Speech(ctx, master, ambience)
      const len = Math.round(ctx.sampleRate * 5.92)
      const buffer = (this.noise = ctx.createBuffer(2, len, ctx.sampleRate))
      for (let c = 0; c < 2; c++) {
        const data = buffer.getChannelData(c)
        let a = 0,
          b = 0,
          d = 0
        for (let i = 0; i < len; i++) {
          const w = this.r(-1, 1)
          a = 0.997 * a + 0.032 * w
          b = 0.968 * b + 0.096 * w
          d = 0.64 * d + 0.32 * w
          data[i] = (a + b + d + 0.17 * w) * min(1, i / 1650, (len - i) / 1650) * 0.7
        }
      }
      this.pan = ctx.createStereoPanner()
      this.pan.connect(ambience)
      const bed = (f: number, w: number, rate: number, subject: AudioNode) => {
        const src = ctx.createBufferSource(),
          filter = ctx.createBiquadFilter(),
          gain = ctx.createGain()
        src.buffer = buffer
        src.loop = true
        src.playbackRate.value = rate
        filter.type = 'bandpass'
        filter.frequency.value = f
        filter.Q.value = w
        gain.gain.value = 0.04
        src.connect(filter)
        filter.connect(gain)
        gain.connect(subject)
        src.start(0, this.r(0, 5))
        return gain
      }
      this.rush = bed(415, 0.41, 0.84, this.pan)
      this.hiss = bed(3900, 0.79, 1.17, this.pan)
      this.hum = bed(153, 0.5, 0.47, ambience)
    } catch {
      void this.ctx?.close().catch(() => {})
      this.ctx = undefined
      this.speech = undefined
      this.mediaPlayback(false)
    }
    this.onChange?.()
  }
  suspend() {
    const ctx = this.ctx
    if (ctx && ctx.state !== 'closed' && ctx.state !== 'suspended') void ctx.suspend().catch(() => {})
    this.mediaPlayback(false)
  }
  toggle() {
    // A first tap on the speaker should unlock sound, not persist a mute.
    this.enabled = !this.active
    if (this.enabled) this.begin()
    else {
      this.speech?.stop()
      this.suspend()
    }
    if (this.ctx && this.master)
      this.master.gain.setTargetAtTime(this.enabled ? 0.37 : 0, this.ctx.currentTime, 0.09)
  }
  tone(freq: number, length: number, gain: number, delay = 0, end = freq, pan = 0, attack = 0.013) {
    const ctx = this.ctx
    if (!ctx || !this.ambience || !this.active) return
    const t = ctx.currentTime + delay
    const osc = ctx.createOscillator(),
      vol = ctx.createGain(),
      stereo = ctx.createStereoPanner()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + length * 0.87)
    vol.gain.setValueAtTime(0.0001, t)
    vol.gain.linearRampToValueAtTime(gain, t + attack)
    vol.gain.exponentialRampToValueAtTime(0.0001, t + length)
    stereo.pan.value = pan
    osc.connect(vol)
    vol.connect(stereo)
    stereo.connect(this.ambience)
    osc.start(t)
    osc.stop(t + length + 0.01)
  }
  chime() {
    this.tone(659.25, 0.64, 0.068)
    this.tone(987.77, 1.1, 0.047, 0.066)
    this.tone(1318.5, 1.64, 0.025, 0.109)
  }
  step(wooden: boolean, running: boolean) {
    const ctx = this.ctx
    if (!ctx || !this.noise || !this.ambience) return
    const f = this.r(0.87, 1.16),
      amp = running ? 0.175 : 0.118,
      t = ctx.currentTime
    const src = ctx.createBufferSource(),
      vol = ctx.createGain(),
      bp = ctx.createBiquadFilter()
    src.buffer = this.noise
    bp.type = 'bandpass'
    bp.frequency.value = (wooden ? 489 : 964) * f
    bp.Q.value = 0.72
    src.connect(bp)
    bp.connect(vol)
    vol.connect(this.ambience)
    vol.gain.setValueAtTime(0.001, t)
    vol.gain.linearRampToValueAtTime(amp * 1.45, t + 0.01)
    vol.gain.exponentialRampToValueAtTime(0.001, t + 0.158)
    src.start(t, this.r(0, 5), 0.21)
    this.tone((wooden ? 177 : 129) * f, 0.164, amp, 0, 65, 0, 0.007)
  }
  update(t: number, p: Explorer, boat: boolean, paused: boolean) {
    if (!this.ctx || !this.active) return
    const ctx = this.ctx,
      r = this.r
    const shop = shopAt(p.x < 0 ? -1 : 1, p.s),
      stonePassage = !p.layer && inPassage(p.x, p.s),
      depths = p.layer === REEF && p.y < -3.5,
      alpine = p.layer === RIDGE,
      inside =
        p.layer === REEF ||
        p.layer === 1 ||
        (!p.layer && (stonePassage || inStairwell(p.x, p.s) || (shop && abs(p.x) > entrance(shop)))),
      wooden = alpine
        ? abs(p.x) < ridge.inner
        : p.layer === REEF
          ? abs(p.x) < reef.mouth && p.district === 'Riverglass Arcade'
          : !stonePassage && inside
    if (p.footstep && !paused && !boat) this.step(!!wooden || (p.s < -25 && abs(p.x) < 13), p.running)
    if (paused || t > this.nextWash) {
      this.nextWash = t + 0.1
      let near = 0,
        pan = 0
      for (const f of falls) {
        const dx = f.x - p.x,
          ds = f.s - p.s,
          d = hypot(dx, ds)
        const weight = f.w / (d + 1.7)
        near += weight
        pan += ((dx * cos(p.yaw) - ds * sin(p.yaw)) / Math.max(d, 0.3)) * weight
      }
      const wind = 0.86 + 0.11 * sin(t * 0.53) + 0.06 * cos(t * 0.73)
      const breeze = (paused ? 0.47 : 1) * wind
      const factor = (depths ? 0.054 : inside ? 0.23 : alpine ? 0.72 : 1) * breeze
      // Soften the falls by 6 dB, with a little more cut on the bright spray.
      // Keep the low river and boat layer independent.
      const waterfall = factor * 0.5
      this.pan!.pan.setTargetAtTime(clamp((pan / near) * 0.69, -0.87, 0.87), ctx.currentTime, 0.36)
      this.rush!.gain.setTargetAtTime(
        waterfall * (0.058 + min(0.61, near * 0.29)) + (alpine ? 0.075 * breeze : 0),
        ctx.currentTime,
        0.28,
      )
      this.hiss!.gain.setTargetAtTime(
        waterfall * 0.7 * (0.039 + min(0.41, near * 0.21)),
        ctx.currentTime,
        0.19,
      )
      this.hum!.gain.setTargetAtTime(
        depths
          ? (0.243 + 0.041 * cos(t * 0.69)) * breeze
          : (boat ? 0.32 + 0.07 * sin(t * 2.2) : alpine ? 0.251 : 0.135) * factor,
        ctx.currentTime,
        0.42,
      )
    }
    if (paused) return
    if (depths) {
      // Air pockets rising outside the glass. The pitch rises briefly
      // as each bubble leaves the plume and collapses.
      if (t > this.bubblesAt) {
        this.bubblesAt = t + r(1.06, 4.66)
        const side = r(-0.81, 0.81)
        for (let i = 0; i < r(2, 6); i++) {
          const f = r(208, 699)
          this.tone(f, 0.096, r(0.006, 0.015), i * 0.119, f * r(1.6, 2.17), side, 0.007)
        }
      }
      return
    }
    if (t > this.birdsAt) {
      this.birdsAt = t + r(6.1, 15.2)
      const f = r(1850, 3190),
        pan = r(-0.8, 0.8),
        level = inside ? 0.004 : r(0.009, 0.021)
      for (let j = 0; j < r(2, 5); j++) {
        const drop = r(0.64, 1.21)
        this.tone(f * drop, 0.119, level, j * 0.177, f * 1.4 * drop, pan, 0.041)
        this.tone(f * drop * 1.36, 0.093, level * 0.81, 0.069 + j * 0.177, f * 0.94 * drop, pan, 0.02)
      }
    }
    if (t > this.tonesAt) {
      this.tonesAt = t + r(12.6, 23.7)
      const notes = r.pick([
        [392, 493.88, 587.33, 783.99],
        [329.63, 440, 659.25],
        [293.66, 440, 587.33, 659.25],
      ])
      for (let j = 0; j < notes.length; j++) {
        const pan = r(-0.45, 0.45),
          delay = j * 0.52
        this.tone(notes[j], 3.44, 0.019, delay, notes[j], pan, 0.07)
        this.tone(notes[j] * 2.005, 2.28, 0.005, delay, notes[j] * 2, pan, 0.026)
        this.tone(notes[j] * 0.5, 4.09, 0.015, delay, notes[j] * 0.5, pan, 0.14)
      }
    }
  }
}
