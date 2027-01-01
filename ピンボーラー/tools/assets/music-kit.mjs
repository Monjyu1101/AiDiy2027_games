import {RATE} from '../../src/audio/effects.js'
import {randomStream, saturate} from '../../src/math.js'
import {Sample, normalize, note, sine, tick} from './synth.mjs'

function cymbal(sec, short) {
  const s = new Sample(sec, short ? 164 : 913)
  const modes = [349, 512, 731, 874, 1051, 1431, 1817]
  let a = 0, b = 0, c = 0
  s.voice(0, sec, t => {
    let metal = 0
    for (const f of modes) metal += sine(t * f) > 0 ? .153 : -.153
    const w = (s.random() - .5) * 1.13 + metal * .36 + sine(7004 * t) * .059
    a += .39 * (w - a)
    b += .84 * (w - b)
    c += .27 * (b - a - c)
    const r = short ? 48 : sec > .78 ? 2.53 : 6.84
    return (b - a - c) * (1 + .122 * sine(t * 29)) * Math.exp(-r * t)
  })
  return s.finish(.9, 1.06)
}

export function drums() {
  const kick = new Sample(.47).ping(0, 51, 1.4, .124, 149, .001, .026).ping(0, 54, .51, .17)
    .ping(.001, 125, .62, .029, 414, .001, .008).noise(.001, .71, .008, 902, 6908)
    .ping(.0015, 1967, .17, .006).finish(.97, 1.16)
  const snare = new Sample(.61).noise(0, 1.18, .102, 1306, 10933)
    .noise(.002, .77, .091, 356, 6371).noise(.014, .36, .066, 1996, 9240)
    .ping(.001, 183, .91, .061, 135, .0008, .009)
    .ping(.001, 336, .43, .043, 92).ping(.001, 206, .32, .067, 74)
    .ping(0, 727, .36, .011).smear(.026, .14).smear(.0543, .181).finish(.91, 1.16)
  const clap = new Sample(.52, 10).noise(0, .8, .009, 764, 3851)
    .noise(.013, 1, .009, 824, 3851).noise(.021, .91, .013, 936, 4515)
    .noise(.036, .96, .062, 823, 5399).smear(.071, .24).finish(.87)
  const rim = new Sample(.157, 517).noise(.001, .41, .012, 2400, 8123)
    .modes(0, [575, 1208, 1940, 2650], [.6, .42, .17, .15], .016).finish(.81)
  const set = {kick, snare, clap, rim, hat: cymbal(.14, true), open: cymbal(.49), crash: cymbal(1.97)}
  for (let i = 0; i < 4; i++) {
    const f = [74, 98, 124, 155][i]
    const s = new Sample(.96, 8173 + i).noise(.001, .58, .015, 157, 3579)
      .noise(.006, .61, .164, 43, 1665).ping(.001, f, 1.07, .151, f * .54, .0013, .016)
      .ping(.002, f * 1.51, .49, .133, f * .418)
      .ping(.001, f * 2.07, .36, .072, f * .79).ping(.001, f * 4.7, .176, .037, f * .61)
      .smear(.06, .147)
    set['tom' + i] = s.finish(.96, 1.01)
  }
  const riser = new Sample(2.65, 147)
    .noise(0, .81, .418, 114, 9360)
    .ping(.14, 174, .082, .65, 792, .061, .65).finish(.92)
  set.sweep = riser.reverse()
  return set
}

// Softened sawtooth around the oscillator discontinuity.
function ramp(t, delta) {
  let y = 2 * t - 1
  if (t < delta) {
    const x = t / delta - 1
    y += x * x
  } else if (t > 1 - delta) {
    const x = (t - 1) / delta + 1
    y -= x * x
  }
  return y
}
function osc(phase, delta) { return ramp(phase - Math.floor(phase), delta) }
function tri(phase) { return 1 - 4 * Math.abs(.5 - (phase - Math.floor(phase))) }

const kinds = {
  bass: [.002, .051], growl: [.001, .044], pad: [.14, .66],
  wire: [.0014, .309], pluck: [.002, .168], lead: [.014, .175],
  chime: [.002, .49], guitar: [.003, .109], brass: [.012, .15]
}

function render(kind, key, forSeconds, slide) {
  const f = note(key)
  const step = f / RATE
  const [attack, release] = kinds[kind]
  const samples = new Float32Array(tick(forSeconds + release))
  const noise = randomStream(938 * Math.round(key))
  const detune = 1 + .00217
  let a = 0, b = 0, c = 0, phase = 0, over = 0
  for (let i = 0; i < samples.length; i++) {
    const t = i / RATE
    const vibrato = kind === 'lead' ? .0056 * sine(t * 5.88) * saturate((t - .1) * 4.7) : 0
    const delta = step * (1 + vibrato + slide * Math.exp(-34 * t))
    phase += delta
    over += delta * detune
    let x = 0
    const d = Math.exp(-13 * t)
    switch (kind) {
      case 'bass': {
        const tone = .32 * osc(phase, step) + .25 * osc(2 * over + .4, 2 * step) + .31 * tri(phase)
        a += (.088 + .19 * d) * (tone - a)
        b += (.11 + .26 * d) * (a - b)
        x = Math.tanh(1.57 * b + sine(phase * .5) * .64 + .29 * sine(phase))
        x *= .65 + .35 * d
        break
      }
      case 'growl': {
        const saw = osc(phase, delta) + .76 * osc(phase * .993, delta) - .32 * osc(over * 2, delta * 2)
        a += (.085 + .29 * d) * (saw - a)
        b += (.053 + .22 * d) * (a - b)
        x = Math.tanh(b * 2.9) * (.78 + .22 * d)
        break
      }
      case 'pad': {
        const saw = .65 * osc(phase * .994, step) + .59 * osc(phase * 1.0041 + .24, step) +
          .47 * osc(phase + .59, step) + .3 * osc(over * 2, 2 * step)
        const filter = .116 + .038 * sine(t * .43)
        a += filter * (saw - a)
        b += filter * (a - b)
        x = b * (.88 + .12 * sine(t * 1.13)) + .12 * sine(phase)
        break
      }
      case 'wire': {
        // Bright plucked string, with slight inharmonic overtones.
        const pick = (noise() * 2 - 1) * Math.exp(-163 * t)
        const p = phase + .034 * Math.exp(-66 * t)
        x = sine(p) + (.37 + .3 * d) * sine(p * 2.008) + (.26 + .28 * d) * sine(p * 3.016)
        x += .39 * Math.exp(-17 * t) * sine(p * 5.09) + .23 * d * sine(7.17 * p) + .94 * pick
        x = Math.tanh(x * 1.02) * Math.exp(-3.6 * t)
        break
      }
      case 'pluck': {
        const wave = osc(phase, delta) * .8 + .32 * tri(over) - .39 * osc(2 * phase + .3, step * 2)
        const filter = .052 + .58 * Math.exp(-26 * t)
        a += filter * (wave - a)
        b += filter * (a - b)
        x = (b + .33 * sine(phase)) * Math.exp(-6.74 * t)
        break
      }
      case 'lead': {
        const chorus = .51 * osc(phase, delta) + .39 * osc(over + .2, delta) +
          .23 * osc(phase * .996 + .46, step) + .2 * osc(phase * 2, step * 2)
        const wave = Math.tanh(1.62 * (chorus + .29 * sine(phase + .04 * sine(phase * 2))))
        const filter = .201 + .096 * d
        a += filter * (wave - a)
        b += .364 * (a - b)
        x = b * (.81 + .19 * Math.exp(-4 * t))
        break
      }
      case 'chime':
        x = sine(phase + .247 * sine(phase * 3.003) * d) * Math.exp(-2.55 * t)
        x += .37 * sine(phase * 2.002) * Math.exp(-4 * t)
        break
      case 'guitar': {
        const buzz = .67 * osc(phase, delta) + .48 * osc(phase * 1.4987, 1.5 * delta) +
          .48 * osc(over, step) + .32 * tri(phase * 2) + (noise() - .5) * d * .16
        a += .19 * (buzz - a)
        const drive = Math.tanh(4.05 * a)
        b += .38 * (drive - b)
        c += .018 * (b - c)
        x = (b - c) * (.73 + .27 * d)
        break
      }
      case 'brass': {
        const tone = .66 * osc(phase, delta) + .37 * osc(over * 2, 2 * delta) +
          .23 * osc(phase * .992, delta) + .29 * tri(over * .5)
        a += (.138 + .32 * Math.exp(-10 * t)) * (tone - a)
        x = a * (.54 + .46 * d)
        break
      }
    }
    const env = saturate(t / attack) * saturate(1 - (t - forSeconds) / release) ** 2
    samples[i] = x * env
  }
  return normalize(samples, .95)
}

function stereo(length) { return [new Float32Array(length), new Float32Array(length)] }

export class Track {
  constructor(bpm, bars) {
    this.bars = bars
    this.unit = 15 / bpm
    this.n = tick(this.unit * 16 * bars)
    this.rhythm = stereo(this.n)
    this.band = stereo(this.n)
    this.echo = stereo(this.n)
    this.cache = new Map()
  }

  mix(data, step, gain, pan = 0, echo = 0, beat = false) {
    const start = (tick(step * this.unit) + this.n) % this.n
    const [l, r] = beat ? this.rhythm : this.band
    const [el, er] = this.echo
    const left = gain * Math.sqrt(1 - pan), right = gain * Math.sqrt(1 + pan)
    for (let i = 0, j = start; i < data.length; i++, j++) {
      if (j === this.n) j = 0
      const a = data[i] * left, b = data[i] * right
      l[j] += a
      r[j] += b
      if (echo) {
        el[j] += a * echo
        er[j] += b * echo
      }
    }
  }

  play(kind, step, key, length, gain, pan = 0, echo = 0, slide = 0) {
    const cacheKey = [kind, key, length, slide].join('/')
    if (!this.cache.has(cacheKey)) this.cache.set(cacheKey, render(kind, key, length * this.unit, slide))
    this.mix(this.cache.get(cacheKey), step, gain, pan, echo)
  }

  finish(drive = 1, pump = .25) {
    const result = new Float32Array(this.n * 2)
    const short = tick(.039), medium = tick(.067), long = tick(this.unit * 3)
    let lpfL = 0, lpfR = 0, subL = 0, subR = 0
    const [l, r] = this.band
    const [el, er] = this.echo
    const [dl, dr] = this.rhythm
    for (let j = 0; j < this.n; j++) {
      const original = (j + this.n - long) % this.n
      const tail = (j + this.n - long * 2) % this.n
      const shortTap = (j + this.n - short) % this.n
      const midTap = (j + this.n - medium) % this.n
      lpfL += .32 * (er[original] + .34 * el[tail] - lpfL)
      lpfR += .32 * (el[original] + .34 * er[tail] - lpfR)
      const duck = 1 - pump * Math.exp(-(j % tick(this.unit * 4)) / 3680)
      const left = dl[j] + duck * (l[j] + lpfL + .115 * r[shortTap] - .074 * l[midTap])
      const right = dr[j] + duck * (r[j] + lpfR + .117 * l[midTap] - .07 * r[shortTap])
      subL += .00275 * (left - subL)
      subR += .00275 * (right - subR)
      result[j * 2] = .91 * Math.tanh((left - subL) * drive)
      result[j * 2 + 1] = .91 * Math.tanh((right - subR) * drive)
    }
    return result
  }
}
