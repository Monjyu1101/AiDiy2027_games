import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Circuit,stopWatch,trialScore,rounds} from '../src/sim/circuit.js'
import {World} from '../src/sim/world.js'
import {journey,depart} from '../src/sim/journey.js'
import {Guide,want} from '../src/sim/guide.js'
import {validSave} from '../src/profile.js'
import {runCampaign} from '../tools/check/replay.js'
import {Effects} from '../src/ui/spark.js'

test('entry, time rounding and illegitimate trial records',()=>{
  assert.throws(()=>new Circuit(journey()))
  assert.equal(stopWatch(59.996),'01:00.00')
  assert.equal(stopWatch(3760.15),'1:02:40.15')
  assert.equal(trialScore({stats:{time:64.261,damage:7}}),78.26)
  assert.equal(validSave({...journey(),rush:{wins:1,best:2}}),false)
})

test('real campaign inventory carries a second journey through all four rematches, separate from the wallet',()=>{
  const {completed}=runCampaign()
  const p=structuredClone(completed)
  const race=new Circuit(p)
  assert.ok(race.book!==p && race.book.stats!==p.stats)
  assert.equal(race.next(),false)
  for(const [i,n] of rounds.entries()){
    const g=new World(race.book,true)
    assert.equal(g.data.stage,n)
    assert.ok(g.rematch)
    assert.equal(g.map.lamps.length,0)
    assert.ok(new World(structuredClone(race.book)).map.lamps.length>0)
    assert.ok(g.boss.max>new World(structuredClone(race.book)).boss.max)
    if(i===0)assert.ok(g.pin('hour'))
    assert.equal(race.record(g),false)
    const guide=new Guide()
    for(let t=0;t<20000&&g.state==='play';t++){
      g.step(guide.drive(g))
      const item=want(g.data)
      if(item)g.buy(item)
      g.read()
    }
    assert.equal(g.state,'result')
    assert.ok(g.bossDown)
    assert.deepEqual(p,completed)
    assert.ok(race.record(g))
    assert.equal(race.record(g),false)
    assert.equal(race.laps.length,i+1)
    const {hp,mana}=race.book
    assert.equal(race.next(),i<3)
    assert.equal(hp,race.book.hp)
    assert.equal(mana,race.book.mana)
  }
  assert.equal(race.done,true)
  assert.deepEqual(p.rush,{wins:1,best:race.score})
  assert.ok(validSave(p))
  assert.deepEqual({...p,rush:undefined},{...completed,rush:undefined})
  const again=new Circuit(p)
  const second=new World(again.book,true)
  second.h.invincible=0
  second.hurt(50,-1,'test')
  assert.equal(second.state,'lost')
  assert.equal(second.retry(),false)
  assert.equal(again.next(),false)
  assert.equal(again.record(second),false)
  assert.equal(p.rush.wins,1)
})

test('one wind chime per column, even when repeatedly hovering at the top',()=>{
  const p=journey()
  p.unlocked=9
  depart(p,9)
  const g=new World(p),wind=g.map.winds[0]
  g.foes=[]
  Object.assign(g.h,{x:wind.x,y:wind.y+.23,ground:-1,vy:0})
  let chimes=0
  for(let i=0;i<720;i++){
    g.step()
    chimes+=g.read().filter(e=>e.type==='wind').length
  }
  assert.equal(chimes,1)
  assert.ok(Math.abs(g.h.y-wind.y-wind.h)<.21)
})

test('damage labels merge a volley per target without hiding later attacks',()=>{
  const fx=Object.create(Effects.prototype)
  fx.messages=[]
  for(const n of [20,10,10,10])fx.message(1,2,n,'white',.34,.8,'stars-1-4')
  fx.message(1,2,20,'white',.34,.8,'stars-1-3')
  fx.message(1,2,8)
  assert.deepEqual(fx.messages.map(m=>m.label),[50,20,8])
})
