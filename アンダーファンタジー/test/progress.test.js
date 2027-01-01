import test from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../src/sim/world.js'
import {journey,depart,outfit} from '../src/sim/journey.js'
import {OUTFITS} from '../src/sim/lands.js'
import {claimAll,open,treasure} from '../src/sim/loot.js'
import {GOODS,PERMANENT,offer,maxHealth,magicPower,magicCount,pullRange,dashWait,bellCount} from '../src/sim/items.js'
import {Profile,settings,validSave} from '../src/profile.js'
import {JUMP,RIGHT,ATTACK,MAGIC,defaults} from '../src/sim/keys.js'
import {Quality} from '../src/render/quality.js'

function memory() {
  const m=new Map()
  return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),m}
}
function purse(n) {
  const p=journey()
  p.gold=p.stats.gold=n
  return p
}
test('all prices are enforced and the highest rank cannot be purchased twice',()=>{
  const p=purse(10000),g=new World(p)
  assert.equal(GOODS.length,9)
  assert.equal(offer(p,'unknown'),null)
  assert.equal(g.buy('unknown'),false)
  for(const row of PERMANENT) {
    for(const [i,price] of row.prices.entries()){
      assert.equal(offer(p,row.key).price,price)
      const old=p.gold
      assert.ok(g.buy(row.key))
      assert.equal(p.levels[row.key],i+1)
      assert.equal(old-p.gold,price)
      assert.ok(validSave(p))
    }
    const old=structuredClone(p)
    assert.equal(g.buy(row.key),false)
    assert.deepEqual(p,old)
    assert.equal(offer(p,row.key).full,true)
  }
  assert.equal(magicPower(p),20);assert.equal(magicCount(p),4)
  assert.equal(maxHealth(p),18);assert.equal(p.hp,18)
  assert.ok(Math.abs(pullRange(p)-6.7)<.001)
  assert.ok(Math.abs(dashWait(p)-.44)<.001)
  assert.equal(bellCount(p),3)
  assert.equal(g.buy('milk'),false)
  p.hp=3
  assert.ok(g.buy('milk'))
  assert.equal(p.hp,9)
  g.state='lost'
  assert.equal(g.buy('milk'),false)
})
test('the fairy, magic upgrades, bell and boots work after restoring an adventure',()=>{
  const p=purse(580)
  let g=new World(p)
  for(const item of ['wand','fairy','bell','wing','wing'])assert.ok(g.buy(item))
  p.hp=5
  g=new World(structuredClone(p))
  g.h.x=4.45
  g.step(MAGIC|JUMP|RIGHT)
  assert.equal(g.shots.filter(x=>x.kind==='magic').length,3)
  assert.equal(g.shots.filter(x=>x.kind==='pico').length,1)
  for(let i=0;i<3;i++){
    for(let j=0;j<14;j++)g.step()
    g.step(JUMP)
  }
  assert.equal(g.read().filter(e=>e.type==='wing').length,2)
  for(const f of g.foes.slice(0,6))g.strike(f,999,'cut')
  assert.equal(g.data.stats.kills,6)
  assert.equal(g.data.hp,7)
  assert.ok(validSave(g.data))
})
test('collectibles, an opened chest and coins in flight survive restart and retry once',()=>{
  const g=new World()
  const f=g.foes[0]
  g.strike(f,99,'cut')
  open(g,0);open(g,0)
  const sum=f.gold+g.map.chests[0].worth
  assert.equal(g.data.stats.chests,1)
  assert.equal(g.data.gold,0)
  const store=memory(),book=new Profile(store)
  assert.ok(book.save(g.data))
  const other=new World(new Profile(store).read())
  assert.ok(other.foes[0].dead)
  other.h.invincible=0
  other.hurt(80,-1,'test')
  assert.equal(other.state,'lost')
  assert.ok(other.retry())
  assert.ok(other.foes[0].dead)
  open(other,0)
  assert.equal(other.data.stats.chests,1)
  for(let i=0;i<1480;i++)treasure(other,false)
  assert.equal(other.data.run.loot.length,0)
  assert.equal(other.data.gold,sum)
  claimAll(other)
  assert.equal(other.data.gold,sum)
  assert.ok(validSave(other.data))
})
test('stars are unique between visits and costumes are gated by the real total',()=>{
  const p=journey(),star=new World(p).map.stars[0]
  assert.equal(outfit(p,1),false)
  for(let run=0;run<2;run++){
    assert.ok(depart(p,0))
    const g=new World(p)
    Object.assign(g.h,{x:star.x,y:star.y-.7})
    treasure(g,false);treasure(g,false)
    assert.equal(g.read().filter(e=>e.type==='star').length,1-run)
    assert.equal(p.stars[0],1)
  }
  p.stars[0]=7
  assert.ok(outfit(p,1))
  assert.equal(outfit(p,OUTFITS.length-1),false)
  assert.equal(outfit(p,-1),false)
  assert.equal(depart(p,9),false)
  assert.ok(validSave(p))
})
test('save generations tolerate a partial write without aliasing the live object or another slot',()=>{
  const store=memory(),book=new Profile(store)
  const p=purse(35)
  assert.ok(book.save(p,0))
  const copy=book.read(0)
  assert.ok(new World(p).buy('blade'))
  assert.ok(book.save(p,0))
  assert.equal(book.preview(0).gold,27)
  p.gold=0;copy.levels.blade=9
  assert.equal(book.preview(0).gold,27)
  assert.equal(book.preview(0).levels.blade,1)
  assert.ok(book.select(1))
  assert.ok(book.save(purse(118)))
  const key=Array.from(store.m.keys()).find(k=>k.endsWith('book.0.0'))
  store.m.set(key,'{"serial":2,"data":')
  const reload=new Profile(store)
  assert.equal(reload.settings.slot,1)
  assert.equal(reload.read(0).gold,35)
  assert.equal(reload.read().gold,118)
  assert.equal(reload.read(2),null)
  assert.equal(reload.select(3),false)
  assert.equal(reload.save(p,0),false)
  assert.equal(reload.read(0).gold,35)
})
test('invalid saves, levels and duplicate key bindings never reach the simulation',()=>{
  for(const fix of [
    p=>p.stage=100,p=>p.stars[2]=1,p=>p.stats.spent=1,p=>p.run.coins=[1,1],p=>p.run.chests=[500],
    p=>p.run.loot=[{v:1,x:NaN}],p=>p.levels.wing=3,p=>p.levels.blade=-1,p=>p.hp=100,p=>p.mana=Infinity,
    p=>p.outfit=2,p=>p.times[3]=-1,p=>p.run.lamp=99,p=>p.run.time=NaN,p=>p.mode='other',p=>p.seen=null
  ]) {
    const p=journey()
    fix(p)
    assert.equal(validSave(p),false,String(fix))
  }
  const raw={music:900,touch:-1,shake:0,quality:'3',keys:{...defaults(),attack:'Space'}}
  assert.deepEqual(settings(raw),settings())
  const book=new Profile(memory())
  assert.equal(book.bind('attack','<bad>'),false)
  assert.ok(book.bind('attack','Space'))
  assert.equal(book.settings.keys.jump,'KeyX')
  assert.equal(book.settings.keys.attack,'Space')
  const fail=new Profile({setItem(){throw Error('full')}})
  assert.equal(fail.save(journey()),false)
  assert.equal(fail.available,false)
})
test('slow frames lower automatic resolution and fast frames recover it without changing manual presets',()=>{
  const q=new Quality()
  q.reset(0,1080)
  assert.equal(q.limit,900)
  for(let i=0;i<300;i++)q.frame(1/26)
  assert.equal(q.limit,540)
  for(let i=0;i<4260;i++)q.frame(1/60)
  assert.equal(q.limit,900)
  q.reset(3,1080)
  for(let i=0;i<460;i++)q.frame(1/15)
  assert.equal(q.limit,1280)
})
