import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Preview,copyWorld,TRY_SECONDS} from '../src/sim/preview.js'
import {World} from '../src/sim/world.js'
import {journey,depart} from '../src/sim/journey.js'
import {GOODS,bladePower} from '../src/sim/items.js'
import {PINS} from '../src/sim/charms.js'
import {HZ,RIGHT,MAGIC,ATTACK,JUMP} from '../src/sim/keys.js'
import {validSave} from '../src/profile.js'

test('all nine goods can be tried with no gold, leaving the existing book alone',()=>{
  for(const item of GOODS){
    const g=new World()
    g.data.hp=4
    const before=copyWorld(g)
    const sample=Preview.open(g,'item-'+item.key)
    assert.equal(sample.deal.key,item.key)
    const p=sample.game.data
    assert.equal(p.gold,0)
    assert.equal(p.stats.spent,0)
    assert.equal(p.stats.purchases,0)
    assert.ok(validSave(p))
    if(item.instant)assert.equal(p.hp,10)
    else assert.equal(p.levels[item.key],1)
    if(item.key==='blade')assert.equal(bladePower(p),11)
    for(let i=0;i<180;i++)sample.game.step(i===6?JUMP:ATTACK|RIGHT)
    assert.deepEqual(g.data,before.data)
    assert.deepEqual(g.foes,before.foes)
    assert.equal(g.random.state(),before.random.state())
  }
})
test('a preview preserves moving money and the exact random sequence even if the other future ends',()=>{
  const world=new World()
  for(let i=0;i<118;i++)world.step(RIGHT|(i>=72?ATTACK:0))
  assert.equal(world.data.run.loot.length,5)
  const original=copyWorld(world)
  const preview=Preview.open(world,'item-magnet'),g=preview.game
  assert.deepEqual(g.data.run.loot,world.data.run.loot)
  for(let i=0;i<130;i++)g.step(MAGIC)
  assert.ok(g.data.gold>world.data.gold)
  g.h.invincible=0
  g.hurt(100,1,'test')
  assert.ok(preview.done)
  assert.equal(g.state,'lost')
  assert.deepEqual(world.data,original.data)
  assert.equal(world.data.run.loot.length,5)
  for(let i=0;i<240;i++){
    world.step(RIGHT|ATTACK)
    original.step(RIGHT|ATTACK)
  }
  assert.deepEqual(world.foes,original.foes)
  assert.deepEqual(world.data,original.data)
  assert.equal(world.random.state(),original.random.state())
})
test('projected time runs for precisely 12 seconds and a gate ends it early',()=>{
  const world=new World()
  for(let i=0;i<217;i++)world.step()
  const preview=Preview.open(world,'item-wing')
  assert.equal(preview.left,12)
  for(let i=0;i<TRY_SECONDS*HZ-1;i++)preview.game.step()
  assert.equal(preview.done,false)
  preview.game.step()
  assert.equal(preview.left,0)
  assert.equal(preview.done,true)
  assert.equal(world.tick,217)
  const end=Preview.open(world,'item-heart')
  Object.assign(end.game.h,{x:end.game.map.exit,y:end.game.map.exitY})
  assert.equal(end.game.clear(),true)
  assert.equal(end.game.state,'result')
  assert.equal(end.done,true)
  assert.equal(world.state,'play')
  assert.equal(world.data.unlocked,0)
})
test('all four ornaments respect locks, ownership, and the identity of the live boss',()=>{
  for(const [i,item] of PINS.entries()){
    const p=journey()
    const n=i*3+2
    p.unlocked=n
    assert.ok(depart(p,n))
    const g=new World(p,true),id='pin-'+item.id
    assert.equal(Preview.open(g,id),null)
    p.cleared.push(n)
    p.complete=n===11
    const preview=Preview.open(g,id),r=preview.game
    assert.equal(r.boss,r.foes.find(f=>f.boss))
    assert.notEqual(r.boss,g.boss)
    assert.equal(r.data.gold,0)
    assert.equal(r.data.pin,item.id)
    assert.equal(r.data.pins,1<<i)
    assert.ok(validSave(r.data))
    assert.equal(Preview.open(r,id),null)
    p.pins=1<<i
    const owned=Preview.open(g,id)
    assert.equal(owned.game.data.gold,0)
    assert.equal(owned.game.data.pin,item.id)
    assert.equal(p.pin,'')
  }
})
test('a full upgrade, a redundant potion or a paused run cannot produce an invalid sale',()=>{
  const g=new World()
  g.data.levels.blade=5
  for(const id of ['item-blade','item-milk','unknown','pin-nope','item-none'])assert.equal(Preview.open(g,id),null)
  g.state='result'
  assert.equal(Preview.open(g,'item-wing'),null)
})
