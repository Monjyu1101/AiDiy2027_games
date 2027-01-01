import {smooth, TAU} from '../math.js'
import {BOOST_COST} from '../sim/match.js'

export const ON = 0, POP = 1, LANE = 4, BANK = 7, SLING = 13, FLIP = 15
export const RIM = 17, LOOP = 18, RUSH = 20, BOOST = 21, SAVE = 22
export const CHASE = 23, CORE = 31, DRAW = 34, LED = 44, BURST = 52, PULSE = 56, HYPER = 57
export const EJECT = 58, RETAIN = 59, READY = 60, THROTTLE = 61
export const PORTAL = 62

export class Signals {
  constructor() {
    this.values = new Float32Array(64)
    this.flash = new Float32Array(64)
    this.values[0] = 1
  }
  reset() {
    this.flash.fill(0)
  }
  hit({type, id}) {
    let channel
    if (type === 'bumper') channel = POP + id
    if (type === 'target') channel = BANK + id
    if (type === 'sling') channel = SLING + (id === 1 ? 1 : 0)
    if (type === 'lane') channel = LANE + id
    if (type === 'strike') channel = FLIP + (id === 1 ? 1 : 0)
    if (type === 'rail') channel = LOOP + (id ? 1 : 0)
    if (type === 'boost') channel = BOOST
    if (type === 'jackpot' || type === 'rush') channel = RUSH
    if (channel != null) this.flash[channel] = 1
  }

  update(m, time, dt, softer = false, guide = null) {
    const f = this.flash, a = this.values
    const beat = .5 - .5 * Math.cos(TAU * time * 1.2)
    const pulse = .5 - .5 * Math.cos(TAU * time * 2.4)
    const impact = softer ? .52 : 1
    const ready = m.phase === 'ready'
    a[RIM] = .7 + .11 * beat + (m.rush ? .28 : 0)
    a[PULSE] = .52 + .48 * beat
    a[RUSH] = m.rush ? 1 + .3 * pulse : .16 + .04 * beat
    a[BOOST] = (m.energy >= BOOST_COST ? .94 + .27 * beat : .16) + f[BOOST] * impact
    a[SAVE] = m.protection > 0 ? .8 + (m.protection < 3 ? .53 * pulse : .24 * beat) : .05
    a[HYPER] = m.power === 1 || m.ball?.hyper || m.ball?.ride?.index === 2 ? 1.2 : .04
    a[READY] = m.ball.inLane ? .79 + (softer ? .02 : .16) * beat : .27
    a[THROTTLE] = a[HYPER] > 1 ? 1.3 : .24 + m.power * .91
    const retained = m.protection > 0 || (m.phase === 'drain' && m.saved)
    a[EJECT] = retained ? .02 : .64 + .21 * pulse
    a[RETAIN] = retained ? .83 + .26 * beat : .02
    for (let i = 0; i < 3; i++) {
      const lit = (m.lamps >> i) & 1
      a[POP + i] = .52 + .54 * lit + impact * 1.83 * f[POP + i] + (m.rush ? .19 * pulse : 0)
      a[CORE + i] = lit ? 1.12 + .36 * beat : .08
      a[BURST + i] = impact * f[POP + i]
      a[LANE + i] = ((m.lanes >> i) & 1 ? 1.12 : .13) + impact * f[LANE + i]
      if (m.skill === i && (ready || m.skillArmed)) a[LANE + i] += .46 + .8 * pulse
    }
    for (let i = 0; i < 6; i++) a[BANK + i] = ((m.targets >> i) & 1 ? 1.13 : .34) + impact * f[BANK + i]
    for (let i = 0; i < 2; i++) {
      a[FLIP + i] = .34 + .87 * m.bats[i].stroke + f[FLIP + i] * impact
      if (guide?.sides[i].now) a[FLIP + i] += impact * 1.17
      a[SLING + i] = .59 + f[SLING + i] * impact * 1.85
      a[LOOP + i] = .89 + .15 * beat + f[LOOP + i] * impact + (m.rush ? .39 * pulse : 0)
    }
    for (let i = 0; i < 8; i++) {
      const u = time * (m.rush ? 2.1 : 1.24) - i / 8
      const y = u - Math.floor(u)
      a[CHASE + i] = .16 + .95 * smooth(.62, 1, y)
      a[LED + i] = .39 + .69 * smooth(.26, 1, y)
    }
    for (let i = 0; i < 10; i++) {
      a[DRAW + i] = ready ? (i < m.power * 10 ? 1.3 : .08 + .15 * beat) : a[CHASE + (i % 8)]
    }
    const fade = Math.exp(-Math.min(.1, dt) * 9.8)
    for (let i = 0; i < f.length; i++) f[i] *= fade
  }
}
