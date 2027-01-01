import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../src/sim/world.js'
import {journey} from '../src/sim/journey.js'
import {PINS,pinInfo} from '../src/sim/charms.js'
import {validSave} from '../src/profile.js'
import {RIGHT,ATTACK,DASH,MAGIC} from '../src/sim/keys.js'

function ready(id) {
  const p=journey()
  p.unlocked=11
  p.cleared=Array.from({length:12},(_,i)=>i)
  p.complete=true
  p.gold=p.stats.gold=700
  const g=new World(p)
  if(id)assert.equal(g.pin(id),true)
  return g
}

function elapse(g,n,mask=0) {
  for(let i=0;i<n;i++)g.step(mask)
  return g.read()
}

test('only owning the corresponding light opens the shelf and exchanging a pin is free',()=>{
  const g=new World(),p=g.data
  assert.equal(g.pin('missing'),false)
  for(const [i,item] of PINS.entries()){
    const gate=i*3+2
    p.unlocked=gate
    p.gold=item.price-1
    p.stats.gold=p.gold+p.stats.spent
    assert.equal(pinInfo(p,item.id).locked,true)
    assert.equal(g.pin(item.id),false)
    p.cleared.push(gate)
    p.complete=gate===11
    assert.equal(pinInfo(p,item.id).locked,false)
    assert.equal(g.pin(item.id),false)
    p.gold++
    p.stats.gold++
    assert.equal(g.pin(item.id),true)
    assert.equal(p.pin,item.id)
    assert.equal(p.gold,0)
    assert.equal(validSave(p),true)
  }
  const spent=p.stats.spent
  assert.equal(p.pins,15)
  assert.equal(g.pin('hour'),true)
  assert.equal(p.pin,'')
  for(const item of PINS)assert.equal(g.pin(item.id),true)
  assert.equal(p.stats.purchases,4)
  assert.equal(p.stats.spent,spent)
  assert.equal(p.gold,0)
  assert.equal(validSave(p),true)
})

test('pre-ornament saves remain readable and invalid equipment is rejected',()=>{
  const p=journey()
  delete p.pin; delete p.pins
  assert.equal(validSave(p),true)
  new World(p)
  assert.equal(p.pins,0)
  assert.equal(p.pin,'')
  for(const pin of ['hour','unknown',{},true])assert.equal(validSave({...p,pin}),false)
  for(const pins of [-1,1,2,4,8,16,.1])assert.equal(validSave({...p,pins}),false)
})

test('water shield recharges in cave time, not when re-equipped',()=>{
  const g=ready('pool'),p=g.data,life=p.hp
  elapse(g,158) // Wait for the protective flash when entering a stage.
  g.hurt(2,1,'thorn')
  assert.equal(p.hp,life)
  assert.equal(g.ward,14)
  g.pin('pool');g.pin('pool')
  elapse(g,120)
  assert.ok(g.ward>12.9)
  g.hurt(2,1,'thorn')
  assert.equal(p.hp,life-2)
  elapse(g,1650)
  assert.equal(g.ward,0)
  g.hurt(2,-1,'thorn')
  assert.equal(p.hp,life-2)
  assert.equal(g.read().at(-1)?.type,'ward')
})

test('petal dash can strike a target only once per crossing',()=>{
  const g=ready('bloom'),f=g.foes[0]
  f.x=6.97
  g.h.x=5.77
  f.hp=f.max=90
  const hits=elapse(g,39,DASH|RIGHT).filter(e=>e.method==='bloom')
  assert.equal(hits.length,1)
  assert.equal(hits[0].amount,13)
  assert.equal(f.hp,77)
  assert.ok(g.h.x>f.x)
})

test('the third slash fires one crescent that can hit two targets once each',()=>{
  const g=ready('echo'),f=g.foes[0]
  f.x=6.6; f.hp=f.max=90
  g.foes=[f,{...f,id:1,x:8.7}]
  const events=elapse(g,165,ATTACK)
  assert.equal(events.filter(e=>e.type==='echo').length,1)
  assert.deepEqual(events.filter(e=>e.method==='echo').map(e=>e.id),[0,1])
  assert.deepEqual(g.foes.map(f=>f.hp),[79,79])
})

test('the dragon clock suspends enemy bodies and shots while allowing casts and movement',()=>{
  const g=ready('hour')
  g.foes=g.foes.slice(1)
  const foe=g.foes[0],before=JSON.stringify(foe)
  g.shoot('seed',12,3,-1,0)
  const hostile=g.shots[0]
  g.step(MAGIC)
  elapse(g,69,RIGHT)
  assert.equal(JSON.stringify(foe),before)
  assert.equal(hostile.x,12)
  assert.equal(hostile.age,0)
  assert.ok(g.h.x>4 && g.frozen>1.3)
  assert.ok(g.shots.some(s=>s.ally && s.age>.5))
  g.pin('hour');g.pin('hour')
  assert.ok(g.clockWait>11)
  elapse(g,180)
  assert.equal(g.frozen,0)
  assert.ok(hostile.x<12)
  g.step(MAGIC)
  assert.equal(g.frozen,0)
  assert.equal(g.data.stats.casts,2)
  assert.ok(validSave(g.data))
})
