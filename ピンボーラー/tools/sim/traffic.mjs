import {Match,NUDGE_L,NUDGE_UP,NUDGE_R} from '../../src/sim/match.js'
import {Pilot} from '../../src/sim/pilot.js'
import {R} from '../../src/sim/table.js'
import {RAILS} from '../../src/sim/rails.js'

// Compare spatial separation before and after extending contacts to the
// wire paths. Each frame is a solver step, independent of display refresh.
export function traffic(n = 120, legacy = false, vary = false, nudge = false) {
  const worst = {}, issues = {}, contacts = {}
  let steps = 0, onRail = 0, simultaneous = 0, overlaps = 0, passes = 0
  let nudges = 0
  const shoves = [NUDGE_L,NUDGE_UP,NUDGE_R,NUDGE_UP|NUDGE_L,NUDGE_UP|NUDGE_R]
  for (let seed = 1; seed <= n; seed++) {
    const m = new Match({seed, mode:'time', slow:!vary || seed % 5 !== 0, railContacts:!legacy})
    const pilot = new Pilot(seed,vary ? [.57,.74,.85,.92,1][seed%5] : .92)
    const seen = new Set()
    while (m.phase !== 'over') {
      const add = nudge && (seed*947+m.tick)%(63+seed%128)===0
      m.step(pilot.read(m) | (add ? shoves[(m.tick+seed)%shoves.length] : 0))
      if (!m.rush) continue
      steps++
      let cnt = 0
      for (const b of m.balls) if (b.ride) cnt++
      if (cnt > 0) onRail++
      if (cnt > 1) simultaneous++
      for (let i = 0; i < m.balls.length; i++) {
        for (let j = i+1; j < m.balls.length; j++) {
          const a = m.balls[i], b = m.balls[j]
          const sq = (a.x-b.x)**2 + (a.y-b.y)**2 + (a.z-b.z)**2
          if (!Number.isFinite(sq)) throw Error('Invalid ball position at ' + seed + '/' + m.tick)
          if (sq > (2*R + .06)**2) continue
          const r = a.ride || b.ride
          const kind = a.ride && b.ride ? 'wire' : !r ? 'floor' : r.d < 5 ? 'entry' :
            r.d > RAILS[r.index].length-5 ? 'landing' : 'bridge'
          const distance = Math.sqrt(sq)
          if (!worst[kind] || distance < worst[kind].distance) {
            worst[kind] = {distance,seed,tick:m.tick,first:a.id,second:b.id}
          }
          contacts[kind] = (contacts[kind]||0)+1
          if (sq >= (.99*2*R)**2) continue
          overlaps++
          seen.add(kind)
        }
      }
    }
    nudges+=m.stats.nudges
    if (seen.size === 0) passes++
    for (const region of seen) issues[region] = (issues[region]||0)+1
  }
  return {n,legacy,vary,nudges,passes,steps,onRail,simultaneous,overlaps,issues,contacts,worst}
}

if (import.meta.main) {
  const result = traffic(Number(process.argv[2])||120,process.argv.includes('--legacy'),process.argv.includes('--vary'),
    process.argv.includes('--nudge'))
  console.log(JSON.stringify(result))
  if (result.overlaps && !result.legacy) process.exitCode=1
}
