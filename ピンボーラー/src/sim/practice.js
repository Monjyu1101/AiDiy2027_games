import {DT, HZ} from './physics.js'
import {RAMPS} from './table.js'
import {copyMatch} from './replay.js'

const BLOCK = HZ / 2
const MEMORY = 30
const BACK = 3
const ASSIST = 16

export const DRILLS = ['free','return','rescue','nudge','loop','spiral','rush']
// The first rush feed demonstrates a jackpot and leaves all three balls in
// play long enough to practise switching. Subsequent feeds vary normally.
export const RUSH_SEED = 118

// Only the starting conditions change. Bumpers, rail switches, rush
// activation and ball speeds after the feed use the usual match solver.
export class Practice {
  constructor(id = 'free') {
    this.id = DRILLS.includes(id) ? id : 'free'
    this.blocks = []
    this.waiting = false
    this.rewound = 0
    this.scene = false
  }

  // Capture the shot exactly as it happened, then let the player take over
  // with today's controls. A drain or end screen starts before the loss.
  static fromReplay(source, slow) {
    const practice = new Practice()
    let lastLive = 0
    const m = source.segment((MEMORY+BACK+2)*HZ,(state,bits) => {
      if (state.phase !== 'live') return
      lastLive = state.time
      practice.capture(state,bits)
    })
    return practice.takeover(m,slow,lastLive)
  }

  // Fork a live demonstration. A rewind truncates its own input history,
  // so each retry needs private blocks and an independent random stream.
  fork(source,slow,lastLive) {
    const practice = new Practice()
    practice.blocks = this.blocks.map(({match,inputs,size})=>
      ({match:copyMatch(match),inputs:inputs.slice(),size}))
    return practice.takeover(copyMatch(source),slow,lastLive)
  }

  takeover(m,slow,lastLive) {
    this.scene = true
    m.mode = 'practice'
    m.slow = slow
    m.rings = true
    m.railContacts = true
    if (m.phase === 'drain' || m.phase === 'over') {
      m = this.rewind(m,lastLive-BACK)
      if (!m) return null
    }
    this.rewound = 0
    this.waiting = m.phase === 'live'
    return {practice:this,match:m}
  }

  // Called on selection and when the machine feeds the next practice ball.
  setup(m) {
    if (this.id === 'free' || m.mode !== 'practice' || m.phase !== 'ready') return false
    m.launch(.4)
    m.saveUntil = 0
    m.skillArmed = false
    m.targets = m.lamps = m.lanes = 0
    const b = m.ball
    b.inLane = false
    switch (this.id) {
      case 'loop':
      case 'spiral':
        b.x = RAMPS[this.id === 'loop' ? 0 : 1].x
        b.z = 4.68
        b.vz = -32
        break
      case 'return': {
        const side = m.number % 2 ? 1 : -1
        b.x = side * 7.13
        b.z = 8.7
        b.vx = side * .32
        b.vz = 12.9
        break
      }
      case 'nudge':
      case 'rescue':
        if (this.id==='nudge') m.energy = 0
        b.x = .038
        b.z = .82
        b.vz = 17
        break
      case 'rush':
        m.lamps = 3
        b.x = 3.18
        b.z = 5.53
        b.vz = -24
        break
    }
    b.lastX = b.x
    b.lastZ = b.z
    m.events.length = 0
    this.rewound = 0
    this.waiting = true
    return true
  }

  available(m) {
    return this.blocks.length > 0 && m.time > this.blocks[0].match.time + DT * .5
  }

  // Keep only a short history of play. Pausing at the spring does not push
  // useful shots out of memory. Clone game state twice per simulated second
  // and log the intervening switches, including changes to slow motion.
  record(m,bits) {
    if (m.mode !== 'practice' || m.phase !== 'live' || this.waiting) return
    this.capture(m,bits)
  }

  capture(m,bits) {
    const list = this.blocks
    let block = list.at(-1)
    if (!block || block.size >= BLOCK || block.match.tick + block.size !== m.tick ||
        block.match.mode !== m.mode || block.match.rings !== m.rings) {
      block = {match:copyMatch(m), inputs:new Uint8Array(BLOCK), size:0}
      list.push(block)
      while (list.length > 1 && list[1].match.time <= m.time - MEMORY) list.shift()
    }
    block.inputs[block.size++] = bits | (m.slow ? ASSIST : 0)
  }

  rewind(m,target = m.time - BACK) {
    if (m.mode !== 'practice' || !this.available(m)) return null
    const list = this.blocks
    while (list.length > 1 && list.at(-1).match.time > target) list.pop()
    const block = list.at(-1)
    const restore = copyMatch(block.match)
    let n = 0
    // Never land inside a drain animation. Leave the last playable frame
    // available if the requested time falls between practice balls.
    while (restore.time < target && n + 1 < block.size) {
      const code = block.inputs[n]
      restore.slow = !!(code & ASSIST)
      if (restore.time + DT / restore.rate > target) break
      restore.step(code & ~ASSIST)
      n++
    }
    block.size = n
    restore.slow = m.slow
    restore.mode = m.mode
    restore.rings = m.rings
    restore.railContacts = m.railContacts
    this.rewound = m.time - restore.time
    this.waiting = true
    return restore
  }
}
