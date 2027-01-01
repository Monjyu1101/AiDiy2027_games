import {test} from 'node:test'
import assert from 'node:assert/strict'
import {LENGTH,road} from '../src/sim/track.js'
import {Race,STEP} from '../src/sim/race.js'
import {GateRun,centerBonus,isBetter,medal,stages} from '../src/sim/gates.js'
import {ride} from '../tools/sim/rider.js'

test('each gate is on asphalt and each line goes through its center',()=>{
  const full=stages.at(-1)
  assert.equal(full.gates.at(-1).s,LENGTH)
  assert.equal(full.gates.length,40)
  for(const [i,course] of stages.entries()){
    let prev=course.start
    const run=new GateRun(i)
    for(const g of course.gates){
      assert.ok(g.s-prev>=65,course.name)
      assert.ok(Math.abs(g.d)+g.radius<road(g.s).width)
      assert.ok(Math.abs(run.lineAt(g.s)-g.d)<.001)
      prev=g.s
    }
  }
})
test('gate edges are inclusive, near-misses break a streak, and the same crossing never scores twice',()=>{
  const r=new GateRun()
  const cross=(offset)=>{
    const {s,d}=r.next
    const rider={s:s+.3,d:d+offset+.3}
    const e=r.check(s-.3,d+offset-.3,rider,5,STEP)
    assert.ok(Math.abs(e.time-(5-STEP*.5))<.001)
    assert.equal(r.check(s-.3,d,rider,5,STEP),undefined)
    return e
  }
  assert.equal(cross(0).center,true)
  assert.equal(cross(r.next.radius).hit,true)
  assert.equal(cross(r.next.radius+.01).hit,false)
  assert.equal(r.streak,0)
  assert.equal(r.longest,2)
  assert.equal(r.hits,2)
  assert.equal(r.centers,1)
  assert.deepEqual(r.marks,[2,1,0])
})
test('medals and bests value gates first, then adjusted time',()=>{
  assert.deepEqual([5,6,7,8,9,10].map(n=>medal(n,10)),[0,1,1,2,2,3])
  assert.deepEqual([23,24,32,40].map(n=>medal(n,40)),[0,1,2,3])
  const a={hits:8,adjusted:32}
  assert.ok(isBetter(a,null))
  assert.ok(!isBetter(a,a))
  assert.ok(!isBetter({hits:7,adjusted:20},a))
  assert.ok(isBetter({hits:9,adjusted:40},a))
  assert.ok(isBetter({hits:8,adjusted:31.9},a))
})
for(let stage=0;stage<stages.length;stage++){
  test('gate course '+stages[stage].name+' finishes with one result and no race history',()=>{
    const race=new Race({mode:3,stage})
    assert.equal(race.all.length,1)
    assert.equal(race.me.s,stages[stage].start)
    for(let i=0;i<23000&&!race.done;i++)race.step(ride(race))
    assert.ok(race.done)
    const r=race.trial.result
    assert.equal(race.events.length,stages[stage].gates.length)
    assert.ok(race.events.every(e=>e.type==='gate'))
    assert.equal(race.me.finished,r.time)
    assert.equal(race.me.lap,1)
    assert.equal(race.times.length,0)
    assert.equal(r.adjusted,r.time-r.centers*centerBonus)
    assert.ok(r.medal>=2,JSON.stringify(r))
    assert.equal(race.usePush(),false)
    race.step(ride(race))
    assert.equal(race.trial.result,r)
  })
}
test('a straight throttle run cannot earn gold on the full course',()=>{
  const r=new Race({mode:3,stage:4})
  for(let i=0;i<25000&&!r.done;i++)r.step({gas:1,steer:0,brake:0})
  assert.ok(r.done)
  assert.ok(r.trial.result.medal<3)
})
