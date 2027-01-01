import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/sim/match.js'
import {DT, collideBalls, newBall} from '../src/sim/physics.js'
import {advanceRail, boardRail, RAILS} from '../src/sim/rails.js'
import {Playback, Recorder} from '../src/sim/replay.js'
import {Pilot} from '../src/sim/pilot.js'
import {Practice} from '../src/sim/practice.js'

function rider(id,r,at,speed) {
  const b = newBall(id,r.x,r.z)
  boardRail(b,r.index)
  b.ride.speed = speed
  b.ride.d = at
  advanceRail(b,0)
  return b
}
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)

test('riders on a bend exchange speed and never occupy the same place', () => {
  for (const r of RAILS) for (const at of [1.1,6.3,13,21,28,36,r.length-1.1]) {
    const m = new Match()
    const a = rider(3,r,at,29), b = rider(1,r,at-.62,38)
    a.ride.prize = 2
    assert.ok(collideBalls(b,a,m))
    assert.ok(distance(a,b) >= 1 && a.ride.d > b.ride.d)
    assert.ok(a.ride.speed > 37 && b.ride.speed < 30)
    assert.equal(a.ride.prize,2)
    assert.equal(b.ride.prize,0)
    assert.equal(m.events.at(-1).type,'steel')
    for (let i=0;i<800 && a.ride;i++) {
      advanceRail(a,DT)
      advanceRail(b,DT)
      collideBalls(a,b,m)
      assert.ok(distance(a,b) >= 1-1e-6)
      if (a.ride) assert.ok(b.ride.d < a.ride.d && b.ride.d >= 0)
    }
  }
})

test('a descending rider pushes along the inlane, but the bridge clears the lower ball', () => {
  const m = new Match()
  for (const r of RAILS) {
    const upper = rider(2,r,9,36)
    const low = newBall(1,upper.x,upper.z)
    assert.ok(distance(upper,low)>1)
    assert.equal(collideBalls(upper,low,m),false)
    const landed = rider(3,r,r.length-.45,35)
    const free = newBall(4,landed.x-.11,landed.z+.12)
    const x = free.x
    assert.ok(collideBalls(free,landed,m))
    assert.equal(free.x,x)
    assert.ok(free.vz>10 && distance(landed,free)>=1)
  }
})

test('three riders can enter together and remain in order on the spiral', () => {
  const m = new Match()
  m.launch(.34)
  m.rush = true
  m.balls = [1,2,3].map((id,i)=>rider(id,RAILS[1],2-i*.82,29+i*4.5))
  for (let t=0;t<690 && m.balls[2].ride;t++) {
    m.step()
    for (let i=0;i<2;i++) {
      const a=m.balls[i], b=m.balls[i+1]
      assert.ok(distance(a,b)>.99)
      if (a.ride && b.ride) assert.ok(a.ride.d>b.ride.d)
    }
  }
  assert.ok(m.balls.every(b=>!b.ride))
})

test('earlier recordings keep their original rail traffic when revisited', () => {
  const m = new Match({mode:'time',seed:86,railContacts:false})
  const pilot = new Pilot(m.seed,.92)
  const log = new Recorder(m)
  while (m.phase !== 'over') {
    const bits = pilot.read(m)
    log.record(m,bits)
    m.step(bits)
  }
  const tape = log.close(m)
  assert.equal(tape.v,2)
  const reader = new Playback(tape)
  reader.seek(7291)
  const branch = Practice.fromReplay(reader,true)
  assert.equal(reader.match.railContacts,false)
  assert.equal(branch.match.railContacts,true)
  assert.equal(branch.practice.rewind(branch.match).railContacts,true)
  reader.seek(tape.end)
  assert.ok(reader.accurate)
  assert.equal(reader.match.score,9897420)
  const current = new Playback({...tape,v:3})
  current.seek(tape.end)
  assert.ok(!current.accurate)
})
