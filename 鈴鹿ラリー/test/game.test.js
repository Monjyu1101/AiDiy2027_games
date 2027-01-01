import {test} from 'node:test'
import assert from 'node:assert/strict'
import {LENGTH,frame,over,under,wrap,road,sections,locate} from '../src/sim/track.js'
import {Race,STEP,grids,timeText} from '../src/sim/race.js'
import {Replay} from '../src/sim/replay.js'
import {drive} from '../src/sim/pilot.js'

test('Suzuka gravel route: closure, two chicanes and grade separation',()=>{
  assert.equal(LENGTH,5821)
  assert.deepEqual(frame(LENGTH),frame(0))
  assert.deepEqual(frame(-12),frame(LENGTH-12))
  assert.ok(sections.find(s=>s.name==='西シケイン').s<sections.find(s=>s.name==='スプーン 1').s)
  assert.ok(sections.find(s=>s.name==='シケイン').s>over)
  const a=locate(under),b=locate(over)
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.2)
  assert.ok(b.y-a.y>9)
  let measured=0
  for(let i=0;i<LENGTH;i++){
    const p=road(i)
    assert.ok(Math.abs(p.k)<.08&&Math.abs(p.grade)<.18)
    assert.ok(p.safe>10&&p.safe<=62&&Math.abs(p.line)<5)
    measured+=locate(i).distanceTo(locate(i+1))
  }
  assert.ok(Math.abs(measured-LENGTH)<4,measured)
})
test('Throttle, braking, recovery and boundaries',()=>{
  const race=new Race({mode:2})
  const b=race.me
  for(let i=0;i<440;i++)race.step({gas:1,steer:0,brake:0})
  assert.ok(b.v>32&&b.gear===4)
  for(let i=0;i<110;i++)race.step({gas:1,steer:1,brake:0})
  assert.ok(b.d>2&&b.lean>.055&&b.lean<.12&&b.drift>.10)
  for(let i=0;i<600;i++)race.step({gas:0,steer:0,brake:1})
  assert.equal(b.v,0)
  race.recover()
  assert.equal(b.d,0)
})
function runRace(options,pilot=drive){
  const race=new Race(options)
  for(let i=0;i<26000*options.laps&&!race.done;i++){
    race.step(pilot(race))
    assert.ok(Number.isFinite(race.me.s))
  }
  return race
}
for(let grid=0;grid<3;grid++){
  test(grids[grid]+' cars battle and finish',()=>{
    const race=runRace({grid,laps:1,level:1})
    assert.equal(race.all.length,grids[grid])
    assert.ok(race.done)
    assert.ok(race.battles>20)
    assert.ok(race.passes>2)
    assert.ok(race.rank<=grids[grid])
    assert.equal(race.events.length,4)
    assert.ok(race.me.mistake<3)
    assert.ok(race.elapsed>140&&race.elapsed<176)
    assert.ok(race.topSpeed>55&&race.topSpeed<65)
  })
}
test('Race does not reward an unsteered throttle-only line',()=>{
  const race=runRace({grid:1,laps:1},()=>({gas:1,steer:0,brake:0}))
  assert.ok(race.me.mistake>3&&race.rank>3)
})
test('Three laps are continuous and each has four split times',()=>{
  const race=runRace({grid:0,laps:3,level:0,assist:1})
  assert.equal(race.times.length,3)
  assert.equal(race.events.filter(e=>e.type==='sector').length,9)
  assert.ok(Math.abs(race.me.finished-race.times.reduce((a,b)=>a+b))<.001)
  assert.equal(race.me.lap,3)
})
test('Time attack rolls over and replays the previous ghost',()=>{
  const race=new Race({mode:1})
  for(let i=0;i<22000&&!race.times.length;i++)race.step(drive(race))
  const lap=race.events.at(-1)
  assert.equal(lap.type,'lap');assert.equal(race.me.lap,2)
  assert.equal(lap.sectors.length,4)
  assert.ok(lap.record.length>1400)
  race.ghost=lap.record
  for(let i=0;i<1250;i++)race.step(drive(race))
  assert.ok(race.ghostState().s>300)
  assert.ok(race.ghostState().v>0)
  assert.equal(timeText(62.345),'1:02.345')
})
test('Replay is seekable and independent of the simulation',()=>{
  const race=new Race({grid:2})
  const trace=new Replay(race)
  for(let i=0;i<1200;i++){race.step(drive(race));trace.capture(race)}
  trace.seek(7)
  const s=trace.me.s
  trace.seek(1)
  assert.ok(trace.me.s<s)
  trace.seek(7)
  assert.equal(trace.me.s,s)
  assert.ok(race.me.s>trace.me.s)
  assert.equal(trace.all.length,16)
})
