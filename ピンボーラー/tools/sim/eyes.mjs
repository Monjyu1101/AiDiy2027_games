import {geometry} from './surfaces.mjs'
import {Match,NUDGE_L,NUDGE_R,NUDGE_UP} from '../../src/sim/match.js'
import {Pilot} from '../../src/sim/pilot.js'
import {Director} from '../../src/render/director.js'
import {Quaternion, Vector3} from '../../src/three.js'
import {DT} from '../../src/sim/physics.js'
import {R} from '../../src/sim/table.js'
import {RAD} from '../../src/math.js'

// Check travel in real time (including assistance near the bats), not just
// key poses. The camera sometimes rises two diameters above the ball.
const count = Math.floor(+process.argv[2] || 9)
const fps = Math.floor(+process.argv[3] || 60)
const nudge = process.argv.includes('--nudge'), controls = process.argv.includes('--controls')
const shoves = [NUDGE_L,NUDGE_UP,NUDGE_R,NUDGE_UP | NUDGE_L,NUDGE_UP | NUDGE_R]
const {fixed,cabinet,bats,gate,signals,tracks} = geometry()
const fmt = a => +a.toFixed(3), at = v => [v.x, v.y, v.z].map(fmt)
const q = new Quaternion(), p = new Vector3()
const minima = {}, crowded = {}, turns = {}
let n = 0, jumps = 0, nudges = 0, otherBalls = 0
for (let i = 0; i < count; i++) {
  const seed = i === 0 ? 51 : i, motion = Math.floor(i / 3) % 3
  const m = new Match({seed, slow: i % 5 !== 3}), pilot = new Pilot(seed, [.86,.34,1][i % 3])
  if (i % 3) pilot.draw = 29 + i * 47 % 215
  const view = new Director()
  let acc = 0, last = null, ride = '-'
  const c = view.camera
  while (m.phase !== 'over' && m.time < 93) {
    acc += 1 / fps
    while (m.phase !== 'over' && acc >= DT / m.rate) {
      acc -= DT / m.rate
      const add = nudge && (seed*947+m.tick)%(63+seed%128)===0
      m.step(pilot.read(m) | (add ? shoves[(m.tick+seed)%shoves.length] : 0))
      for (const e of m.events) view.hit(e)
    }
    const b = m.ball, r = b.ride?.index ?? (b.inLane ? 'lane' : m.balls.length ? 'floor' : 'drain')
    view.update(m, false, 1 / fps, 16 / 9, motion, controls)
    const eye = c.position
    if (!Number.isFinite(eye.lengthSq() + c.quaternion.lengthSq())) throw Error('Invalid camera')
    n++
    const sample = () => ({seed, tick:m.tick, pos:at(eye), ball:at(b), ride:r})
    if (b.id === last) {
      const deg = q.angleTo(c.quaternion) / RAD
      const region = motion + '/' + ride + '>' + r
      if (!turns[region] || deg > turns[region].deg) turns[region] = {region,deg:fmt(deg),...sample()}
      if (deg > 43 * 60 / fps) jumps++
    }
    last = b.id
    ride = r
    q.copy(c.quaternion)
    cabinet.update(m,signals)
    tracks.update(m)
    const check = ({d,item}, name = item?.name) => {
      if (d >= R) return
      if (!minima[name] || d < minima[name].min) minima[name] = {min:fmt(d),face:item.index,...sample()}
      if (d < .16) crowded[name] = (crowded[name] || 0) + 1
    }
    check(fixed.nearest(eye, tracks.lift.visible))
    for (const next of m.balls) if (next!==b) {
      otherBalls++
      check({d:eye.distanceTo(p.set(next.x,next.y,next.z))-R,item:{index:next.id}},'ball')
    }
    if (eye.y <= 1.55) {
      if (eye.z > 9) for (const bat of cabinet.bats) check(bats.nearest(bat.worldToLocal(p.copy(eye))), 'bat')
      if (eye.z < -9 && eye.x > 7) check(gate.nearest(cabinet.gate.worldToLocal(p.copy(eye))), 'gate')
    }
  }
  nudges += m.stats.nudges
}
console.log(JSON.stringify({count,fps,n,controls,nudges,otherBalls,minima,crowded,jumps,
  turns:Object.values(turns).sort((a,b) => b.deg-a.deg).slice(0,8)},null,0))
if (Object.keys(crowded).length || jumps) process.exitCode = 1
