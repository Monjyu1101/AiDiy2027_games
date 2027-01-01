import {test} from 'node:test'
import assert from 'node:assert/strict'
import {audition,ceiling,engineDemand} from '../src/audio/sound.js'
import {relativeSound,trackside} from '../src/audio/rival-sound.js'
import {gravel} from '../src/audio/surface.js'
import {Race} from '../src/sim/race.js'
import {Replay} from '../src/sim/replay.js'
import {LENGTH,locate} from '../src/sim/track.js'
import {Motor} from '../src/audio/motor.js'

test('the output knee leaves ordinary levels unchanged and cannot hard clip',()=>{
  let prev=0
  for(let i=0;i<=3000;i++){
    const x=i/1000,y=ceiling(x)
    if(x<=.65)assert.equal(y,x)
    assert.ok(prev<=y&&y<=.911)
    assert.equal(ceiling(-x),-y)
    prev=y
  }
})

test('revving at the start drives the audio and gauges without moving the car',()=>{
  const race=new Race(),b=race.me
  const idle=engineDemand(b,0),high=engineDemand(b,Math.PI/24,1)
  assert.equal(idle.rpm,1800)
  assert.ok(high.rpm>8000&&high.effort>.8)
  assert.equal(b.rpm,1800)
  assert.equal(b.v,0)
  assert.equal(race.elapsed,0)
})

test('combustion follows two firings per revolution despite timing variation',()=>{
  for(const rate of [24000,44100,48000,96000]){
    const m=new Motor(rate),block=new Float32Array(128)
    for(const rpm of [1800,4200,7800]){
      m.process(new Float32Array(Math.round(rate*.24)),rpm,.88,0,1)
      const blocks=Math.ceil(rate*2/block.length)
      let firings=0
      for(let i=0;i<blocks;i++){
        const before=m.cylinder
        m.process(block,rpm,.88,0,1)
        firings+=(m.cylinder-before+4)%4
      }
      const expected=blocks*block.length/rate*rpm/30
      assert.ok(Math.abs(firings-expected)<1.5+expected*.015,rate+' Hz, '+rpm+' rpm')
    }
  }
})

test('hard throttle lift has a short tail, idle and a seek cannot trigger one',()=>{
  const m=new Motor(),block=new Float32Array(128)
  m.process(new Float32Array(9600),1800,.95,0,1)
  m.process(block,1600,0,0,1)
  assert.equal(m.overrun,0)
  m.process(new Float32Array(9600),7100,1,0,1)
  m.process(block,6800,0,0,1)
  assert.ok(m.overrun>0&&m.hiss>0)
  m.process(new Float32Array(24000),5200,0,0,1)
  assert.equal(m.overrun,0)
  assert.ok(m.hiss<.003)
  m.sync(3)
  m.process(block,6150,0,0,3)
  assert.equal(m.overrun,0)
  assert.equal(m.pop,0)
  assert.equal(m.hiss,0)
})

test('audition visits all gears and includes one pass and one touchdown',()=>{
  const gears=new Set()
  let airborne=false,landings=0,passes=0,z=-Infinity
  for(let i=0;i<=300;i++){
    const {me:b,all}=audition(i/60)
    gears.add(b.gear)
    assert.ok(b.rpm>0&&b.rpm<=8200)
    assert.ok(b.v>=0&&b.v<=65)
    const gap=all[1].s-b.s
    if(z<0&&gap>=0)passes++
    z=gap
    if(airborne&&b.air===0){
      landings++
      assert.ok(b.landing>.5)
    }
    airborne=b.air>0
  }
  assert.deepEqual([...gears],[1,2,3,4,5,6])
  assert.equal(passes,1)
  assert.equal(landings,1)
})

test('rival bearing, attenuation and Doppler agree across the start line',()=>{
  const me={s:LENGTH-3,d:0,v:40},car={s:1,d:2,v:31}
  const front=relativeSound(me,car)
  assert.equal(front.z,4)
  assert.ok(front.doppler>1&&front.pan>0)
  assert.equal(relativeSound(me,car,true).pan,-front.pan)
  assert.ok(relativeSound(me,{...car,d:-2}).pan<0)
  const behind=relativeSound(me,{...car,s:LENGTH-7})
  assert.ok(behind.doppler<1)
  assert.equal(front.proximity,behind.proximity)
  assert.equal(relativeSound(me,{...car,s:80}).proximity,0)
  assert.equal(relativeSound(me,{...car,v:40}).doppler,1)
  assert.equal(relativeSound(me,{...car,v:40}).pass,0)
})

test('a trackside camera follows the car or holds still at the finish line',()=>{
  const b={s:10,d:0,v:60,air:0}
  const eye=locate(22,3,1.5)
  const moving=trackside(b,eye),still=trackside(b,eye,true)
  assert.equal(relativeSound(moving,b).doppler,1)
  assert.ok(relativeSound(still,b).doppler>1.12)
  assert.ok(Math.abs(relativeSound(still,b).pan)<1e-9)
  assert.ok(relativeSound(still,{...b,d:2}).pan<0)
  assert.ok(relativeSound(still,{...b,s:37}).doppler<1)
})

test('gravel layers are deterministic and decorrelated, with sparse impulses',()=>{
  const left=gravel(24000,0),right=gravel(24000,1)
  assert.deepEqual(left,gravel(24000,0))
  let ll=0,rr=0,lr=0,peak=0
  for(let i=0;i<left.length;i++){
    ll+=left[i]**2;rr+=right[i]**2;lr+=left[i]*right[i]
    peak=Math.max(peak,Math.abs(left[i]))
  }
  assert.ok(Math.abs(lr/Math.sqrt(ll*rr))<.1)
  assert.ok(peak<1&&peak>8*Math.sqrt(ll/left.length))
})

test('a replay preserves slide and does not stretch one landing into a stream of hits',()=>{
  const race=new Race({mode:2}),trace=new Replay(race)
  race.elapsed=1/24
  Object.assign(race.me,{gear:3,landing:.91,hit:.47,slide:.4,off:true})
  trace.capture(race)
  const mid=trace.seek(1/48).me
  assert.equal(mid.landing,0)
  assert.equal(mid.hit,0)
  assert.equal(mid.off,0)
  assert.equal(mid.gear,1)
  assert.ok(Math.abs(mid.slide-.2)<.001)
  const end=trace.seek(1/24).me
  assert.ok(end.landing>.9&&end.hit>.46&&end.off)
  assert.equal(end.gear,3)
})

test('synchronising after a replay seek cannot be mistaken for a downshift',()=>{
  const motor=new Motor(),block=new Float32Array(128)
  motor.process(block,6500,1,0,6)
  assert.ok(motor.cut>0)
  motor.sync(2)
  motor.process(block,3400,0,0,2)
  assert.equal(motor.blip,0)
  assert.equal(motor.cut,0)
  assert.equal(motor.pop,0)
})

test('a side contact keeps its bearing and relative speed through a replay',()=>{
  for(const dir of [-1,1]){
    const race=new Race({grid:0,seed:416})
    Object.assign(race.me,{v:22,side:dir*3})
    Object.assign(race.all[1],{s:1,d:dir*1.8,v:22,side:0})
    const trace=new Replay(race)
    for(let i=0;i<5;i++){race.step();trace.capture(race)}
    assert.equal(race.contacts,1)
    assert.equal(race.me.contactSide,dir)
    assert.ok(race.me.contactSpeed>1&&race.me.contactSpeed<5)
    assert.equal(trace.seek(1/48).me.contactSide,0)
    const at=trace.seek(1/24).me
    assert.equal(at.contactSide,dir)
    assert.ok(Math.abs(at.contactSpeed-race.me.contactSpeed)<1e-5)
    race.recover()
    assert.equal(race.me.contactSide,0)
    assert.equal(race.me.contactSpeed,0)
  }
})

test('the impact sound receives closing speed before a rear-end collision slows the player',()=>{
  const race=new Race({grid:0,seed:416})
  race.me.v=30
  Object.assign(race.all[1],{s:4,d:.2,v:18})
  race.step()
  assert.equal(race.contacts,1)
  assert.ok(race.me.contactSpeed>11)
  assert.ok(Math.abs(race.me.contactSide)<.1)
  assert.ok(race.me.v<21)
})
