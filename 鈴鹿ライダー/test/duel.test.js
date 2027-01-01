import {test} from 'node:test'
import assert from 'node:assert/strict'
import {LENGTH,at,nextTurn,road} from '../src/sim/track.js'
import {Race,STEP,PUSH_DURATION} from '../src/sim/race.js'
import {Replay} from '../src/sim/replay.js'
import {drive} from '../src/sim/pilot.js'

const throttle={gas:1,brake:0,steer:0}

test('advance corner callouts skip bridges and straights including the lead-in to 130R',()=>{
  for(const d of [270,170,90,32]){
    assert.equal(nextTurn(at('130R')-d).name,'130R')
    assert.equal(nextTurn(LENGTH+at('130R')-d).name,'130R')
  }
  assert.equal(nextTurn(0).name,'第1コーナー')
  assert.equal(nextTurn(LENGTH-80),undefined)
})
test('a tow and contact-free passes charge power, with one credit per rival per lap',()=>{
  const r=new Race({grid:0})
  const b=r.me
  b.v=47
  const rival=r.all[1]
  for(let i=2;i<r.all.length;i++)r.all[i].s+=200
  for(let i=0;i<120;i++){
    Object.assign(rival,{s:b.s+14,d:b.d,v:b.v})
    r.step(throttle)
  }
  assert.ok(b.charge>0&&b.charge<.2)
  const before=b.charge
  b.v=14;b.slip=0
  rival.s=b.s-4
  r.step(throttle)
  assert.equal(r.clean,1)
  assert.ok(b.charge>before)
  const after=b.charge
  rival.s=b.s+5;r.step(throttle)
  rival.s=b.s-4;r.step(throttle)
  assert.equal(r.clean,2)
  assert.equal(b.charge,after)
  r.lastContact=r.elapsed
  r.step(throttle)
  assert.equal(r.streak,0)
})
test('push adds pace on straights, cannot stack and ends under braking',()=>{
  const a=new Race(),b=new Race()
  for(const r of [a,b]){
    r.all=[r.me]
    Object.assign(r.me,{gas:1,v:40,charge:.95})
    assert.equal(r.usePush(),false)
    r.me.charge=1
  }
  assert.equal(a.usePush(),true)
  assert.equal(a.usePush(),false)
  assert.equal(a.me.charge,0)
  const trace=new Replay(a)
  for(let i=0;i<120;i++){
    a.step(throttle);b.step(throttle);trace.capture(a)
  }
  assert.ok(a.me.v-b.me.v>2.8)
  assert.ok(Math.abs(trace.seek(.5).me.push-(PUSH_DURATION-.5))<.02)
  a.step({gas:0,brake:1,steer:0})
  assert.equal(a.me.push,0)
  assert.equal(a.pushes,1)
  for(const mode of [1,2]){
    const solo=new Race({mode})
    Object.assign(solo.me,{gas:1,charge:1,v:45})
    assert.equal(solo.usePush(),false)
  }
})
test('ghost comparison measures time at the same distance, including another lap',()=>{
  const ghost=Array.from({length:151},(_,i)=>[i*200,0,0])
  const race=new Race({mode:1},ghost)
  assert.equal(race.ghostDelta(),null)
  race.me.s=LENGTH+151;race.me.lap=2;race.lapStart=130;race.elapsed=135
  assert.ok(Math.abs(race.ghostDelta()+1/30)<1e-6)
  race.elapsed+=.2
  assert.ok(Math.abs(race.ghostDelta()-1/6)<1e-6)
  race.me.s+=300
  assert.equal(race.ghostDelta(),null)
})

test('the flying lap starts the clock only at the line and records no approach in the ghost',()=>{
  const r=new Race({mode:1,runUp:1},[[0,0,0],[500,0,0]])
  assert.ok(r.runUp&&r.me.s<0)
  assert.equal(r.ghostState(),null)
  while(r.runUp&&r.elapsed<10){
    assert.equal(r.lapTime,0)
    assert.equal(r.record.length,0)
    r.step(throttle)
  }
  assert.ok(!r.runUp)
  assert.equal(r.events[0].type,'timing-start')
  assert.ok(r.lapTime>=0&&r.lapTime<STEP)
  assert.ok(r.record[0][0]>=0&&r.record[0][0]<80)
  assert.ok(r.ghostState())
  const crossed=r.lapStart
  for(let i=0;i<20000&&!r.times.length;i++)r.step(drive(r))
  assert.equal(r.me.lap,2)
  assert.ok(crossed>2&&crossed<4)
  assert.ok(Math.abs(r.times[0]-(r.elapsed-crossed))<STEP)
  assert.equal(new Race({mode:0,runUp:1}).me.s,0)
  assert.equal(new Race({mode:2,runUp:1}).me.s,0)
})

test('finish time interpolates the rival as well as the player within a single physics tick',()=>{
  const r=new Race({grid:0})
  r.all.length=2
  Object.assign(r.me,{s:LENGTH-.25,v:60,d:0,sector:3})
  Object.assign(r.all[1],{s:LENGTH-.12,v:60,d:2})
  r.elapsed=125
  r.step(throttle)
  assert.equal(r.rank,2)
  assert.ok(r.all[1].finished<r.me.finished)
  assert.ok(r.me.finished<125+STEP)
})
test('keyboard-like input can overtake from a staggered grid without a contact pileup',()=>{
  const race=new Race({grid:1,level:1,seed:416})
  const trace=new Replay(race)
  let keys,wide=0
  for(let i=0;i<20000&&!race.done;i++){
    if(i%20===0){
      const {steer}=drive(race)
      keys={...throttle,steer:Math.abs(steer)>.29?Math.sign(steer):0}
      if(road(race.me.s+105).safe>race.me.v+6)race.usePush()
    }
    race.step(keys);trace.capture(race)
    if(i===600)assert.ok(race.rank>1)
    if(race.all.filter(o=>Math.abs(o.s-race.me.s)<3).length>=4)wide+=STEP
  }
  assert.equal(race.done,true)
  assert.ok(race.passes>4)
  assert.ok(race.pushes>=1)
  assert.ok(race.contacts<6,'contacts '+race.contacts)
  assert.ok(wide<30,'crowded '+wide)
  trace.mark(race)
  assert.ok(trace.moments.length>=3)
  const next=trace.jump(0,true)
  assert.ok(next>0)
  assert.equal(trace.jump(next,false),0)
  assert.equal(trace.jump(trace.duration,true),0)
  assert.ok(trace.jump(0,false)<trace.duration)
})
