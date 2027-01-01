import {FIRE, LEFT, RIGHT} from './match.js'
import {copyMatch} from './replay.js'
import {HZ} from './physics.js'

const LIMIT = Math.round(HZ * .78)
const SAMPLE = 4
const end = new Set(['sling','bumper','target','wall','post','rubber','strike','rail'])

// Forecast one boost, holding the same flipper until the first contact.
// All balls, contact timers, wire paths and the RNG live in a separate copy.
// No functions here emit cues, change a score or touch a recorded input.
export class BoostAim {
  constructor() {
    this.path = Array.from({length:Math.ceil(LIMIT/SAMPLE)+1},()=>({x:0,y:0,z:0}))
    this.reset()
  }

  reset() {
    this.count = 0
    this.hit = ''
    this.rail = -1
    this.ticks = 0
  }

  mark(b) {
    const p = this.path[this.count++]
    p.x = b.x
    p.y = b.y
    p.z = b.z
  }

  update(m, rescue = false) {
    this.reset()
    const switches = m.previous & (LEFT|RIGHT)
    const choice = switches === LEFT || switches === RIGHT
    if (!m.canBoost || m.previous & FIRE || (!choice && !rescue) || m.ball.z <= .7) return
    const model = copyMatch(m)
    const b = model.ball
    this.mark(b)
    for (let tick = 1; tick <= LIMIT; tick++) {
      model.step(switches | FIRE)
      if (b.dead || model.phase !== 'live') break
      for (const e of model.events) {
        if (e.ball === b.id && e.type === 'boost') this.side = e.id
        if (e.type === 'steel' && (e.ball === b.id || e.id === b.id)) this.hit = 'steel'
        if (e.ball !== b.id || !end.has(e.type)) continue
        this.hit = e.type
        if (e.type === 'rail') this.rail = e.id
      }
      this.ticks = tick
      if (this.hit || tick % SAMPLE === 0 || tick === LIMIT) this.mark(b)
      if (this.hit) break
    }
  }
}
