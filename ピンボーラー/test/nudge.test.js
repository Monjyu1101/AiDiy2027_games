import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match, LEFT, RIGHT, NUDGE_L, NUDGE_R, NUDGE_UP} from '../src/sim/match.js'
import {Practice} from '../src/sim/practice.js'
import {Guide} from '../src/sim/guide.js'
import {Pilot} from '../src/sim/pilot.js'
import {physicalSwitch} from '../src/input.js'
import {copyMatch, Recorder, Playback, validTape} from '../src/sim/replay.js'
import {saveBreak, restoreBreak} from '../src/sim/resume.js'

test('nudge uses the same return-side mapping as the flippers, with up always uphill', () => {
  for (const table of [true,false]) for (const follow of [true,false]) {
    const bit = code => physicalSwitch(code,table,follow)
    assert.equal(bit('KeyW'),NUDGE_UP)
    assert.equal(bit('ArrowUp'),NUDGE_UP)
    assert.equal(bit('KeyQ'),bit('ArrowLeft')===LEFT?NUDGE_L:NUDGE_R)
    assert.equal(bit('KeyE'),bit('ArrowRight')===RIGHT?NUDGE_R:NUDGE_L)
  }
})

test('two reactions to the on-screen cues pull an empty-boost centre drain onto either bat', () => {
  for (const side of [0,1]) for (const lag of [.18,.21,.24,.28,.31]) {
    const m = new Match({mode:'practice'})
    new Practice('nudge').setup(m)
    assert.ok(m.canNudge && !m.canBoost)
    const g = new Guide()
    let at, bat
    for(let i=0;i<340;i++) {
      g.update(m)
      if (!at && g.nudge) at = m.time+lag
      if (m.stats.nudges && !bat && g.sides[side].now) bat=m.time+lag
      let bits=0
      if (at && m.time>=at && !m.stats.nudges) bits=side?NUDGE_R:NUDGE_L
      if (bat && m.time>=bat) bits|=side?RIGHT:LEFT
      m.step(bits)
      if (m.stats.strikes) break
    }
    assert.ok(at && bat && m.stats.nudges===1 && m.stats.strikes===1)
    assert.ok(!m.energy && m.ball.vz < -30)
  }
})

test('an impulse moves free balls together, leaves the rail alone and cannot repeat on hold', () => {
  const m = new Match({seed:51}), pilot = new Pilot(51,.86)
  while (m.tick<6793) m.step(pilot.read(m))
  const other = copyMatch(m)
  m.step(NUDGE_UP)
  other.step()
  assert.equal(m.balls.length,3)
  assert.deepEqual(m.ball.ride,other.ball.ride)
  for (let i=1;i<3;i++) assert.ok(m.balls[i].vz<other.balls[i].vz-5.5)
  assert.equal(m.stats.nudges,1)
  assert.ok(!m.canNudge)
  const at = m.nudgeAt
  for (let i=0;m.time-at<1.98 && i<480;i++) m.step(i%2?NUDGE_R:0)
  assert.ok(m.time-at>=1.98 && m.nudgeWait>0)
  assert.equal(m.stats.nudges,1)
  for(let i=0;i<600;i++) m.step(NUDGE_R)
  assert.equal(m.stats.nudges,1)
  const start = new Match()
  start.launch(1)
  for (let i=0;i<380;i++) start.step(i%2?NUDGE_L:NUDGE_R)
  assert.ok(start.ball.ride && !start.stats.nudges)
})

test('recordings keep all pre-nudge controls, suspend/restart, seek and reproduce the final score',()=>{
  let m = new Match({mode:'time',seed:51}), recorder = new Recorder(m)
  const pilot = new Pilot(51,.86)
  const snapshots = new Map()
  while(m.phase!=='over' && m.tick<40000) {
    const tick = m.tick
    if (tick===1356 || tick===1963) m.slow=!m.slow
    let bits=pilot.read(m)
    if (tick>=6800 && tick%173===0) bits |= [NUDGE_L,NUDGE_UP,NUDGE_R][tick%3]
    recorder.record(m,bits)
    m.step(bits)
    if (tick===6432) assert.equal(recorder.version,3)
    if (tick===8000) {
      assert.equal(recorder.version,4)
      const state = restoreBreak(saveBreak(recorder,m,false),'time')
      assert.equal(JSON.stringify(state.match),JSON.stringify(m))
      m = state.match
      recorder = state.recorder
    }
    if (m.tick%1231===0) snapshots.set(m.tick,JSON.stringify(m))
  }
  assert.ok(m.stats.nudges>12 && m.phase==='over')
  const tape = recorder.close(m)
  assert.ok(validTape(tape))
  assert.ok(!validTape({...tape,v:3}))
  const player = new Playback(tape)
  for (const [tick,body] of [...snapshots].reverse()) assert.equal(JSON.stringify(player.seek(tick)),body)
  player.seek(tape.end)
  assert.ok(player.accurate)
  assert.deepEqual(player.match.stats,m.stats)
})

test('practice rewind inside a history block includes cabinet impulses',()=>{
  const m = new Match({mode:'practice'})
  const p = new Practice('nudge')
  p.setup(m)
  p.waiting=false
  let expected,time
  for (let i=0;i<133;i++) {
    if(i===111){expected=JSON.stringify(m);time=m.time}
    const bits = i===88 ? NUDGE_R : 0
    p.record(m,bits)
    m.step(bits)
  }
  assert.equal(JSON.stringify(p.rewind(m,time)),expected)
})
