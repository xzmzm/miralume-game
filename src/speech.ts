import { clipName, type Line } from './dialogue.ts'
import { clamp } from './math.ts'
import { Decoder } from 'minimp3-wasm'
import decoderBytes from 'minimp3-wasm/dist/decoder.opt.wasm'

// The website gets immutable same-origin URLs. The offline edition gets
// embedded bytes instead, with no fetch or connection required.
async function bytesFor(asset: string | Uint8Array<ArrayBuffer>, signal?: AbortSignal) {
  if (typeof asset !== 'string') return asset
  const response = await fetch(asset, { signal })
  if (!response.ok) throw Error('Audio resource unavailable')
  return new Uint8Array(await response.arrayBuffer())
}

export class Speech {
  private ctx: AudioContext
  private master: GainNode
  private ambience: GainNode
  private current?: { source: AudioBufferSourceNode; gain: GainNode; start: number }
  private request = 0
  private download?: AbortController
  private decoder?: Promise<WebAssembly.WebAssemblyInstantiatedSource>
  state: 'idle' | 'loading' | 'playing' | 'failed' = 'idle'
  onChange?: () => void

  constructor(ctx: AudioContext, master: GainNode, ambience: GainNode) {
    this.ctx = ctx
    this.master = master
    this.ambience = ambience
  }

  private async decode(bytes: Uint8Array) {
    // On systems without a working media service, decodeAudioData can hang
    // indefinitely. Try it once, then use the bundled decoder for this session.
    if (!this.decoder) {
      let timer: number | undefined
      try {
        const buffer = await Promise.race([
          // Native decoding takes ownership. Preserve the bytes for replay.
          this.ctx.decodeAudioData(bytes.slice().buffer),
          new Promise<undefined>((resolve) => (timer = window.setTimeout(resolve, 450))),
        ])
        if (buffer) return buffer
      } catch {
        // Unsupported native codec. Fall through to the same offline decoder.
      } finally {
        clearTimeout(timer)
      }
    }
    this.decoder ??= bytesFor(decoderBytes)
      .then((bytes) => WebAssembly.instantiate(bytes))
      .catch((error) => {
        this.decoder = undefined
        throw error
      })
    const { instance } = await this.decoder
    const decoder = new Decoder(instance.exports, bytes)
    const { pcm, samplingRate, numChannels } = decoder.decode(Math.ceil(decoder.duration) + 1)
    // All voice assets are mastered in mono by scripts/voices.mjs.
    if (numChannels !== 1 || !pcm.length) throw Error('Invalid voice recording')
    const buffer = this.ctx.createBuffer(1, pcm.length, samplingRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < pcm.length; i++) samples[i] = pcm[i] / 32768
    return buffer
  }

  async play(line: Line, volume: number) {
    this.stop()
    if (!volume) return
    const ticket = this.request
    const ctx = this.ctx
    this.state = 'loading'
    this.onChange?.()
    try {
      const asset = (await import(`../assets/voices/${clipName(line)}.mp3`)).default
      if (ticket !== this.request) return
      this.download = new AbortController()
      const bytes = await bytesFor(asset, this.download.signal)
      if (ticket !== this.request) return
      this.download = undefined
      const buffer = await this.decode(bytes)
      if (ticket !== this.request) return
      const source = ctx.createBufferSource()
      const gain = ctx.createGain()
      const start = ctx.currentTime + 0.06
      source.buffer = buffer
      gain.gain.value = 1.65 * volume
      source.connect(gain).connect(this.master)
      source.onended = () => {
        gain.disconnect()
        if (ticket !== this.request) return
        this.current = undefined
        this.stop()
      }
      this.ambience.gain.setTargetAtTime(0.36, ctx.currentTime, 0.065)
      source.start(start)
      this.current = { source, gain, start }
      this.state = 'playing'
    } catch {
      if (ticket !== this.request) return
      // The full subtitle and Continue button work without a decoder.
      this.ambience.gain.setTargetAtTime(1, ctx.currentTime, 0.28)
      this.state = 'failed'
    }
    this.onChange?.()
  }

  stop() {
    // Cancel pending decodes as well as fading the active source.
    this.request++
    this.download?.abort()
    this.download = undefined
    if (this.state === 'idle') return
    const t = this.ctx.currentTime
    if (this.current) {
      this.current.gain.gain.setTargetAtTime(0, t, 0.009)
      this.current.source.stop(t + 0.05)
      this.current = undefined
    }
    this.ambience.gain.setTargetAtTime(1, t, 0.28)
    this.state = 'idle'
    this.onChange?.()
  }

  // Sample the recording on the audio clock, so pauses and dropped frames
  // don't leave the speaker's mouth moving independently of the words.
  get articulation() {
    const buffer = this.current?.source.buffer
    if (!this.current || !buffer || this.ctx.state !== 'running') return 0
    const pos = Math.floor((this.ctx.currentTime - this.current.start) * buffer.sampleRate)
    if (pos < 0 || pos >= buffer.length) return 0
    const samples = buffer.getChannelData(0)
    const end = Math.min(pos + Math.ceil(buffer.sampleRate * 0.042), samples.length)
    let power = 0
    for (let i = pos; i < end; i++) power += samples[i] * samples[i]
    return clamp((Math.sqrt(power / (end - pos)) - 0.009) * 4.9) ** 0.74
  }
}
