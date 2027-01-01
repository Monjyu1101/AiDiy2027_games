import {CHARGE_TICKS, FIRE, LEFT, RIGHT} from './match.js'
import {GRAVITY, HZ} from './physics.js'
import {clamp, randomStream} from '../math.js'
import {BAT} from './table.js'
import {crossing} from './rings.js'

// Attract mode and automated play both submit the same switches as a player.
// No ball rewrites, extra lives or private scoring rules.
export class Pilot {
  constructor(seed = 1, skill = 1) {
    this.random = randomStream(seed ^ 0xf8cabb)
    this.skill = skill
    this.next = 0
    this.until = [0, 0]
    this.retry = [0, 0]
    this.target = [2.55, 2.55]
    this.previous = 0
    this.draw = CHARGE_TICKS + Math.round(HZ * .32)
    this.first = true
    this.wait = 0
  }

  copy() {
    const twin = Object.assign(Object.create(Pilot.prototype),this)
    twin.random = this.random.copy()
    for (const key of ['until','retry','target']) twin[key] = this[key].slice()
    return twin
  }

  read(m) {
    if (m.phase === 'ready') {
      if (m.tick < this.wait) return 0
      if (!this.first) {
        this.first = true
        this.draw = Math.round(CHARGE_TICKS * (.05 + this.random() ** 1.7 * 1.15))
      }
      // Let viewers see the full-charge cue before the first release.
      if (!m.pull) this.releaseAt = m.tick + this.draw
      return m.tick < this.releaseAt ? FIRE : 0
    }
    this.first = false
    this.wait = m.tick + Math.round(HZ * .5)
    if (m.phase !== 'live') return 0
    if (m.tick < this.next) return this.previous & (LEFT | RIGHT)
    this.next = m.tick + (this.skill >= 1 ? 4 : 8)
    let bits = 0
    for (const b of m.balls) {
      if (b.ride || b.inLane || b.vz < 0 || b.z < 8 || b.z > 15.6) continue
      const ahead = clamp(.042 + (1 - this.skill) * .01, .025, .07)
      const x = b.x + ahead * b.vx
      const z = b.z + ahead * (b.vz + ahead * .5 * GRAVITY)
      const u = Math.abs(x)
      const i = x < 0 ? 0 : 1
      const pinch = u < .9 && z > 12 && z < 15.3
      if (pinch && this.skill > .68 && b === m.ball && m.canBoost &&
          !(this.previous & FIRE) && b.z > 12.8) bits |= FIRE
      if (m.tick < this.retry[i] || u > 4.17 || u < .38) continue
      const incoming = z > BAT.z - 1.1 + (BAT.x - u) * .35
      const rolling = u < this.target[i] && z > 12.37 + (this.target[i] - u) * .23
      if (!incoming && !rolling) continue
      const towardMiddle = Math.sign(x) * b.vx < -.8
      if (u > this.target[i] && towardMiddle && b.vz < 10) continue
      const miss = this.random() < (1 - this.skill) * .34
      const delay = Math.round((.025 + .2 * this.random()) * HZ * (1 - this.skill))
      this.until[i] = m.tick + 28 + delay
      this.retry[i] = m.tick + 64 + delay + (miss ? 42 : 0)
      if (miss) this.until[i] = 0
      this.target[i] = 1.65 + this.random() * 1.57
    }
    for (let i = 0; i < 2; i++) {
      if (m.tick < this.until[i] && m.tick >= this.until[i] - 28) bits |= i ? RIGHT : LEFT
    }
    const ride = m.ball?.ride
    if (ride && m.rings && !ride.prize && this.skill >= .42) {
      const t = crossing(ride)
      if (t >= .208 - .284*this.skill && t < .21) bits |= FIRE
    }
    this.previous = bits
    return bits
  }
}
