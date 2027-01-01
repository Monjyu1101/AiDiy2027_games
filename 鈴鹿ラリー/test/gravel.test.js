import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Race,STEP,numbers} from '../src/sim/race.js'
import {jumps,frame,road,over,under,delta,LENGTH,toCrest} from '../src/sim/track.js'
import {Replay} from '../src/sim/replay.js'
import {drive} from '../src/sim/pilot.js'

test('Astra 63 launches from the back of a clear staggered grid',()=>{
  for(let grid=0;grid<=2;grid++){
    const r=new Race({grid})
    assert.equal(numbers[r.me.id],63)
    assert.equal(r.rank,r.all.length)
    for(const a of r.all)for(const b of r.all){
      if(a!==b)assert.ok(Math.abs(a.s-b.s)>4.22||Math.abs(a.d-b.d)>2.1)
    }
  }
})

test('gravel crests avoid the crossover and advance notices repeat each lap',()=>{
  assert.equal(jumps.length,12)
  assert.equal(toCrest(-5),jumps[0].s+5)
  for(const {s,height} of jumps){
    assert.ok(height>2)
    assert.ok(Math.abs(delta(s,over))>100&&Math.abs(delta(s,under))>100)
    assert.ok(road(s-8).grade>road(s+8).grade+.085)
    assert.equal(toCrest(s-55+LENGTH),55)
  }
})

test('every marked crest launches the car, landings compress and rebound',()=>{
  const r=new Race({mode:2}),b=r.me
  const seen=new Set()
  let high=0,compressed=0
  for(let i=0;i<215/STEP&&!r.times.length;i++){
    r.step(drive(r))
    assert.ok(Number.isFinite(b.vertical)&&b.air>=0&&b.air<5)
    if(b.air>.45){
      const j=jumps.find(j=>Math.abs(j.s-b.takeoff)<16)
      if(j)seen.add(j.s)
      high=Math.max(high,b.air)
    }
    if(b.landing>.2&&b.travel<-.02)compressed++
  }
  assert.equal(r.times.length,1)
  assert.equal(seen.size,jumps.length)
  assert.equal(b.jumps,jumps.length)
  assert.ok(high>2&&compressed>80)
  assert.ok(b.recordJump>55&&b.recordJump<85)
  assert.ok(b.mistake<1)
})

test('slow cars follow the same dirt without a scripted launch',()=>{
  const r=new Race({mode:2})
  const b=r.me
  b.s=jumps[0].s-18
  let peak=0
  while(b.s<jumps[0].s+16){
    b.v=6
    r.step({gas:0,steer:0,brake:0})
    peak=Math.max(peak,b.air)
  }
  assert.ok(peak<.025)
  assert.equal(b.jumps,0)
})

test('brakes and steering cannot change the airborne trajectory, recovery can reset it',()=>{
  const r=new Race({mode:2}),b=r.me
  while(b.air<.9&&r.elapsed<10)r.step(drive(r))
  assert.ok(b.air>.9)
  const a=new Race({mode:2})
  Object.assign(a.me,b)
  for(let i=0;i<30;i++){
    r.step({gas:0,brake:1,steer:1})
    a.step({gas:1,brake:0,steer:-1})
  }
  for(const key of ['s','d','air','vertical','v'])assert.ok(Math.abs(a.me[key]-b[key])<.0001)
  const s=b.s
  r.recover()
  assert.equal(b.s,s)
  for(const k of ['air','flight','drift','travel','spring','landing'])assert.equal(b[k],0)
  assert.equal(b.pitch,Math.atan(road(b.s).grade))
})

test('jump height, pitch and slide survive a replay seek and a ghost pass',()=>{
  const r=new Race({mode:1}),trace=new Replay(r)
  for(let i=0;i<12/STEP;i++){
    r.step(drive(r))
    trace.capture(r)
  }
  const keys=['s','air','travel','drift','pitch','landing','roll']
  const pose=()=>keys.map(k=>trace.me[k])
  trace.seek(7.48)
  const at=pose()
  assert.ok(trace.me.air>1)
  trace.seek(2)
  assert.equal(trace.me.air,0)
  trace.seek(7.48)
  assert.deepEqual(pose(),at)
  const after=new Race({mode:1},r.record)
  after.elapsed=7.48
  const other=after.ghostState()
  assert.ok(Math.abs(other.air-at[1])<.11)
  assert.ok(Math.abs(other.pitch-at[4])<.02)
  assert.ok(Number.isFinite(frame(other.s).y+other.air))
})

test('handbrake rotates on loose gravel, makes a bigger slide and settles on release',()=>{
  for(const dir of [-1,1]){
    const v=new Race({mode:2}),base=new Race({mode:2})
    v.me.v=base.me.v=32
    for(let i=0;i<48;i++){
      v.step({gas:1,brake:0,steer:dir,handbrake:true})
      base.step({gas:1,brake:1,steer:dir})
    }
    assert.ok(v.me.brake===1&&v.me.gas===0&&v.me.v<29)
    assert.ok(dir*v.me.drift>dir*base.me.drift+.19)
    assert.ok(dir*v.me.side>dir*base.me.side)
    for(let i=0;i<132;i++)v.step({gas:1,brake:0,steer:0})
    assert.ok(Math.abs(v.me.slide)<.025&&Math.abs(v.me.drift)<.05)
    assert.ok(!v.me.off)
  }
})

test('handbrake cannot spin the car at rest or in the air',()=>{
  const r=new Race({mode:2})
  for(let i=0;i<95;i++)r.step({gas:0,brake:0,steer:1,handbrake:true})
  assert.equal(r.me.drift,0)
  r.recover()
  while(r.me.air<.9&&r.elapsed<12)r.step(drive(r))
  assert.ok(r.me.air>.9)
  const yaw=r.me.drift
  for(let i=0;i<20;i++)r.step({gas:0,brake:0,steer:-1,handbrake:true})
  assert.equal(r.me.drift,yaw)
  assert.equal(r.me.slide,0)
})

test('the longest jump is only bookmarked after touchdown and remains seekable',()=>{
  const r=new Race({mode:2}),trace=new Replay(r)
  while(r.me.air<.9&&r.elapsed<10){r.step(drive(r));trace.capture(r)}
  assert.ok(r.me.air>.9)
  assert.equal(trace.bestJump,null)
  while(r.elapsed<76){r.step(drive(r));trace.capture(r)}
  assert.ok(r.me.jumps>=3)
  const best=trace.bestJump
  assert.ok(Math.abs(best.distance-r.me.recordJump)<.01)
  assert.ok(best.land>best.start+1&&best.land<trace.duration)
  assert.ok(trace.seek(best.start-.1).me.air<.01)
  assert.ok(trace.seek((best.start+best.land)/2).me.air>1)
  assert.ok(trace.seek(best.land+.1).me.air<.01)
})

test('a field of sixteen cars clears the first crest, and replay keeps their airborne poses',()=>{
  const r=new Race({grid:2}),trace=new Replay(r)
  const peaks=r.all.map(()=>0)
  for(let n=0;n<12/STEP;n++){
    r.step(drive(r));trace.capture(r)
    for(const b of r.all)peaks[b.id]=Math.max(b.air,peaks[b.id])
  }
  assert.ok(peaks.every(h=>h>.28))
  assert.ok(r.all.every(o=>o.jumps>=1&&o.air===0))
  let together=0
  for(let t=4;t<10;t+=.05)together=Math.max(together,trace.seek(t).all.filter(b=>b.air>.2).length)
  assert.ok(together>=5)
})

