import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match, LEFT, NUDGE_L} from '../src/sim/match.js'
import {Demo} from '../src/sim/demo.js'
import {Pilot} from '../src/sim/pilot.js'
import {DT} from '../src/sim/physics.js'

const snapshot = m=>JSON.stringify(m)

test('jumping to demo highlights leaves the real switches, scoring and random stream intact',()=>{
  for (const slow of [true,false]) {
    const m = new Match({seed:51,slow}), played = new Match({seed:51,slow})
    const demo = new Demo(51), pilot = new Pilot(51,.86)
    const names = new Set()
    for (let i=0;i<30;i++) {
      const next = demo.next(m)
      assert.ok(next && next.skipped>.2 && m.tick<next.tick)
      names.add(next.name)
      while (played.tick<m.tick) played.step(pilot.read(played))
      assert.equal(snapshot(m),snapshot(played))
      assert.equal(m.random.copy()(),played.random.copy()())
      assert.equal(demo.pilot.random.copy()(),pilot.random.copy()())
      const trial = demo.study(m,slow).match, prediction = demo.pilot.copy()
      let remaining=0
      while (trial.tick<next.tick) {
        remaining+=DT/trial.rate
        trial.step(prediction.read(trial))
      }
      assert.ok(remaining<=.961 && remaining>.947)
      assert.ok(trial.events.length)
    }
    assert.ok(names.has('龍門') && names.has('龍星ラッシュ') && names.has('ブースト') && names.has('ジャックポット'))
    assert.ok(demo.history.blocks.length<=62)
  }
})

test('practice can rewind before a 3-ball takeover and retry without touching the live pilot',()=>{
  const m = new Match({seed:51}), demo = new Demo(51)
  while(m.tick<4992) m.step(demo.read(m))
  assert.ok(m.rush && m.balls.length===3)
  const frozen = snapshot(m), original = demo.study(m,true)
  const copy = snapshot(original.match)
  const p = original.practice
  let branch = original.match
  assert.ok(p.scene && p.waiting && p.available(branch))
  p.waiting=false
  for (let i=0;i<220;i++) {
    const bits = LEFT | NUDGE_L
    p.record(branch,bits)
    branch.step(bits)
  }
  branch = p.rewind(branch)
  assert.ok(branch.tick<m.tick && branch.mode==='practice')
  assert.equal(snapshot(m),frozen)
  assert.equal(snapshot(demo.study(m,true).match),copy)
  assert.ok(m.rush && m.balls.length===3)
})

test('taking over a demo while drawing the spring or draining preserves a playable state',()=>{
  const m = new Match({seed:1}), demo = new Demo(1)
  for (let i=0;i<95;i++) m.step(demo.read(m))
  const spring = demo.study(m,false)
  assert.ok(!spring.practice.waiting && spring.match.charging && spring.match.pull===m.pull)
  demo.pilot.skill = 0
  while (m.phase!=='drain' && m.tick<90000) m.step(demo.read(m))
  assert.equal(m.phase,'drain')
  const saved = demo.study(m,true)
  assert.ok(saved.practice.waiting && saved.match.phase==='live')
  assert.ok(saved.match.tick<m.tick)
  const over = new Match()
  over.phase='over'
  assert.equal(demo.next(over),null)
})
