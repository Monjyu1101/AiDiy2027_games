import {clamp} from '../math.js'
import {LOOPING, RATE} from './effects.js'

function gainNode(ctx, parent, level = 1) {
  const node = ctx.createGain()
  node.gain.value = level
  node.connect(parent)
  return node
}

function toward(param, value, at, tau = .024) {
  if (tau > 0) param.setTargetAtTime(value, at, tau)
  else param.setValueAtTime(value, at)
}

function softLimit() {
  const curve = new Float32Array(8193)
  for (let i = 0; i < curve.length; i++) {
    const x = 2 * i / (curve.length - 1) - 1
    const a = Math.abs(x)
    curve[i] = Math.sign(x) * (a < .68 ? a : .68 + .27 * Math.tanh((a - .68) / .27))
  }
  return curve
}

// Same signal path for the live game and OfflineAudioContext checks.
// The final limiter runs before master gain so mute always means digital zero.
export class Mixer {
  constructor(ctx, bank, songs, settings) {
    this.ctx = ctx
    // Offline exports submit multiple frames before the rendering thread
    // starts. Real-time play always uses the device sample clock.
    this.cursor = null
    this.settings = settings
    this.out = gainNode(ctx, ctx.destination, 0)
    this.limit = ctx.createWaveShaper()
    this.limit.curve = softLimit()
    this.limit.connect(this.out)
    this.dynamics = ctx.createDynamicsCompressor()
    this.dynamics.threshold.value = -10
    this.dynamics.knee.value = 7
    this.dynamics.ratio.value = 8
    this.dynamics.attack.value = .003
    this.dynamics.release.value = .128
    this.dynamics.connect(this.limit)
    this.fx = gainNode(ctx, this.dynamics)
    this.bgm = gainNode(ctx, this.dynamics)
    this.background = false
    this.songs = songs
    this.buffers = {}
    this.voices = new Set()
    this.played = {}
    this.stems = {}
    this.tracks = {}
    for (const [name, pcm] of Object.entries(bank)) {
      const sample = ctx.createBuffer(1, pcm.length, RATE)
      const target = sample.getChannelData(0)
      for (let i = 0; i < pcm.length; i++) target[i] = pcm[i] / 32768
      this.buffers[name] = sample
    }
    this.updateSettings(true)
    const at = ctx.currentTime + .009
    for (const key of LOOPING) this.tracks[key] = this.loop(this.buffers[key], this.fx, at, true)
    // Start paired music stems on precisely the same sample.
    for (const [name, buffer] of Object.entries(songs)) this.stems[name] = this.loop(buffer, this.bgm, at)
  }

  get time() { return this.cursor ?? this.ctx.currentTime }

  updateSettings(reset = false) {
    const s = this.settings, t = this.time
    const change = (param, gain) => {
      param.cancelScheduledValues(t)
      toward(param, gain, t, gain && !reset ? .032 : 0)
    }
    change(this.out.gain, s.mute || this.background ? 0 : s.master / 100)
    change(this.fx.gain, s.effects / 100)
    change(this.bgm.gain, s.music / 100)
  }

  loop(buffer, parent, time, spatial = false) {
    const gain = gainNode(this.ctx, parent, 0)
    const src = this.ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    const pan = spatial ? this.ctx.createStereoPanner() : null
    if (pan) {
      src.connect(pan)
      pan.connect(gain)
    } else src.connect(gain)
    src.start(time)
    return {src, gain, pan, volume: 0, rate: 1, position: 0}
  }

  // Small changes are coalesced to keep the audio queue short on fast displays.
  bed(name, volume, rate = 1, pan = 0, at = this.time) {
    const tr = this.tracks[name]
    if (!tr) return
    if (Math.abs(tr.volume - volume) > .001 || (volume === 0 && tr.volume > 0)) {
      toward(tr.gain.gain, tr.volume = volume, at, .047)
    }
    if (Math.abs(tr.rate - rate) > .014) toward(tr.src.playbackRate, tr.rate = rate, at, .036)
    if (Math.abs(tr.position - pan) > .025) toward(tr.pan.pan, tr.position = pan, at, .035)
  }

  still() {
    for (const key of LOOPING) this.bed(key, 0)
  }

  music(title, orbit, rush, dragonclock = 0, at = this.time) {
    for (const [id, v] of Object.entries({title, orbit, rush, dragonclock})) {
      const tr = this.stems[id]
      if (tr && tr.volume !== v) toward(tr.gain.gain, tr.volume = v, at, v > 0 ? .16 : .078)
    }
  }

  one(key, level, pan = 0, rate = 1, when = this.time, group = 'play') {
    const sample = this.buffers[key]
    if (!sample || level <= 0 || !this.settings.effects || (this.cursor === null && this.voices.size >= 44)) return
    const source = this.ctx.createBufferSource()
    source.buffer = sample
    source.playbackRate.value = clamp(rate, .25, 3)
    const panner = this.ctx.createStereoPanner()
    panner.pan.value = clamp(pan, -1, 1)
    const gain = gainNode(this.ctx, this.fx, level)
    source.connect(panner)
    panner.connect(gain)
    const voice = {source, gain, group, end: when + sample.duration / source.playbackRate.value}
    this.voices.add(voice)
    source.onended = () => {
      source.disconnect()
      panner.disconnect()
      gain.disconnect()
      this.voices.delete(voice)
    }
    source.start(when)
    this.played[key] = (this.played[key] || 0) + 1
  }

  cancel(group) {
    const t = this.time
    for (const item of this.voices) {
      if (item.end <= t || (group && group !== item.group)) continue
      item.end = t + .046
      item.gain.gain.setTargetAtTime(0, t, .008)
      item.source.stop(item.end)
    }
  }
}
