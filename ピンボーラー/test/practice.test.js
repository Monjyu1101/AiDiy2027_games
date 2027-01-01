import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match, FIRE, FOCUS} from '../src/sim/match.js'
import {DT, HZ} from '../src/sim/physics.js'
import {Pilot} from '../src/sim/pilot.js'
import {Guide} from '../src/sim/guide.js'
import {DRILLS, Practice, RUSH_SEED} from '../src/sim/practice.js'

function make(id) {
  const p = new Practice(id)
  const m = new Match({mode:'practice',seed:51})
  assert.equal(p.setup(m),id !== 'free')
  assert.equal(p.waiting,id !== 'free')
  p.waiting = false
  return {m,p}
}

test('practice feeds hit the real ramp and bumper switches', () => {
  for (const id of DRILLS.slice(1)) {
    const {m,p} = make(id)
    const g = new Guide()
    const events = []
    const cue = [false,false]
    let escape = false
    while (m.time < 5.1 && m.phase === 'live') {
      g.update(m)
      for (const i of [0,1]) if (g.sides[i].now) cue[i] = true
      escape ||= g.rescue
      p.record(m,0)
      m.step()
      for (const e of m.events) events.push(e.type)
    }
    if (id === 'return') assert.deepEqual(cue,[false,true])
    if (id === 'rescue') assert.ok(escape && !cue.includes(true))
    if (id === 'loop' || id === 'spiral') {
      assert.ok(events.includes('exit') && events.includes('rail'))
      assert.equal(m.stats[id === 'loop' ? 'left' : 'right'],1)
      assert.ok(cue[id === 'loop' ? 0 : 1])
    }
    if (id === 'rush') {
      assert.ok(events.indexOf('rush') > events.indexOf('bumper'))
      assert.equal(events.filter(type=>type==='spawn').length,2)
    }
    assert.equal(m.stats.saves,0)
  }
})

test('the first unattended rush lesson demonstrates a jackpot with three balls still in play', () => {
  const p = new Practice('rush')
  const m = new Match({mode:'practice',seed:RUSH_SEED})
  p.setup(m)
  while (m.time < 9 && m.phase === 'live') {
    m.step()
    if (m.time > 1.5) assert.equal(m.balls.length,3)
    if (m.time > 3.2) assert.ok(m.stats.jackpots > 0)
  }
  assert.ok(m.rush && m.time >= 9)
})

test('no timers, saves or high scores are changed by training controls outside practice', () => {
  for (const mode of ['time','arcade']) {
    const m = new Match({mode}), p = new Practice('rush')
    assert.equal(p.setup(m),false)
    const copy = JSON.stringify(m)
    p.record(m,FIRE)
    assert.equal(p.rewind(m),null)
    assert.equal(JSON.stringify(m),copy)
    assert.equal(p.blocks.length,0)
  }
})

test('the return side alternates and the player can learn the rescue shot', () => {
  const {p,m} = make('return')
  assert.ok(m.ball.x > 0)
  let fed = false
  for (let i = 0; i < HZ*5 && !fed; i++) {
    p.record(m,0)
    m.step()
    fed = p.setup(m)
  }
  assert.ok(fed && p.waiting && m.ball.x < 0 && m.number === 2)
  const {m:other} = make('rescue')
  const g = new Guide()
  while (other.phase === 'live' && !g.update(other).rescue) other.step()
  assert.ok(other.canBoost)
  other.step(FIRE)
  assert.ok(other.ball.vz < -20 && other.stats.boosts === 1)
})

function snapshot(m) {
  const {random,...state} = m
  return JSON.stringify([state,random.copy()()])
}

test('rewind and repeat a slow approach, a wire ride and a multiball, down to the RNG state', () => {
  for (const id of ['return','loop','rush']) {
    const {m,p} = make(id), input = [], states = new Map()
    const pilot = new Pilot(51,.93)
    const target = id==='loop' ? 4.86 : id==='return' ? 3.66 : 6.03
    while (m.time < target && m.phase === 'live') {
      m.slow = m.time < 1.15 || m.time > 1.8
      const bits = pilot.read(m) | (m.tick === 413 ? FOCUS : 0)
      input.push([bits,m.slow])
      states.set(m.tick,snapshot(m))
      p.record(m,bits)
      m.step(bits)
    }
    const end = snapshot(m)
    let copy = p.rewind(m)
    assert.ok(copy && p.waiting)
    assert.ok(Math.abs(m.time-copy.time-Math.min(m.time,3)) < DT/.44 + 1e-8)
    if (id === 'loop') assert.equal(copy.ball.ride?.index,0)
    p.waiting = false
    while (copy.tick < m.tick) {
      const [bits,slow] = input[copy.tick]
      copy.slow = slow
      assert.equal(snapshot(copy),states.get(copy.tick))
      p.record(copy,bits)
      copy.step(bits)
    }
    assert.equal(snapshot(copy),end)
  }
})

test('the rewind buffer branches, ignores time at the plunger and stays bounded', () => {
  const {p,m} = make('free')
  for (let i = 0; i < 32*HZ; i++) {
    p.record(m,0)
    m.step()
  }
  assert.equal(p.blocks.length,0)
  const pilot = new Pilot(51,.86)
  while (m.time < 101) {
    const bits = pilot.read(m)
    p.record(m,bits)
    m.step(bits)
  }
  assert.ok(p.blocks.length <= 66)
  assert.ok(m.time - p.blocks[0].match.time >= 30 && m.time - p.blocks[0].match.time < 32.4)
  let next = m, count = 0
  while (p.available(next) && count++ < 16) {
    const branch = p.rewind(next)
    assert.ok(branch.tick < next.tick)
    next = branch
  }
  assert.ok(count >= 10 && count < 16 && !p.available(next))
  assert.equal(p.rewind(next),null)
  p.waiting = false
  const initial = snapshot(next)
  p.record(next,FIRE)
  next.step(FIRE)
  assert.equal(snapshot(p.rewind(next)),initial)
})
