import {RATE} from '../../src/audio/effects.js'
import {stream as randomStream, sat as saturate, TAU} from '../../src/math.js'

export const note = midi => 440 * 2 ** ((midi - 69) / 12)
export const tick = t => Math.round(t * RATE)
export const sine = n => Math.sin(TAU * n)
export const buffer = t => new Float32Array(tick(t))

export function peak(samples) {
  let value = 0
  for (const sample of samples) value = Math.max(value, Math.abs(sample))
  return value
}

export function normalize(data, level = .88, fade = .008) {
  const gain = level / Math.max(peak(data), 1e-8)
  for (let i = 0; i < data.length; i++) {
    const edge = fade ? saturate(Math.min(i / 6, (data.length - 1 - i) / (fade * RATE))) : 1
    data[i] *= edge * gain
  }
  return data
}

export class Sample {
  constructor(length, seed = 1) {
    this.data = buffer(length)
    this.random = randomStream(seed)
  }

  voice(at, duration, fn) {
    const start = tick(at), end = Math.min(start + tick(duration), this.data.length)
    for (let i = start; i < end; i++) {
      const t = (i - start) / RATE
      this.data[i] += fn(t, i - start)
    }
    return this
  }

  // A damped oscillator with an optional transient pitch drop. Integrate
  // instantaneous frequency into phase to avoid clicks during fast sweeps.
  ping(at, freq, gain, decay, bend = 0, attack = .00059, tau = .022) {
    const life = decay * 6.7
    return this.voice(at, life, t => {
      const phase = freq * t + bend * tau * (1 - Math.exp(-t / tau))
      return gain * sine(phase) * Math.exp(-t / decay) * saturate(t / attack)
    })
  }

  noise(at, gain, decay, lowHz = 28, highHz = 6800) {
    let low = 0, high = 0
    const a = 1 - Math.exp(-TAU * lowHz / RATE), b = 1 - Math.exp(-TAU * highHz / RATE)
    return this.voice(at, decay * 7, t => {
      const w = this.random() * 2 - 1
      low += (w - low) * a
      high += (w - high) * b
      return (high - low) * gain * Math.exp(-t / decay) * saturate(t * 14000)
    })
  }

  modes(at, frequencies, strength, decay, gain = 1) {
    frequencies.forEach((f, i) => this.ping(at, f, strength[i] * gain, decay * (1 + (i % 3) * .2)))
    return this
  }

  // Coupled cabinet and mounting plate resonances.
  knock(at, amount = 1, pitch = 1) {
    this.ping(at, 97 * pitch, .74 * amount, .041, 84)
    this.ping(at, 223 * pitch, .51 * amount, .033, 46)
    this.ping(at, 534 * pitch, .35 * amount, .016, 121)
    this.ping(at, 823 * pitch, .24 * amount, .018)
    this.noise(at, amount * .96, .009, 323, 4700)
    return this
  }

  click(at, amount = 1) {
    return this.noise(at, 1.31 * amount, .0041, 1273, 11200)
      .modes(at, [1367, 2812, 3225, 5342], [.51, .325, .17, .104], .0073, amount)
  }

  bell(at, key, amount = 1, tail = .22) {
    const f = note(key)
    this.ping(at, f, amount, tail, .008 * f, .0033)
    this.ping(at, 2.003 * f, .25 * amount, tail * .58)
    this.ping(at, 3.01 * f, .16 * amount, tail * .23)
    this.ping(at, .5 * f, .34 * amount, tail * .85)
    return this
  }

  run(keys, at, gap, amount, tail) {
    keys.forEach((k, i) => this.bell(at + gap * i, k, amount * (i % 2 === 0 ? 1 : .8), tail))
    return this
  }

  smear(time, amount) {
    const d = tick(time)
    for (let i = d; i < this.data.length; i++) this.data[i] += this.data[i - d] * amount
    return this
  }

  finish(level = .86, drive = .95) {
    for (let i = 0; i < this.data.length; i++) this.data[i] = Math.tanh(this.data[i] * drive)
    return normalize(this.data, level)
  }
}
