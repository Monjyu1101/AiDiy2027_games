import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Race,STEP} from '../src/sim/race.js'
import {ride} from '../tools/sim/rider.js'
import {practicePoints,rewindSeconds} from '../src/sim/practice.js'
import {LENGTH} from '../src/sim/track.js'

function run(r,seconds){
  for(let i=0;i<Math.floor(seconds/STEP);i++)r.step(ride(r))
}
test('free ride can retry all eight starts without unlocking a partial lap',()=>{
  assert.equal(practicePoints.length,8)
  for(const [point,p] of practicePoints.entries()){
    const r=new Race({mode:2,point})
    assert.equal(r.me.s,p.s)
    run(r,8)
    assert.ok(r.me.s>p.s)
    assert.ok(Math.abs(r.rewind()-rewindSeconds)<.002)
    assert.ok(r.me.s>p.s)
    r.rewind()
    assert.equal(r.me.s,p.s)
    assert.equal(r.me.v,p.v)
    assert.equal(r.times.length,0)
    assert.equal(r.fastest,Infinity)
  }
})
test('practice intro wraps to lap one, including when rewinding across the timing line',()=>{
  const r=new Race({mode:2,point:7})
  while(r.practice.intro&&r.elapsed<60)r.step(ride(r))
  assert.equal(r.practice.intro,false)
  assert.equal(r.events.length,1)
  assert.equal(r.events[0].type,'practice-lap')
  assert.equal(r.me.lap,1)
  assert.equal(r.me.sector,0)
  assert.ok(r.lapTime<STEP)
  assert.equal(r.times.length,0)
  run(r,2)
  r.rewind()
  assert.equal(r.events.length,0)
  assert.ok(r.practice.intro)
  assert.ok(r.me.s>LENGTH-500)
  run(r,141)
  assert.equal(r.times.length,1)
  assert.ok(r.times[0]>115)
  assert.equal(r.me.lap,2)
})
test('rewind discards sectors and best laps in the abandoned future',()=>{
  const r=new Race({mode:2})
  while(!r.times.length&&r.elapsed<170)r.step(ride(r))
  assert.equal(r.me.lap,2)
  const time=r.fastest
  r.rewind()
  assert.equal(r.me.lap,1)
  assert.equal(r.times.length,0)
  assert.equal(r.sectorTimes.length,3)
  assert.equal(r.fastest,Infinity)
  run(r,6.4)
  assert.equal(r.sectorTimes.length,0)
  assert.equal(r.me.lap,2)
  assert.equal(r.times.length,1)
  assert.ok(Math.abs(time-r.fastest)<.001)
  assert.ok(r.practice.samples.length<=241)
})
test('rewind cannot change other modes, distances or records',()=>{
  for(const mode of [0,1,3]){
    const r=new Race({mode,point:5})
    run(r,1)
    const before=r.me.s
    assert.equal(r.practice,undefined)
    assert.equal(r.rewind(),0)
    assert.equal(r.me.s,before)
  }
})
