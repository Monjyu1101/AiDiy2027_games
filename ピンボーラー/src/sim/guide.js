import {approachRate} from './match.js'
import {DT, HZ, moveBall, moveBat, newBall, newBat} from './physics.js'
import {BAT, SIDES} from './table.js'
import {smooth} from '../math.js'

// Timing previews only. These temporary bodies have their own contact history,
// no access to the match's RNG, and no route to points, sounds or switches.
class Probe {
  constructor() {
    this.b = newBall(0)
    this.contacts = this.b.contact
    this.bats = SIDES.map(newBat)
  }
  copy(source, ball) {
    this.tick = source.tick
    this.struck = 0
    Object.assign(this.b, ball)
    this.b.contact = this.contacts
    this.contacts.set(ball.contact)
    for (let i = 0; i < 2; i++) Object.assign(this.bats[i], source.bats[i])
  }
  random() { return .5 }
  hit(type, b, side) { if (type === 'strike') this.struck = side }
  advance(side = 0) {
    this.tick++
    for (const bat of this.bats) moveBat(bat, side ? bat.side === side || bat.held : bat.held)
    moveBall(this.b, this)
  }
}

const SWING = Math.ceil(HZ * BAT.rise)
const hint = () => ({urgency: 0, now: false, target: null})
function cue(mark, current) {
  mark.target = current.id
  mark.urgency = 1
  mark.now = true
}
const REACTION = .182

export class Guide {
  constructor() {
    this.roll = new Probe()
    this.test = new Probe()
    this.sides = [hint(), hint()]
  }

  impulse(side) {
    const trial = this.test, b = trial.b
    trial.copy(this.roll, this.roll.b)
    for (let j = 0; j < SWING; j++) {
      trial.advance(side)
      if (trial.struck) return trial.struck === side ? -b.vz + .088 * Math.abs(b.vx) : 0
      if (b.dead || b.z < 7.5 || b.z > 16.6) break
    }
    return 0
  }

  follow(m, current, allowBoost) {
    if (current.inLane || current.ride || current.dead || current.vz < -.4 ||
        current.z < 4.6 || current.z > 15.96 || Math.abs(current.x) > 8.1) return
    const {roll, sides} = this, b = roll.b
    roll.copy(m, current)
    const minRate = m.slow && m.balls.length > 1 ? m.rate : 1
    const urgency = smooth(5.1, 11.6, current.z)
    let t = 0, next = 0, best = 0
    const timeLimit = allowBoost && current.z > 8 ? .37 : REACTION + .014
    while (t <= timeLimit) {
      if (b.z < 4.5 || b.dead || b.ride || b.vz < -1) break
      const x = Math.abs(b.x)
      const i = Number(b.x > 0), side = SIDES[i], mark = sides[i]
      if (x < 6.48 && urgency > mark.urgency) {
        mark.urgency = urgency
        mark.target = current.id
      }
      if (b.z > 15.92) break
      if (t >= next && b.z > 9.2 && x < 5.12 && !roll.bats[i].held) {
        const strength = this.impulse(side)
        best = Math.max(best, strength)
        if (t <= REACTION && strength > 21.9) {
          cue(mark,current)
          return
        }
        next = t + .032
      }
      t += DT / (m.slow ? Math.min(minRate, approachRate(b)) : 1)
      roll.advance()
    }
    // If there is very little time or leverage left, show a way out instead
    // of asking for an impossible hit down the center gap.
    if (best > 9 && current.z > 12.83 && t < .28) {
      cue(sides[Number(current.x > 0)],current)
    } else if (allowBoost && b.z >= 15.9 && best <= 9 && Math.abs(b.x) < 3.4 && current.vz > 1) {
      this.rescue = true
    }
  }

  update(m) {
    this.rescue = false
    this.nudge = false
    for (const side of this.sides) {
      side.urgency = 0
      side.now = false
      side.target = null
    }
    if (m.phase === 'live') {
      const b = m.ball
      for (const current of m.balls) this.follow(m, current, b === current && m.canBoost)
      if (!m.canBoost && m.canNudge && m.free(b) && b.z>4.8 && b.vz>5 && !this.sides.some(s=>s.now)) {
        // Leave enough time for two gestures: a lateral bump followed by
        // the actual stroke. A shot already headed to a bat needs no nudge.
        const t = (14-b.z)/(b.vz+1.45)
        const err = b.x+b.vx*t
        this.nudge = t>.12 && t<.356 && Math.abs(err)<.52 && Math.abs(b.x)<2.66
      }
    }
    return this
  }
}
