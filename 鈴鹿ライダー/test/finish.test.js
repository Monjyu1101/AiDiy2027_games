import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Race,STEP} from '../src/sim/race.js'
import {Replay} from '../src/sim/replay.js'
import {LENGTH} from '../src/sim/track.js'

test('finish camera can see the exact final physics step between replay samples',()=>{
  const race=new Race()
  const b=race.me
  b.s=LENGTH-1.4;b.v=65;b.gear=5;b.sector=3
  const trace=new Replay(race)
  for(let i=0;i<12&&!race.done;i++){race.step({gas:1,steer:0,brake:0});trace.capture(race)}
  assert.equal(race.done,true)
  assert.ok(race.elapsed<1/24)
  trace.mark(race)
  assert.equal(trace.hasFinish,true)
  assert.equal(trace.duration,race.elapsed)
  assert.ok(trace.seek(0).me.s<LENGTH)
  assert.ok(trace.seek(trace.duration/2).me.s<LENGTH)
  assert.ok(trace.seek(trace.duration).me.s>=LENGTH)
  assert.ok(Math.abs(trace.me.s-b.s)<.001)
  assert.equal(trace.seek(trace.duration+STEP).elapsed,trace.duration)
})
test('an incomplete 20 minute recording never claims to include the finish',()=>{
  const r=new Race()
  const trace=new Replay(r)
  r.elapsed=1201
  r.done=true
  trace.mark(r)
  assert.equal(trace.hasFinish,false)
  assert.ok(Number.isFinite(trace.seek(1201).me.s))
})
