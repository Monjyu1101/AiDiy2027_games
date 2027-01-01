import {Pilot} from './pilot.js'
import {Practice} from './practice.js'
import {copyMatch} from './replay.js'
import {DT, HZ} from './physics.js'

const cues = {
  ring:'龍門', strike:'打ち返し', skill:'スキルショット', boost:'ブースト',
  rush:'龍星ラッシュ', jackpot:'ジャックポット'
}

// Keep a short sliding history even if attract mode is left running for
// hours. The player can step in, retry and rewind without changing the demo.
export class Demo {
  constructor(seed) {
    this.pilot = new Pilot(seed,.86)
    this.history = new Practice()
    this.lastLive = 0
  }

  read(m) {
    const bits = this.pilot.read(m)
    if (m.phase==='live') {
      this.history.capture(m,bits)
      this.lastLive = m.time
    }
    return bits
  }

  study(m,slow) {
    return this.history.fork(m,slow,this.lastLive)
  }

  // Preview switches privately. Stop before a real event, so the timing
  // window, sound and particles all still lie ahead of the playhead.
  next(m) {
    const pilot = this.pilot.copy(), trial = copyMatch(m)
    let elapsed = 0
    for (let i=0; i<20*HZ && trial.phase!=='over'; i++) {
      elapsed += DT / trial.rate
      trial.step(pilot.read(trial))
      if (elapsed<1.28) continue
      const cue = trial.events.find(e=>cues[e.type])
      if (!cue) continue
      let skipped = 0
      while (skipped < elapsed-.96 && m.phase!=='over') {
        skipped += DT / m.rate
        m.step(this.read(m))
      }
      return {name:cues[cue.type],skipped,tick:trial.tick}
    }
    return null
  }
}
