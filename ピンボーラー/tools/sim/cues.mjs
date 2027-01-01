import {FIRE, LEFT, Match, RIGHT, NUDGE_L, NUDGE_R} from '../../src/sim/match.js'
import {Guide} from '../../src/sim/guide.js'
import {DT} from '../../src/sim/physics.js'
import {randomStream} from '../../src/math.js'
import {completeStroke} from '../../src/input.js'

// A player who can see only the on-screen prompts. React after the given
// delay, hold for the specified time and release. No trajectory knowledge.
export function guidedPlay(seed, reaction, fps = 60, slow = true, limit = 100, width = .21, assist = true, useNudge = false) {
  const m = new Match({mode: 'time', seed, slow})
  const g = new Guide(), random = randomStream(seed + 334)
  const pending = [0,0,0,0], until = [0,0,0,0], released = [0,0,0,0]
  const switches = [LEFT,RIGHT,FIRE,seed%2 ? NUDGE_L : NUDGE_R]
  let accumulator = 0, swings = 0, rescues = 0, attempts = 0, onTime = 0
  let last = -10, stroke = 0, actions = []
  const delay = Math.round(reaction * fps)
  const probes = []
  for (let frame = 0; frame < limit * fps; frame++) {
    const t = performance.now()
    const {sides, rescue} = g.update(m)
    probes.push(performance.now() - t)
    const updates = [sides[0].now, sides[1].now, rescue,useNudge && g.nudge]
    if (updates.some(Boolean)) onTime++
    let bits = m.phase === 'ready' && m.tick < 301 ? FIRE : 0
    for (let i = 0; i < updates.length; i++) {
      if (!pending[i] && updates[i] && released[i] < frame && last + 2 < frame) {
        pending[i] = frame + Math.max(1, delay + Math.round((random() - .5) * delay * .31))
        attempts++
      }
      if (pending[i] && pending[i] <= frame) {
        pending[i] = 0
        last = frame
        until[i] = frame + Math.max(1, Math.round(fps * (i >= 2 ? .07 : width)))
        released[i] = until[i] + Math.round(fps * .136)
        if (i === 2) rescues++
        else if (i<2) swings++
        actions.push([frame, i])
      }
      if (frame < until[i]) bits |= switches[i]
    }
    accumulator += 1 / fps
    while (accumulator >= DT / m.rate && m.phase !== 'over') {
      accumulator -= DT / m.rate
      stroke = assist && m.phase === 'live' ? completeStroke(m.bats,bits,stroke) : 0
      m.step(bits | stroke)
    }
    if (m.phase === 'over') break
  }
  const s = m.stats
  probes.sort((a,b) => a-b)
  return {reaction, fps, slow, seed, width, assist, lost:s.lost, strikes:s.strikes, swings,
    boosts:s.boosts, nudges:s.nudges, rescues, attempts, onTime, ramps:s.left+s.right, score:m.score, actions,
    ms99: +probes[Math.floor(probes.length * .99)].toFixed(2)}
}

if (import.meta.main) {
  const n = Number(process.argv[2]) || 6
  const width = Number(process.argv[3]) || .21
  const assist = !process.argv.includes('--manual')
  const useNudge = process.argv.includes('--nudge')
  const results = []
  for (const slow of [true,false]) {
    for (const delay of [.12, .18, .24, .3]) {
      const rows = Array.from({length: n}, (_, j) => guidedPlay(j + 1, delay, j % 2 ? 30 : 60, slow,100,width,assist,useNudge))
      const stats = {slow, delay, width, assist}
      for (const k of ['lost','strikes','swings','ramps','boosts','nudges','rescues','score','ms99']) {
        stats[k] = +(rows.reduce((sum,x) => sum + x[k],0) / n).toFixed(2)
      }
      results.push(stats)
    }
  }
  console.table(results)
}
