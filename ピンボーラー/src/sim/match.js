import {clamp, mix, randomStream, saturate, smooth} from '../math.js'
import {DT, HZ, collideBalls, moveBall, moveBat, newBall, newBat} from './physics.js'
import {BAT, LANES, RAMPS, SIDES, START} from './table.js'
import {attempt} from './rings.js'

export const LEFT = 1, RIGHT = 2, FIRE = 4, FOCUS = 8
// Bit 16 belongs to the recorded slow-motion switch.
export const NUDGE_L = 32, NUDGE_UP = 64, NUDGE_R = 128
export const NUDGES = NUDGE_L | NUDGE_UP | NUDGE_R
export const NUDGE_DELAY = 2
export const CHARGE_TICKS = Math.round(HZ * 1.08)
export const STOCK = 3
export const TIME_LIMIT = 120
export const BOOST_COST = 5
export const SAVE_SECONDS = 9
export const MODES = ['arcade', 'time', 'practice']
// Conservative windows inside the continuous bands of plunger settings that
// reach the lit lane. Tested against actual launches, not a scoring trigger.
export const SKILL_BANDS = [[.436,.69],[.216,.35],[0,.154]]

export function launchSpeed(power) {
  return power < .72 ? mix(32.12, 35.16, power / .72) : mix(35.16, 42.1, (power - .72) / .28)
}

export function approachRate(b) {
  if (b.ride || b.inLane || b.vz <= 0) return 1
  const depth = smooth(4.8, 10.4, b.z) * smooth(16.4, 14.1, b.z)
  const approach = smooth(1.3, 8, b.vz) * smooth(8.49, 7.52, Math.abs(b.x))
  const near = Math.max(approach, smooth(4.2, 2.9, Math.abs(b.x)) * smooth(1, 3, b.vz) * .76)
  return 1 - .56 * (near * depth)
}

export function makeStats() {
  return {
    launches: 0, bumpers: 0, strikes: 0, lanes: 0, slings: 0, banks: 0,
    skill: 0, left: 0, right: 0, hyper: 0, rushes: 0, jackpots: 0,
    boosts: 0, saves: 0, lost: 0, chain: 0, level: 1, recoveries: 0, rings: 0, perfect: 0, nudges: 0
  }
}

export class Match {
  constructor({mode = 'arcade', seed = 1, slow = true, rings = true, railContacts = rings} = {}) {
    this.mode = MODES.includes(mode) ? mode : 'arcade'
    this.seed = seed >>> 0
    this.random = randomStream(this.seed)
    this.slow = slow
    this.rings = rings
    this.railContacts = railContacts
    this.tick = 0
    this.serial = 0
    this.previous = 0
    this.time = 0
    this.score = 0
    this.level = 1
    this.combo = this.chainUntil = 0
    this.lamps = this.lanes = this.targets = 0
    this.number = 1
    this.reserve = STOCK - 1
    this.events = []
    this.stats = makeStats()
    this.bats = SIDES.map(newBat)
    this.balls = []
    this.rush = false
    this.rushSince = this.calmSince = this.jackpotAt = -10
    this.spawn = []
    this.ready()
  }

  get ball() {
    return this.balls.find(b => b.id === this.focus) || this.balls[0] || this.departed
  }

  get power() { return saturate(this.pull / CHARGE_TICKS) }
  get remaining() { return Math.max(0, TIME_LIMIT - this.time) }
  get protection() { return Math.max(0, (this.saveUntil - this.tick) * DT) }
  get charging() { return this.phase === 'ready' && this.pull > 0 }
  get aimed() {
    const [low,high] = SKILL_BANDS[this.skill]
    return this.charging && this.power >= low && this.power <= high
  }

  get canBoost() {
    const b = this.ball
    return this.phase === 'live' && this.energy >= BOOST_COST && b && this.free(b)
  }

  get nudgeWait() { return Math.max(0,NUDGE_DELAY-(this.time-this.nudgeAt)) }

  free(b) {
    return !b.dead && !b.inLane && !b.ride && b.z<15.95 && !(b.z>12 && Math.abs(b.x)>7.96)
  }

  get canNudge() {
    return this.phase==='live' && !this.nudgeWait && this.balls.some(b=>this.free(b))
  }

  // Slow the table when a descending ball reaches the flippers. The same
  // time base feeds the demo and input replay, even if the display drops frames.
  get rate() {
    if (!this.slow || this.phase !== 'live') return 1
    let rate = 1
    for (const b of this.balls) rate = Math.min(rate, approachRate(b))
    return rate
  }

  event(type, b = this.ball, id = 0, value = 0, nx = 0, nz = 0) {
    const e = {
      type, id, tick: this.tick, value, ball: b?.id, x: b?.x ?? 0, y: b?.y ?? 0, z: b?.z ?? 0, nx, nz
    }
    this.events.push(e)
    return e
  }

  ready() {
    const b = newBall(++this.serial)
    this.balls = [b]
    this.focus = b.id
    this.departed = null
    this.phase = 'ready'
    this.pull = 0
    this.energy = BOOST_COST
    this.skill = this.number % LANES.length
    this.skillArmed = false
    this.saveUntil = 0
    this.autoAt = 0
    this.saved = false
    this.nudgeAt = -10
    this.nudgeSide = 0
    this.combo = 0
    this.event('ready')
  }

  launch(power, auto = false) {
    if (this.phase !== 'ready') return
    const b = this.ball
    this.phase = 'live'
    this.charge = power
    b.vz = -launchSpeed(power)
    b.z = START
    b.hyper = power >= 1
    this.skillArmed = power < 1
    this.saveUntil = this.saved || this.mode === 'time' ? 0 : this.tick + SAVE_SECONDS * HZ
    this.pull = 0
    this.stats.launches++
    this.event('launch', b, auto ? 1 : 0, power)
  }

  cycle() {
    if (this.balls.length < 2) return
    const index = this.balls.findIndex(b => b.id === this.focus)
    this.focus = this.balls[(index + 1) % this.balls.length].id
    this.event('focus')
  }

  nudge(switches) {
    if (!this.canNudge) return
    const sx = Number(!!(switches&NUDGE_R))-Number(!!(switches&NUDGE_L))
    const sz = switches&NUDGE_UP ? -1 : 0
    if (!sx && !sz) return
    const length = Math.hypot(sx,sz)
    // A short cabinet impulse acts on every free ball together. Never warp
    // a ball across a wall, an exit sensor or into a neighbouring wire path.
    for (const b of this.balls) {
      if (!this.free(b)) continue
      b.vx += 6.6*sx/length
      b.vz += 5.8*sz/length
      b.spin += sx*.72
      b.boostLine = null
    }
    this.nudgeAt = this.time
    this.nudgeSide = sx
    this.stats.nudges++
    this.event('nudge',this.ball,sx,sz)
  }

  boost(bits) {
    if (!this.canBoost) return false
    const b = this.ball
    const side = (bits & 3) === LEFT ? -1 : (bits & 3) === RIGHT ? 1 : b.x < 0 ? -1 : 1
    const target = RAMPS[side > 0 ? 1 : 0]
    const dx = b.z > .7 ? target.x - b.x : -b.x * .6
    const dz = b.z > .7 ? b.z - target.z : 9
    const speed = 37.5
    const time = Math.max(.09, Math.hypot(dx, dz) / speed)
    b.vx = clamp(dx / time, -23, 23)
    b.vz = -Math.sqrt(speed * speed - b.vx * b.vx)
    b.boostLine = {tick:this.tick, x:b.x, z:b.z, dx:b.vx/speed, dz:b.vz/speed}
    b.spin *= .25
    this.energy = 0
    this.skillArmed = false
    this.stats.boosts++
    this.event('boost', b, side)
    return true
  }

  refill(amount = 1) {
    const before = this.energy
    this.energy = Math.min(BOOST_COST, this.energy + amount)
    if (before < BOOST_COST && this.energy === BOOST_COST) this.event('charged')
  }

  award(base, event, combo = true) {
    if (combo) {
      this.combo = this.tick <= this.chainUntil ? this.combo + 1 : 1
      this.chainUntil = this.tick + Math.round(HZ * 2.6)
      this.stats.chain = Math.max(this.combo, this.stats.chain)
    }
    const chain = combo ? Math.min(8, Math.max(0, this.combo - 1)) : 0
    const points = Math.round(base * (1 + .15 * chain) * this.level * (this.rush ? 2 : 1) / 10) * 10
    this.score += points
    event.points = points
    event.combo = this.combo
  }

  star(b, id) {
    if (this.rush) return
    this.lamps |= 1 << id
    if (this.lamps === 7) {
      this.rush = true
      this.rushSince = this.time
      this.jackpotAt = -10
      this.stats.rushes++
      this.skillArmed = false
      this.spawn.push({at: this.tick + 70, side: -1}, {at: this.tick + 169, side: 1})
      this.event('rush', b)
    }
  }

  addBall(side) {
    const b = newBall(++this.serial, side * 2.62, -16.22)
    b.vz = 12.5 + 4.5 * this.random()
    b.vx = side * (this.random() * 2.6 - 1.3)
    this.balls.push(b)
    this.event('spawn', b, side)
  }

  hit(type, b, id = 0, value = 0, nx = 0, nz = 0) {
    if (b.boostLine && type !== 'lane') b.boostLine = null
    if (type === 'steel') {
      const other = this.balls.find(ball=>ball.id===id)
      if (other?.boostLine) other.boostLine = null
    }
    const e = this.event(type, b, id, value, nx, nz)
    switch (type) {
      case 'bumper':
        this.stats.bumpers++
        this.award(1200, e)
        this.refill()
        this.star(b, id)
        break
      case 'sling':
        this.stats.slings++
        this.award(180, e, false)
        break
      case 'target': {
        const mask = id < 3 ? 7 : 56
        this.targets |= 1 << id
        this.award(520, e)
        this.refill()
        if ((this.targets & mask) === mask) {
          this.targets &= ~mask
          this.stats.banks++
          this.award(6000, this.event('bank', b, id < 3 ? -1 : 1), false)
          this.refill(BOOST_COST)
        }
        break
      }
      case 'strike':
        this.stats.strikes++
        this.skillArmed = false
        this.award(100, e, false)
        break
      case 'lane':
        this.stats.lanes++
        this.award(650, e)
        this.lanes |= 1 << id
        if (this.skillArmed && this.skill === id) {
          this.stats.skill++
          this.award(5000, this.event('skill', b, id), false)
        }
        this.skillArmed = false
        if (this.lanes === 7) {
          this.lanes = 0
          this.level = Math.min(5, this.level + 1)
          this.stats.level = Math.max(this.stats.level, this.level)
          this.award(3000, this.event('level', b, this.level), false)
        }
        break
      case 'rail':
        this.skillArmed = false
        if (id === 2) {
          this.stats.hyper++
          this.award(3000, e)
        } else {
          this.stats[id === 0 ? 'left' : 'right']++
          if (this.rush) {
            this.jackpotAt = this.time
            this.stats.jackpots++
            this.award(25000, this.event('jackpot', b, id))
          } else this.award(8500, e)
          this.refill(2)
        }
        this.chainUntil += 2 * HZ
        break
    }
  }

  endRush() {
    if (!this.rush) return
    this.rush = false
    this.calmSince = this.time
    this.lamps = 0
    this.spawn.length = 0
    this.event('calm')
  }

  resolveLoss() {
    const id = this.focus
    this.departed = this.ball
    this.balls = this.balls.filter(b => !b.dead)
    if (!this.balls.length && this.spawn.length) this.addBall(this.spawn.shift().side)
    if (this.balls.length + this.spawn.length < 2) this.endRush()
    if (this.balls.length) {
      if (!this.balls.some(b => b.id === id)) {
        this.focus = this.balls[0].id
        this.event('focus')
      }
      this.event('lostExtra')
      return
    }
    this.phase = 'drain'
    this.saved = this.protection > 0
    this.saveUntil = 0
    this.autoAt = this.tick + Math.round(HZ * (this.saved || this.mode !== 'arcade' ? .95 : 1.45))
    if (this.saved) {
      this.stats.saves++
      this.event('save')
    } else {
      this.stats.lost++
      this.event('drain')
    }
  }

  nextBall() {
    const saved = this.saved
    if (!saved) {
      if (this.mode === 'arcade' && !this.reserve) return this.finish()
      this.number++
      if (this.mode === 'arcade') this.reserve--
      this.level = 1
    }
    this.ready()
    if (saved || this.mode === 'time') {
      this.saved = saved
      this.launch(.12 + this.random() * .56, true)
    }
  }

  // A ball deliberately cradled against a raised flipper must stay put.
  // Outside the cradle a stuck ball gets a mechanical kick, never free points.
  recover(b) {
    if (b.ride || b.inLane || b.z > BAT.z + 1 || b.vx ** 2 + b.vz ** 2 > .25 ||
      (b.z > 10.5 && this.bats.some(f => f.held && b.x * f.side > 0))) {
      b.slow = 0
      return
    }
    if (++b.slow < HZ * 2.2) return
    b.slow = 0
    b.vx = (b.x > 0 ? -1 : 1) * (4.5 + this.random() * 3)
    b.vz = -12
    this.stats.recoveries++
    this.event('unstick', b)
  }

  finish() {
    if (this.phase === 'over') return
    this.phase = 'over'
    this.event('finish')
  }

  step(bits = 0) {
    this.events.length = 0
    if (this.phase === 'over') return
    this.tick++
    const rise = bits & ~this.previous
    this.previous = bits
    if (this.phase === 'live' || this.phase === 'drain') {
      this.time += DT / this.rate
      if (this.mode === 'time' && this.remaining <= 0) {
        this.time = TIME_LIMIT
        return this.finish()
      }
    }
    for (const f of this.bats) {
      const held = !!(bits & (f.side === -1 ? LEFT : RIGHT))
      if (f.held !== held) this.event(held ? 'flip' : 'release', f, f.side)
      moveBat(f, held)
    }
    if (this.combo && this.tick > this.chainUntil) this.combo = 0
    if (this.phase === 'ready') {
      if (bits & FIRE) {
        if (!this.pull) this.event('draw')
        if (this.pull < CHARGE_TICKS && ++this.pull === CHARGE_TICKS) this.event('max')
      } else if (this.pull) this.launch(this.power)
      return
    }
    if (this.phase === 'drain') {
      if (this.tick >= this.autoAt) this.nextBall()
      return
    }
    if (rise & FOCUS) this.cycle()
    let boosted = false
    if (this.ball?.ride) attempt(this,this.ball,rise & FIRE)
    else if (rise & FIRE) boosted = this.boost(bits)
    if (!boosted && (rise&NUDGES)) this.nudge(rise)
    if (this.spawn.length && this.spawn[0].at <= this.tick) this.addBall(this.spawn.shift().side)
    let removed = false
    for (const b of this.balls) {
      moveBall(b, this)
      if (b.z > 1 && !b.inLane && !b.ride) this.skillArmed = false
      if (b.dead) removed = true
      else this.recover(b)
    }
    const passes = this.balls.length === 3 && this.railContacts ? 7 : 1
    for (let pass=0; pass<passes && this.balls.length>1; pass++) {
      let touching = false
      for (let i = 0; i < this.balls.length; i++) {
        for (let j = i + 1; j < this.balls.length; j++) {
          if (collideBalls(this.balls[i], this.balls[j], this)) touching = true
        }
      }
      if (!touching) break
    }
    if (removed) this.resolveLoss()
  }
}
