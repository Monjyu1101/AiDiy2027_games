import {test} from 'node:test'
import assert from 'node:assert/strict'
import {creatureBit,SPECIES,ALL_SPECIES,discoveries} from '../src/sim/album.js'
import {journey,depart} from '../src/sim/journey.js'
import {FOLK} from '../src/sim/foes.js'
import {validSave} from '../src/profile.js'
import {World} from '../src/sim/world.js'
import {stage} from '../src/sim/stages.js'

test('the album lists the true first encounter and actual reward of each collectible figure',()=>{
  assert.equal(SPECIES.length,Object.keys(FOLK).length)
  const p=journey()
  p.unlocked=11
  for(const entry of SPECIES){
    const {kind,first,bit}=entry
    for(let n=0;n<first;n++)assert.ok(!stage(n).mobs.some(m=>m.kind===kind))
    depart(p,first)
    const g=new World(p),f=g.foes.find(m=>m.kind===kind)
    assert.ok(f)
    assert.equal(f.gold,entry.reward)
    assert.ok(!(p.catalog&bit))
    if(f.boss)g.arena=true
    g.strike(f,1e5,'test')
    assert.equal(p.catalog&bit,bit)
    assert.equal(validSave(p),true)
  }
  assert.equal(p.catalog,ALL_SPECIES)
  assert.equal(discoveries(p),13)
  assert.equal(validSave({...p,catalog:ALL_SPECIES+1}),false)
})
test('a previous book can restore the album from cleared guardians and the current room',()=>{
  const p=journey()
  delete p.catalog
  p.run.defeated=[0]
  p.cleared=[0,1,2]
  p.unlocked=3
  assert.ok(validSave(p))
  const g=new World(p)
  assert.ok(p.catalog&creatureBit('king'))
  assert.ok(p.catalog&creatureBit(g.foes[0].kind))
  assert.equal(discoveries(p),2)
})
