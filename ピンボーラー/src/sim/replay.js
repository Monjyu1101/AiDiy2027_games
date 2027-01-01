import {Match,NUDGES} from './match.js'
import {DT, HZ} from './physics.js'
import {clamp} from '../math.js'

// Only physical switches and the assist choice affect simulation. Store each
// transition once; camera angles, sounds, and graphics can change on playback.
const VERSION = 4
const MAX_TICKS = HZ * 60 * 45
const MAX_CHANGES = 48000
const SLOW = 16
const INTERVAL = HZ / 4
const CHECKPOINT = 5 * HZ
const MAX_MOMENTS = 2048
export const MOMENTS = ['スキルショット', 'ループ', 'スパイラル', '龍星ラッシュ', 'ジャックポット', '龍門']

function moment(events) {
  let id = -1
  for (const e of events) {
    if (e.type === 'skill') id = Math.max(id, 0)
    if (e.type === 'rail' && e.id !== 2) id = Math.max(id, 1 + e.id)
    if (e.type === 'rush') id = Math.max(id, 3)
    if (e.type === 'jackpot') id = 4
    if (e.type === 'ring') id = 5
  }
  return id
}

export class Recorder {
  constructor(match) {
    this.version = !match.rings ? 1 : match.railContacts ? 3 : 2
    this.seed = match.seed
    this.mode = match.mode
    this.changes = []
    this.last = -1
    this.available = true
    this.times = []
    this.moments = []
    this.duration = 0
  }

  record(match, bits) {
    if (!this.available) return
    if (this.version===3 && (bits&NUDGES)) {
      // Widen the packed switches at the first nudge. Prior recordings and
      // unfinished games without that switch still use the compact layout.
      for (let i=0;i<this.changes.length;i++) {
        const old = this.changes[i]
        this.changes[i] = ((old>>5)<<8) | (old&31)
      }
      this.version = VERSION
    }
    const code = bits + (match.slow ? SLOW : 0)
    if (match.tick >= MAX_TICKS || this.changes.length >= MAX_CHANGES) {
      this.available = false
      return
    }
    // Sparse elapsed time includes the slowed approaches and waiting at the
    // plunger. The seek bar is in real seconds, independent of playback speed.
    if (match.tick % INTERVAL === 0) this.times.push(Math.round(this.duration * 1000))
    this.duration += DT / match.rate
    if (this.moments.length < MAX_MOMENTS && match.events.length) {
      const id = moment(match.events)
      if (id !== -1) this.moments.push(match.tick * 8 + id)
    }
    if (code === this.last) return
    this.last = code
    this.changes.push(match.tick * (this.version>=4 ? 256 : 32) + code)
  }

  snapshot(match) {
    if (!this.available || !this.changes.length) return null
    return {
      v: this.version, seed: this.seed, mode: this.mode, end: match.tick,
      score: match.score, changes: this.changes.slice(),
      times: [...this.times, Math.round(this.duration * 1000)], moments: this.moments.slice()
    }
  }

  close(match) {
    return match.phase === 'over' ? this.snapshot(match) : null
  }
}

export function validTape(data) {
  if (!data || !Number.isInteger(data.v) || data.v < 1 || data.v > VERSION || !['arcade', 'time'].includes(data.mode) ||
      !(Number.isInteger(data.seed) && data.seed >= 0 && data.seed <= 0xffffffff) ||
      !(Number.isInteger(data.end) && data.end > 0 && data.end <= MAX_TICKS) ||
      !(Number.isSafeInteger(data.score) && data.score >= 0) ||
      !Array.isArray(data.changes) || data.changes.length < 1 || data.changes.length > MAX_CHANGES ||
      data.changes[0] >= (data.v>=4 ? 256 : 32)) return false
  const shift = data.v>=4 ? 8 : 5
  let previous = -1
  let nudged = false
  for (const x of data.changes) {
    if (!Number.isInteger(x) || x < 0 || x >= (data.end<<shift) || (x >> shift) <= previous) return false
    previous = x >> shift
    if (x&NUDGES) nudged = true
  }
  if (data.v>=4 && !nudged) return false
  // Earlier v1 recordings did not include the optional timeline.
  if (data.times !== undefined) {
    const times = data.times
    if (!Array.isArray(times) || times.length !== Math.ceil(data.end / INTERVAL) + 1 || times[0] !== 0) return false
    for (let i = 1; i < times.length; i++) {
      const ticks = Math.min(INTERVAL, data.end - (i - 1) * INTERVAL)
      const delta = times[i] - times[i - 1]
      const min = 1000 * DT * ticks
      if (!Number.isSafeInteger(times[i]) || delta < min - 1 || delta > min / .44 + 1) return false
    }
  }
  if (data.moments !== undefined) {
    if (!Array.isArray(data.moments) || data.moments.length > MAX_MOMENTS) return false
    let previous = -1
    for (const x of data.moments) {
      if (!Number.isInteger(x) || x < 0 || x >= data.end * 8 || (x & 7) >= (data.v === 1 ? 5 : MOMENTS.length) ||
          (x >> 3) <= previous) return false
      previous = x >> 3
    }
  }
  return true
}

function copyBall(ball) {
  if (!ball) return null
  const result = {...ball, contact:ball.contact.slice()}
  if (ball.boostLine) result.boostLine = {...ball.boostLine}
  if (ball.ride) {
    const f = ball.ride.frame
    result.ride = {...ball.ride, frame: {
      center:f.center.clone(), forward:f.forward.clone(), up:f.up.clone(), right:f.right.clone()
    }}
  }
  return result
}

// These are short-lived, in-memory checkpoints, never trusted save data.
// Capture solver contacts, the RNG stream and the articulated wire frame too.
export function copyMatch(m) {
  const clone = Object.assign(Object.create(Match.prototype),m)
  clone.random = m.random.copy()
  clone.stats = {...m.stats}
  clone.balls = m.balls.map(copyBall)
  clone.departed = clone.balls.find(b => b.id === m.departed?.id) || copyBall(m.departed)
  for (const name of ['bats','spawn','events']) clone[name] = m[name].map(item => ({...item}))
  return clone
}

export class Playback {
  constructor(tape) {
    if (!validTape(tape)) throw Error('リプレイのデータが正しくありません。')
    this.tape = tape
    this.shift = tape.v>=4 ? 8 : 5
    this.checkpoints = []
    this.duration = tape.times ? tape.times.at(-1) * .001 : tape.end / HZ
    this.moments = (tape.moments || []).map(code => ({
      time: this.seconds(code >> 3), tick: code >> 3, id:code & 7
    }))
    this.rewind()
  }

  seconds(tick = this.match.tick) {
    const {times, end} = this.tape
    if (!times) return clamp(tick, 0, end) * DT
    const i = clamp(Math.floor(tick / INTERVAL), 0, times.length - 2)
    const t = clamp((tick - i * INTERVAL) / Math.min(INTERVAL, end - i * INTERVAL), 0, 1)
    return (times[i] + t * (times[i + 1] - times[i])) * .001
  }

  tickAt(seconds) {
    const {times, end} = this.tape
    if (!times) return clamp(Math.round(seconds * HZ), 0, end)
    const ms = clamp(seconds, 0, this.duration) * 1000
    let a = 0, b = times.length - 1
    while (b > a + 1) {
      const mid = (a + b) >> 1
      if (times[mid] <= ms) a = mid
      else b = mid
    }
    const t = (ms - times[a]) / (times[b] - times[a])
    return Math.round(a * INTERVAL + t * Math.min(INTERVAL, end - a * INTERVAL))
  }

  nextMoment() {
    const after = this.seconds() + 1.11
    return this.moments.find(m => m.time > after) || this.moments[0]
  }
  rewind() {
    // Before v2, pressing the launcher on a rail did not award a gate bonus.
    // In v3 ball contacts extend to wire forms and their landing zones.
    this.match = new Match({...this.tape, rings:this.tape.v >= 2, railContacts:this.tape.v >= 3})
    this.index = 0
    this.bits = 0
    this.finished = false
  }
  advance(beforeStep) {
    if (this.finished) return
    const m = this.match
    const next = this.tape.changes[this.index]
    if (next !== undefined && m.tick === (next >> this.shift)) {
      this.bits = next & ((1<<this.shift)-1)
      this.index++
    }
    m.slow = !!(this.bits & SLOW)
    beforeStep?.(m,this.bits & ~SLOW)
    m.step(this.bits & ~SLOW)
    this.finished = m.tick >= this.tape.end || m.phase === 'over'
    if (m.tick % CHECKPOINT === 0 && m.tick / CHECKPOINT > this.checkpoints.length && !this.finished) {
      this.checkpoints.push({match:copyMatch(m),index:this.index,bits:this.bits})
    }
  }
  get accurate() {
    const m = this.match
    return this.finished && m.tick === this.tape.end && m.phase === 'over' && m.score === this.tape.score
  }
  // Recreate a short run-up for practice. Checkpoints are immutable and
  // safe to share, but the source playhead and actual solver state stay put.
  segment(steps,beforeStep) {
    const reader = Object.assign(Object.create(Playback.prototype),this)
    reader.checkpoints = this.checkpoints.slice()
    reader.match = copyMatch(this.match)
    reader.seek(this.match.tick - steps)
    while (!reader.finished && reader.match.tick < this.match.tick) reader.advance(beforeStep)
    return reader.match
  }
  seek(tick) {
    const at = Math.round(clamp(tick, 0, this.tape.end))
    const point = this.checkpoints[Math.min(Math.floor(at / CHECKPOINT),this.checkpoints.length) - 1]
    if (point && (at < this.match.tick || point.match.tick > this.match.tick)) {
      this.match = copyMatch(point.match)
      this.index = point.index
      this.bits = point.bits
      this.finished = false
    } else if (at < this.match.tick) this.rewind()
    while (this.match.tick < at && !this.finished) this.advance()
    return this.match
  }
}
