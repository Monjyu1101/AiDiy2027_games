import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Preview,previewSeconds} from '../src/audio/preview.js'
import {runningRpm} from '../src/audio/powertrain.js'
import {roadLevels} from '../src/audio/ambience.js'
import {levels,mixDefaults} from '../src/audio/mixer.js'
import {Race} from '../src/sim/race.js'
import {Replay} from '../src/sim/replay.js'

test('preview gearbox and single pass are independent of display update rate',()=>{
  for(const fps of [15,24,60,144]){
    const preview=new Preview(),gears=[]
    let passes=0
    for(let frame=0;frame<=fps*previewSeconds;frame++){
      if(preview.advance(frame/fps))passes++
      if(preview.me.gear!==gears.at(-1))gears.push(preview.me.gear)
      assert.ok(Number.isFinite(preview.me.rpm))
    }
    assert.deepEqual(gears,[1,2,3,2])
    assert.equal(passes,1)
    assert.ok(preview.me.brake>.5)
    assert.equal(preview.race.all.length,1)
    assert.equal(preview.race.contacts,0)
  }
})

test('wind responds to a tow, push and the rider view',()=>{
  const {me}=new Race()
  const rest=roadLevels(me,false)
  for(const key of ['road','grit','scrub','rumble','wind'])assert.equal(rest[key],0)
  me.v=61
  const normal=roadLevels(me,false)
  const draft=roadLevels({...me,slip:1},false)
  assert.ok(draft.wind<normal.wind*.7&&draft.airHz<normal.airHz)
  assert.ok(roadLevels({...me,push:1},false).wind>normal.wind)
  assert.ok(roadLevels(me,true).wind>normal.wind)
})

test('launch clutch blends into the coasting RPM without a step at 12 m/s',()=>{
  for(const gas of [0,.5,1]){
    const bike={gear:1,v:12,rpm:5900,gas}
    assert.ok(Math.abs(runningRpm(bike)-runningRpm({...bike,v:11.99}))<5)
  }
  assert.equal(runningRpm({gear:1,v:0,rpm:1750,gas:0}),1750)
})

test('hard lean or braking loads the tyres, dirt and kerbs have their own texture and side',()=>{
  const b={...new Race().me,v:42,brake:1,side:2,lean:.9}
  assert.ok(roadLevels(b,false).scrub>.1)
  assert.equal(roadLevels({...b,lean:0,brake:0,side:0},false).scrub,0)
  const curb=roadLevels({...b,curb:true,d:-7},false)
  const off=roadLevels({...b,off:true,d:9},false)
  assert.equal(curb.scrub,0)
  assert.equal(off.scrub,0)
  assert.ok(curb.side<0&&off.side>0)
  assert.ok(curb.rumble>0&&curb.road>curb.rumble&&off.rumble===0)
  assert.ok(off.grit>curb.grit)
})

test('old volume settings retain missing defaults and preserve intentional zeroes',()=>{
  const mix=levels({rivalVolume:0,ambientVolume:-10,engineVolume:125})
  assert.deepEqual(mix,{rivalVolume:0,engineVolume:100,ambientVolume:0,cueVolume:mixDefaults.cueVolume,musicVolume:mixDefaults.musicVolume})
})

test('one recorded impact has only one leading edge during a slow-motion replay',()=>{
  const race=new Race(),trace=new Replay(race)
  race.me.hit=.27;race.me.curb=true;race.elapsed=1/24;trace.capture(race)
  race.me.hit=.23;race.elapsed=2/24;trace.capture(race)
  let previous=0,hits=0
  for(let i=0;i<=20;i++){
    const b=trace.seek(i/240).me
    if(b.hit>previous+.02)hits++
    assert.equal(b.curb,Number(i>=10))
    previous=b.hit
  }
  assert.equal(hits,1)
})

test('course recovery replaces a high gear and its pending shift with the matching low-speed state',()=>{
  const race=new Race({mode:2,point:6}),b=race.me
  assert.equal(b.gear,4)
  b.shift=.06
  race.recover()
  assert.equal(b.gear,1)
  assert.equal(b.shift,0)
  assert.equal(b.v,12)
  assert.ok(b.rpm>5500&&b.rpm<6100)
  for(let i=0;i<36;i++){
    race.step({gas:1,brake:0,steer:0})
    assert.equal(b.gear,1)
    assert.equal(b.shift,0)
  }
})
