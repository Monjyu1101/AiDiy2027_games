import {clamp, mix, randomStream, saturate} from '../math.js'
import {RATE, unpack} from './effects.js'
import {Mixer} from './mixer.js'

const levels = {
  cursor: .34, accept: .432, back: .37, view: .34, draw: .48, notch: .204,
  max: .51, launch: .82, gate: .39, flip: .685, release: .424, strike: .73,
  rubber: .56, wall: .43, post: .48, steel: .6, sling: .72, bumper: .88,
  lane: .39, target: .71, rail: .7, exit: .75, boost: .83, bank: .58, skill: .598,
  level: .562, charged: .421, rush: .79, spawn: .587, jackpot: .772, calm: .44,
  chime: .62, ring:.76, nudge:.82,
  lostExtra: .53, save: .647, drain: .747, ready: .47, finish: .593, record: .673, unstick: .48
}
const active = ['play', 'demo', 'replay']
const globalEvents = new Set(['save', 'drain', 'ready', 'level', 'charged', 'rush', 'calm',
  'jackpot', 'skill', 'bank', 'max', 'draw', 'launch', 'boost','chime','ring'])
const variable = new Set(['strike', 'rubber', 'wall', 'post', 'steel', 'sling', 'flip', 'release', 'gate'])

export function position(e, director) {
  if (director.table) return clamp(e.x / 11, -.95, .95)
  const camera = director.camera, matrix = camera.matrixWorld.elements
  const x = e.x - camera.position.x - e.nx * .48
  const z = e.z - camera.position.z - e.nz * .48
  const side = x * matrix[0] + z * matrix[2]
  return clamp(side / Math.max(.69, Math.hypot(x, z)), -.94, .94)
}

export class Sound {
  constructor(settings) {
    this.settings = settings
    this.mixer = null
    this.songs = {}
    this.page = 'home'
    this.enabled = false
    this.inSession = false
    this.frozen = this.rush = false
    this.random = randomStream(497)
    this.last = {}
    this.notch = 0
  }

  async prepare() {
    // Decode before play so a first bumper hit never waits for disk I/O.
    const reader = new OfflineAudioContext(2, 1, RATE)
    const songs = ['title', 'orbit', 'rush', 'dragonclock'].map(async name => {
      const buffer = await window.desktop.music(name)
      this.songs[name] = await reader.decodeAudioData(buffer)
    })
    const effects = window.desktop.effects().then(b => { this.bank = unpack(b) })
    await Promise.all([effects, ...songs])
    this.enabled = true
  }

  unlock() {
    if (!this.enabled) return
    if (!this.mixer) {
      try {
        const ctx = new AudioContext({latencyHint: 'interactive'})
        this.mixer = new Mixer(ctx, this.bank, this.songs, this.settings)
        this.music()
      } catch (error) {
        this.enabled = false
        console.warn('音声出力を開始できませんでした', error)
        return
      }
    }
    const ctx = this.mixer.ctx
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  }

  music() {
    if (!this.mixer) return
    const title = !this.inSession
    const live = active.includes(this.page) && !this.frozen
    const dim = this.page === 'options' ? .26 : .183
    // 龍星ラッシュでは同じ拍で進む orbit と rush に切り替え、別テンポの曲を重ねない。
    const clock = !title && this.timed && !this.rush
    this.mixer.music(title ? this.page === 'options' ? .36 : .68 : 0,
      title || clock ? 0 : !live ? dim : this.rush ? .519 : .59,
      this.rush && live ? .52 : 0,
      clock ? live ? .81 : dim * 1.35 : 0)
  }

  scene(page, inSession, mode) {
    // 中断再開・リプレイでは現在の設定よりもその試合のモードを優先する。
    this.timed = mode === 'time'
    this.page = page
    this.inSession = inSession
    this.frozen = false
    if (!inSession) this.rush = false
    if (!this.mixer) return
    this.mixer.cancel('preview')
    if (!active.includes(page)) {
      this.mixer.still()
      this.mixer.cancel('play')
      this.last = {}
    }
    this.music()
  }

  hold(paused) {
    this.frozen = paused
    if (paused) {
      this.mixer?.still()
      this.mixer?.cancel('play')
    }
    this.music()
  }

  background(hidden) {
    const mx = this.mixer
    if (!mx) return
    mx.background = hidden
    if (hidden) {
      mx.cancel()
      mx.still()
    }
    mx.updateSettings()
  }

  apply() { this.mixer?.updateSettings() }

  cue(name) {
    this.mixer?.one(name, levels[name], 0, 1, undefined, 'ui')
  }

  preview() {
    const mx = this.mixer
    if (!mx) return
    mx.cancel('preview')
    const sequence = [
      [0, 'draw'], [.32, 'launch'], [1.1, 'blue', -.68], [1.49, 'gold'], [1.88, 'red', .68],
      [2.4, 'flip', -.72], [2.58, 'release', -.72], [2.79, 'flip', .72], [2.81, 'strike', .62],
      [3.04, 'release', .72], [3.38, 'jackpot']
    ]
    const t = mx.time
    for (const [when, key, pan] of sequence) {
      mx.one(key, levels[key] || levels.bumper, pan || 0, 1, t + when, 'preview')
    }
  }

  event(e, director, m) {
    const mx = this.mixer
    const {type, id} = e
    if (!mx || !levels[type] || this.frozen) return
    const time = mx.time
    const key = type === 'bumper' ? ['blue', 'gold', 'red'][id] : type === 'ring' && id === 2 ? 'perfect' : type
    const gap = type === 'wall' ? .066 : type === 'post' ? .045 :
      ['flip', 'release', 'strike'].includes(type) ? 0 : .025
    if (time - (this.last[key] ?? -10) < gap) return
    this.last[key] = time
    let level = levels[type], rate = 1, pan = globalEvents.has(type) ? 0 : position(e, director)
    if (variable.has(type)) rate = .945 + this.random() * .121
    if (type === 'wall' || type === 'post' || type === 'rubber' || type === 'steel') {
      level *= clamp(e.value / 17, .19, 1.03)
      rate += clamp(e.value / 155, 0, .18)
    }
    if (type === 'lane') rate = [1, 1.12246, 1.33484][id]
    if (type === 'target') rate = [1, 1.12246, 1.33484][id % 3]
    if (type === 'flip' || type === 'release' || type==='nudge') {
      const swap = director.reversed && this.settings.follow
      pan = id * (swap ? -.52 : .52)
    }
    if (!director.table) {
      const dist = Math.hypot(e.x - m.ball.x, e.z - m.ball.z)
      if (!globalEvents.has(type)) level *= mix(1.07, .46, saturate(dist / 19))
    }
    mx.one(key, level, pan, rate)
  }

  update(m, director) {
    const mx = this.mixer
    if (!mx) return
    if (m.rush !== this.rush) {
      this.rush = m.rush
      this.music()
    }
    const b = m.ball
    const notch = Math.floor(m.power * 12)
    if (m.charging && notch > this.notch) mx.one('notch', levels.notch, .13, .74 + .047 * notch)
    this.notch = notch
    mx.bed('charge', this.frozen ? 0 : m.power * .174, .647 + m.power * .961)
    const playing = m.phase === 'live' && !this.frozen
    const speed = playing ? Math.hypot(b.vx, b.vy, b.vz) : 0
    const intensity = saturate((speed - .5) / 37)
    const scale = .39 + 1.14 * intensity * (.25 + .75 * m.rate)
    const side = director.table ? clamp(b.x / 15, -.68, .68) : 0
    mx.bed('rolling', b.ride ? 0 : .249 * Math.sqrt(intensity), scale, side)
    mx.bed('railbed', b.ride ? .317 * intensity : 0, scale * .92, side)
    mx.bed('air', intensity ** 1.82 * (director.table ? .097 : .231), .46 + intensity * .74, side * .48)
  }
}
