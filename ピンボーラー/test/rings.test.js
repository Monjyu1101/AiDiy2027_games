import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match, FIRE, FOCUS, BOOST_COST} from '../src/sim/match.js'
import {newBall, DT} from '../src/sim/physics.js'
import {RAILS, boardRail, advanceRail} from '../src/sim/rails.js'
import {crossing, grade, GOOD, PERFECT, GATES} from '../src/sim/rings.js'

test('both edges grade symmetrically, including the last instant of each window', () => {
  for (const sign of [-1,1]) {
    assert.equal(grade(sign*(GOOD+1e-6)),0)
    assert.equal(grade(sign*GOOD),1)
    assert.equal(grade(sign*(PERFECT+1e-6)),1)
    assert.equal(grade(sign*PERFECT),2)
  }
  assert.equal(grade(0),2)
  assert.ok(GATES[1].center.distanceTo(GATES[2].center) < .01)
})

test('each entry speed gives equal time to hit the gate, measured against actual rail travel', () => {
  for (const r of RAILS) {
    for (let speed = 29; speed <= 38; speed += .25) {
      const b = newBall(1,r.x,r.z)
      boardRail(b,r.index)
      b.ride.speed = speed
      let time = 0, last = -Infinity, apex, perfect = 0
      const pass = []
      while (b.ride) {
        const now = crossing(b.ride)
        assert.ok(now > last)
        if (now >= 0 && last < 0) apex = time - DT*now/(now-last)
        if (grade(now)) pass.push(time-now)
        if (grade(now) === 2) perfect++
        last = now
        advanceRail(b,DT)
        time += DT
      }
      assert.ok(Math.abs(pass.length - 2*GOOD/DT) < 1)
      assert.ok(Math.abs(perfect - 2*PERFECT/DT) < 1)
      for (const estimate of pass) assert.ok(Math.abs(estimate - apex) < .0005)
    }
  }
})

function ascend(rings = true) {
  const m = new Match({seed:51,rings})
  m.launch(1)
  let chimes = 0
  while (m.tick < 480 && (!m.ball.ride || crossing(m.ball.ride) < -.15)) {
    m.step()
    chimes += m.events.filter(e => e.type === 'chime').length
  }
  assert.equal(chimes,rings ? 1 : 0)
  assert.ok(m.ball.ride && grade(crossing(m.ball.ride)) === 1)
  return m
}

test('one award per ride, no boost spent and no retroactive points on a v1 replay', () => {
  for (const target of [0,1,2]) {
    const m = ascend(target !== 0), start = m.score
    if (target === 2) while (crossing(m.ball.ride) < 0) m.step()
    m.step(FIRE)
    assert.equal(m.ball.ride.prize,target)
    assert.equal(m.ball.ride.bonus,[0,6000,15000][target])
    const won = m.ball.ride.bonus
    while (m.ball.ride) m.step(m.tick % 2 || crossing(m.ball.ride) > GOOD ? FIRE : 0)
    m.step(FIRE)
    assert.equal(m.score,start + won)
    assert.equal(m.stats.rings,Number(!!target))
    assert.equal(m.stats.perfect,Number(target === 2))
    assert.equal(m.stats.boosts,0)
    assert.equal(m.energy,BOOST_COST)
  }
})

test('focus and award the other ball in one tick, respecting multipliers and held fire', () => {
  const m = ascend()
  const first = m.ball
  m.step(FIRE)
  m.rush = true
  m.level = 3
  m.addBall(-1)
  const second = m.balls[1]
  boardRail(second,0)
  second.ride.d = GATES[0].d
  advanceRail(second,0)
  m.step(FOCUS | FIRE)
  assert.equal(m.ball,second)
  assert.equal(second.ride.prize,0)
  m.step(0)
  m.step(FIRE)
  assert.equal(second.ride.bonus,90000)
  assert.equal(first.ride.bonus,6000)
  assert.equal(m.stats.rings,2)
  assert.equal(m.stats.perfect,1)
})

test('rail reference frames have no one-sample jump at the switch, crest or exit', () => {
  const limit = 4.5*Math.PI/180
  for (const {frames} of RAILS) {
    for (let i = 1; i < frames.length; i++) {
      for (const axis of ['forward','up']) {
        assert.ok(frames[i][axis].angleTo(frames[i-1][axis]) < limit)
      }
    }
  }
})
