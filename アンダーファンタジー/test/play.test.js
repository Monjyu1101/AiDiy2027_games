import test from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../src/sim/world.js'
import {stage,position} from '../src/sim/stages.js'
import {journey,depart} from '../src/sim/journey.js'
import {Guide,want} from '../src/sim/guide.js'
import {LEFT,RIGHT,UP,DOWN,ATTACK,MAGIC,JUMP,DASH,DT,USE} from '../src/sim/keys.js'
import {COUNT,SHARDS,shardCount,code,isArena,earnedLamps} from '../src/sim/lands.js'
import {validSave} from '../src/profile.js'
import {beneath,body} from '../src/sim/motion.js'
import {MODES,maxHealth} from '../src/sim/items.js'
import {FOLK} from '../src/sim/foes.js'
import {advanceShots} from '../src/sim/battle.js'

function fresh(i=0,mode='normal') {
  const p=journey(mode)
  p.unlocked=i
  assert.ok(depart(p,i))
  return new World(p)
}
function move(g,n=1,k=0) {
  for(let i=0;i<n;i++)g.step(k)
  return g.read()
}
function traveler(g,x,y=0) {
  const t=beneath(g,x,y)
  assert.ok(t,'expected a floor')
  g.h=body(x,t.y,t.id)
}
const close=(x,y)=>assert.ok(Math.abs(x-y)<.00001,x+' expected '+y)

test('the twelve stages have consistent exits, ground, optional collectibles and spawn bounds',()=>{
  const found=new Set()
  assert.equal(COUNT,12)
  let stars=0
  for(let k=0;k<COUNT;k++){
    const m=stage(k),g=fresh(k)
    assert.deepEqual(m,g.map)
    assert.equal(m.index,k)
    assert.equal(new Set(m.platforms.map(t=>t.id)).size,m.platforms.length)
    assert.equal(m.stars.length,isArena(k)?0:3)
    stars+=m.stars.length
    assert.equal(beneath(g,m.exit,m.exitY).y,m.exitY)
    assert.equal(beneath(g,2.6).kind,'bank')
    assert.ok(!g.gate)
    assert.ok(m.lamps.length)
    const grounded=[...m.lamps,...m.pads,...m.chests,...m.signs,...m.props]
    for(const t of grounded)assert.equal(beneath(g,t.x,t.y).y,t.y)
    for(const t of m.platforms)assert.ok(t.a<t.b)
    for(const t of m.thorns)assert.ok(t.a<t.b&&beneath(g,(t.a+t.b)/2,t.y).y===t.y)
    for(const f of g.foes) {
      found.add(f.kind)
      assert.ok(f.hp>0 && f.w>0 && f.h>0 && f.a<=f.x && f.b>=f.x)
      assert.ok(f.gold>0)
    }
    for(const t of m.coins)assert.ok(t.value>0&&t.x>0&&t.x<m.width)
    assert.equal(g.foes.filter(f=>f.boss).length,Number(isArena(k)))
  }
  assert.deepEqual(found,new Set(Object.keys(FOLK)))
  assert.equal(stars,SHARDS)
  assert.throws(()=>stage(-1))
  assert.throws(()=>stage(COUNT))
})

test('short hop, full jump and a buffered landing jump have distinct trajectories',()=>{
  const a=fresh(),b=fresh()
  let short=0,full=0
  for(let i=0;i<105;i++) {
    a.step(i<6?JUMP:0)
    b.step(i<90?JUMP:0)
    short=Math.max(a.h.y,short)
    full=Math.max(b.h.y,full)
  }
  assert.ok(short>0 && short<1.2 && full>2.45 && full<2.61)
  assert.ok(a.h.ground>=0 && b.h.ground<0)
  const e=move(b,17,JUMP)
  assert.equal(e.filter(o=>o.type==='jump').length,2)
  assert.ok(b.h.vy>7)
  assert.ok(b.h.y>0)
  move(b,150,JUMP)
  close(b.h.y,0)
})
test('jump grace after running off a rock, and one air dash before landing',()=>{
  const g=fresh()
  g.foes=[]
  traveler(g,23.5)
  move(g,24,RIGHT)
  assert.ok(g.h.ground<0)
  assert.ok(move(g,1,RIGHT|JUMP).some(e=>e.type==='jump'))
  move(g,32,RIGHT|JUMP)
  assert.ok(move(g,1,RIGHT|DASH).some(e=>e.type==='dash'))
  assert.equal(g.h.airDash,true)
  const hp=g.data.hp
  g.hurt(4,-1,'test')
  assert.equal(g.data.hp,hp)
  move(g,3);g.h.dashWait=0
  assert.equal(move(g,1,DASH).some(e=>e.type==='dash'),false)
  move(g,106)
  assert.equal(g.h.airDash,false)
})
test('pass through from below, land, drop back down, and stand on moving shelves',()=>{
  const g=fresh()
  g.foes=[]
  traveler(g,15)
  move(g,115,JUMP)
  close(g.h.y,1.65)
  move(g)
  assert.ok(move(g,1,DOWN|JUMP).some(e=>e.type==='drop'))
  move(g,70,DOWN)
  close(g.h.y,0)
  const f=fresh(7)
  f.foes=[]
  const tile=f.lifts[1]
  f.h=body((tile.a+tile.b)*.5,tile.y,tile.id)
  for(let i=0;i<700;i++){
    f.step()
    close(f.h.x,(tile.a+tile.b)*.5)
    close(f.h.y,tile.y)
  }
  const initial=position(f.map.platforms[tile.id],0)
  const repeat=position(f.map.platforms[tile.id],tile.period)
  close(initial.a,repeat.a);close(initial.y,repeat.y)
})
test('fall protection respects difficulty and returns the hero to a safe point',()=>{
  for(const d of MODES) {
    const g=fresh(0,d.key)
    g.foes=[]
    const hp=g.data.hp
    traveler(g,23)
    move(g,1)
    g.h=body(25,-3.44,-1);g.h.vy=-12
    const ev=move(g)
    assert.ok(ev.some(e=>e.type==='splash'))
    assert.equal(g.data.hp,hp-(d.key==='story'?0:d.key==='night'?2:1))
    assert.equal(g.data.stats.falls,1)
    close(g.h.x,23);close(g.h.y,0)
    assert.ok(g.h.invincible)
  }
})
test('the first real combo drops five coins and the first upgrade actually increases damage',()=>{
  const g=fresh(),p=g.data
  move(g,72,RIGHT)
  const events=move(g,46,RIGHT|ATTACK)
  assert.equal(p.gold,3)
  assert.equal(p.run.loot.length,5)
  assert.equal(p.run.loot.reduce((n,c)=>n+c.v,0),5)
  assert.ok(p.run.loot.every(c=>c.vy>0))
  assert.equal(events.find(e=>e.type==='hit').amount,8)
  move(g,32,RIGHT|ATTACK)
  move(g,21)
  const xs=p.run.loot.map(c=>c.x)
  assert.equal(xs.length,5)
  assert.ok(Math.max(...xs)-Math.min(...xs)>3)
  assert.ok(p.run.loot.every(c=>c.magnet&&c.y>1.7))
  assert.equal(p.gold,3)
  move(g,105)
  assert.equal(p.gold,8)
  assert.ok(g.buy('blade'))
  assert.equal(g.buy('blade'),false)
  assert.equal(p.gold,0)
  move(g,10)
  move(g,86,RIGHT)
  assert.equal(move(g,21,RIGHT|ATTACK).find(e=>e.type==='hit').amount,11)
  assert.equal(p.gold+p.stats.spent,p.stats.gold)
  assert.ok(validSave(p))
})
test('a reflected enemy seed is friendly, while a ground shockwave is not',()=>{
  const g=fresh()
  const p=g.h
  g.shoot('seed',p.x+1.4,p.y+.77,-.2,0)
  g.shoot('wave',p.x+1.42,p.y+.35,-.21,0)
  const ev=move(g,9,ATTACK)
  assert.ok(ev.some(e=>e.type==='parry'))
  assert.equal(g.data.stats.parries,1)
  assert.equal(g.shots[0].ally,true)
  assert.equal(g.shots[1].ally,false)
})
test('an aerial plunge bounces on an opponent and a missed plunge strikes the ground',()=>{
  const g=fresh()
  g.h=body(g.foes[0].x,2,-1)
  g.h.vy=-1
  const e=move(g,12,DOWN|ATTACK)
  assert.ok(e.some(v=>v.method==='dive'))
  assert.ok(g.h.vy>0)
  const f=fresh()
  move(f,27,JUMP)
  assert.ok(move(f,30,DOWN|ATTACK).some(v=>v.type==='slam'))
})
test('a spell killing a guardian clears simultaneous hits and seals, only once',()=>{
  for(const i of [2,5,8,11]){
    const g=fresh(i)
    traveler(g,g.map.exit)
    assert.equal(g.clear(),false)
    traveler(g,18)
    move(g)
    const b=g.boss
    assert.ok(g.arena && !g.bossDown)
    for(let j=0;j<6;j++)g.shoot('magic',b.x,b.y+.71,0,0,{ally:true,damage:b.hp})
    advanceShots(g)
    assert.equal(g.shots.length,0)
    assert.ok(g.bossDown && !g.arena)
    assert.equal(g.data.stats.bosses,1)
    assert.equal(g.read().filter(e=>e.type==='victory').length,1)
    const restored=new World(structuredClone(g.data))
    assert.ok(restored.bossDown)
    traveler(restored,g.map.exit)
    move(restored,4,USE)
    assert.equal(restored.state,'result')
    assert.equal(restored.clear(),false)
    assert.equal(restored.data.gold,b.gold)
  }
})
test('every guardian cycles through its wind-ups, including the second phase',()=>{
  const all=new Set()
  for(const i of [2,5,8,11]){
    const g=fresh(i)
    traveler(g,18)
    g.h.invincible=80
    g.boss.hp=Math.floor(g.boss.max*.48)
    const ev=move(g,3800)
    assert.ok(ev.some(e=>e.type==='rage'))
    for(const e of ev)if(e.type==='warn')all.add(e.action)
    assert.ok(g.boss.cycle>=6)
    assert.ok(g.shots.every(s=>Number.isFinite(s.x+s.y+s.vx+s.vy)))
    assert.ok(validSave(g.data))
  }
  assert.equal(all.size,14)
})
test('every traversal stage has a no-upgrade route without falling or touching thorns',()=>{
  for(let i=0;i<COUNT;i++) {
    if(isArena(i))continue
    const g=fresh(i),bot=new Guide(false)
    g.foes=[]
    for(let j=0;j<6900 && g.state==='play';j++){
      const key=bot.drive(g)
      g.step(key)
      g.read()
    }
    assert.equal(g.state,'result',code(i))
    assert.equal(g.data.stats.falls,0,code(i))
    assert.equal(g.data.stats.damage,0,code(i))
    assert.equal(g.data.stats.purchases,0)
  }
})
test('a continuous run from a blank book earns all four lights and 24 shards with legitimate inputs',()=>{
  const p=journey()
  for(let i=0;i<COUNT;i++){
    assert.ok(depart(p,i))
    const g=new World(p),guide=new Guide()
    for(let j=0;j<9000 && g.state==='play';j++) {
      g.step(guide.drive(g))
      const key=want(p)
      if(key&&g.state==='play')assert.ok(g.buy(key))
      if(g.changed) {
        assert.ok(validSave(p),code(i)+' @ '+j)
        g.changed=false
      }
      if(j%59===0)assert.ok(Number.isFinite(g.h.x+g.h.y))
      g.read()
    }
    assert.equal(g.state,'result',code(i)+' x='+g.h.x)
    assert.equal(p.run.lamp,g.map.lamps.length-1)
    assert.ok(validSave(p))
  }
  assert.ok(p.complete)
  assert.equal(p.cleared.length,COUNT)
  assert.equal(earnedLamps(p),4)
  assert.equal(shardCount(p),24)
  assert.equal(p.stats.falls,0)
  assert.equal(p.stats.deaths,0)
  assert.ok(p.stats.kills>135 && p.stats.bosses===4 && p.stats.purchases>15)
})
