import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../src/sim/world.js'
import {Guide,want} from '../src/sim/guide.js'
import {journey,depart} from '../src/sim/journey.js'
import {MODES} from '../src/sim/items.js'
import {COUNT,SHARDS,shardCount} from '../src/sim/lands.js'
import {validSave} from '../src/profile.js'
import {LEFT,RIGHT,UP,DOWN,JUMP,USE} from '../src/sim/keys.js'

function reachExit(g,scout,buy=false) {
  for(let i=0;i<15000&&g.state==='play';i++) {
    g.step(scout.drive(g))
    if(buy && g.state==='play'){
      const product=want(g.data)
      if(product)assert.equal(g.buy(product),true)
    }
    g.read()
    if(g.changed&&i%10===0){
      assert.ok(validSave(g.data),'a change must remain saveable')
      g.changed=false
    }
  }
  assert.equal(g.state,'result',g.data.mode+' stage '+g.data.stage+' at x='+g.h.x)
  assert.ok(validSave(g.data))
}

for(const difficulty of MODES){
  test(difficulty.key+': a continuous trip with real purchases reaches all 24 shards and 4 keepers',()=>{
    let p=journey(difficulty.key)
    for(let i=0;i<COUNT;i++){
      assert.ok(depart(p,i))
      const g=new World(p)
      reachExit(g,new Guide(),true)
      assert.equal(g.data.stars[i],i%3===2?0:7)
      p=JSON.parse(JSON.stringify(g.data))
    }
    assert.ok(p.complete)
    assert.equal(shardCount(p),SHARDS)
    assert.equal(p.stats.falls,0)
    assert.equal(p.stats.deaths,0)
    assert.equal(p.stats.bosses,4)
    assert.equal(p.stats.gold,p.gold+p.stats.spent)
  })
}
test('the lower routes across all eight caves work with an unmodified jump, no purchases and no damage boosts',()=>{
  for(let i=0;i<COUNT;i++){
    if(i%3===2)continue
    const p=journey()
    p.unlocked=i
    assert.ok(depart(p,i))
    const g=new World(p)
    g.foes=[]
    reachExit(g,new Guide(false))
    assert.ok(Object.values(p.levels).every(n=>n===0))
    assert.equal(p.stats.falls,0)
    assert.equal(p.stats.damage,0)
  }
})
test('each cave also has a walking and single-jump route without dashing, springs or updrafts',()=>{
  for(let i=0;i<COUNT;i++){
    if(i%3===2)continue
    const p=journey()
    p.unlocked=i
    assert.ok(depart(p,i))
    const g=new World(p),guide=new Guide(false)
    g.foes=[]
    for(let t=0;t<13000&&g.state==='play';t++){
      const h=g.h
      let k=guide.drive(g)&(LEFT|RIGHT|UP|DOWN|JUMP|USE)
      // Walk off the 1-2 shelf and jump from the lower rock. In 4-1
      // jump over the mushroom. Hold down in midair to bypass drafts.
      if(i===1&&h.x>88.9&&h.x<91.8)k=RIGHT
      if(h.ground<0)k|=DOWN
      if(i===9&&h.x>49.2&&h.x<50&&h.ground>=0)k=JUMP|RIGHT
      g.step(k)
      for(const event of g.read())assert.ok(!['wind','bounce','wing','dash','splash'].includes(event.type),
        'stage '+i+' used '+event.type+' at '+h.x)
    }
    assert.equal(g.state,'result','stage '+i)
    assert.equal(p.stats.damage,0)
  }
})
