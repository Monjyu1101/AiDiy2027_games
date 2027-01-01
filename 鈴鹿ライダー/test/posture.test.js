import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Posture} from '../src/render/posture.js'
import {numbers,Race} from '../src/sim/race.js'
import {Replay} from '../src/sim/replay.js'

const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,[x,y].join(' / '))
test('rider 63 tucks on the straight and rises under braking',()=>{
  assert.equal(numbers[0],63)
  assert.equal(new Set(numbers).size,numbers.length)
  const rider=new Posture()
  const straight=rider.update({v:76,lean:0,brake:0}).head.clone()
  const brake=rider.update({v:59,lean:0,brake:1}).head
  assert.ok(brake.y-straight.y>.24&&brake.z>straight.z+.15)
  near(rider.seat.x,0)
})
test('the rider mirrors hips, head and inside knee on direction changes',()=>{
  const left=new Posture().update({v:40,lean:-.8})
  const right=new Posture().update({v:40,lean:.8})
  assert.ok(left.head.x<-.25&&left.seat.x<-.11)
  near(left.head.x,-right.head.x);near(left.seat.x,-right.seat.x)
  near(left.sides[0].knee.x,-right.sides[1].knee.x)
  near(left.sides[0].elbow.x,-right.sides[1].elbow.x)
  assert.ok(right.sides[1].knee.x>.4&&right.sides[0].knee.x>-.24)
})
test('boots and gloves are fixed, joints preserve limb lengths and road clearance',()=>{
  const p=new Posture()
  for(let i=-104;i<=104;i++)for(const brake of [0,.5,1])for(const v of [0,28,62,91]){
    const lean=i/100,force=.032*(1-2*brake)
    p.update({v,lean,brake,force},1.3)
    for(const s of p.sides){
      near(s.wrist.x,s.sign*.302);near(s.ankle.x,s.sign*.207)
      near(s.shoulder.distanceTo(s.elbow),s.arm.upper)
      near(s.wrist.distanceTo(s.elbow),s.arm.lower)
      near(s.hip.distanceTo(s.knee),s.leg.upper)
      near(s.ankle.distanceTo(s.knee),s.leg.lower)
      assert.ok(s.clearance>.01)
      const h=s.elbow.y*Math.cos(force)-s.elbow.z*Math.sin(force)
      const gap=.024+.093*(1-Math.cos(lean))+h*Math.cos(lean)-s.elbow.x*Math.sin(lean)-.082
      assert.ok(gap>0,'elbow at '+lean+': '+gap)
    }
  }
})
test('replay preserves weight transfer and returns to the same posture after seeking',()=>{
  const race=new Race({mode:2,point:1}),trace=new Replay(race)
  for(let k=0;k<40;k++){race.step({steer:-.84,gas:0,brake:1});trace.capture(race)}
  const p=new Posture()
  const head=p.update(trace.seek(.25).me).head.clone()
  assert.ok(trace.me.brace>.6)
  p.update(trace.seek(.05).me)
  near(p.update(trace.seek(.25).me).head.distanceTo(head),0)
})
