import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from '../src/three.js'
import {Battle,DT,HZ,NEUTRAL,normalizeInput} from '../src/sim/battle.js'
import {plane,guide,advance,bearing,updatePlayer,SPEED,LIMIT} from '../src/sim/flight.js'
import {formation,MISSIONS,makeGates} from '../src/sim/missions.js'
import {Profile,DEFAULTS} from '../src/profile.js'
import {Playback,Recorder} from '../src/sim/replay.js'
import {Ghost} from '../src/sim/course.js'
import {RUSH_TIME} from '../src/sim/rush.js'
import {demoInput} from '../src/sim/pilots.js'
import {leadTime,hit,visible,launch,lock,canDeflect,moveShots} from '../src/sim/weapons.js'
import {terrain} from '../tools/sim/sorties.mjs'
import {jetDetail,LOD_TRIANGLES} from '../src/render/aircraft.js'

const vec=(...a)=>new Vector3(...a)
const flat={at:()=>0}
const centre=vec(0,2000,0)
const idle=()=>NEUTRAL
function fly(sim,seconds,fn=idle,recorder=null) {
  const steps=Math.round(seconds*HZ)
  for(let i=0;i<steps&&!sim.result;i++) {
    const input=normalizeInput(fn(sim))
    recorder?.push(input)
    sim.step(input)
  }
  return sim
}
const attack=s=>({follow:true,gun:s.gunReady,missile:s.locked&&s.target?.tracked===0,
  flare:!!s.incoming&&s.incoming.distance<1010&&!s.player.flareWait})
const store=()=>{const data=new Map();return {data,setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)??null}}

test('All four initial positions and all 18 bandits clear the ground',()=>{
  assert.deepEqual(MISSIONS.map(m=>m.count),[3,4,5,6])
  for(const m of MISSIONS) {
    assert.equal(formation(m,terrain).length,m.count)
    const [x,y,z]=m.start
    assert.ok(y-terrain.at(x,z)>200)
    for(const e of formation(m,terrain))assert.ok(e.y-terrain.at(e.x,e.z)>500)
  }
  for(const g of makeGates(terrain))assert.ok(g.pos.y-terrain.at(g.pos.x,g.pos.z)>g.r)
})

test('Quaternion axes stay orthonormal, power and rates stay bounded',()=>{
  const s=new Battle(flat,{mode:'flight',assist:2})
  const p=s.player
  fly(s,4,()=>({throttle:1,roll:.61,pitch:.11,yaw:-.22}))
  assert.ok(p.alive)
  assert.ok(Math.abs(p.q.lengthSq()-1)<1e-7)
  assert.ok(Math.abs(p.up.dot(p.forward))<1e-7)
  assert.ok(p.speed<=SPEED.max)
  assert.ok(bearing(p)>=0&&bearing(p)<360)
  const dir=vec(0,0,-1)
  guide(dir,vec(0,0,1),.1)
  assert.ok(Math.abs(Math.acos(-dir.z)-.1)<1e-6,'antipodal turn')
})

test('Manual controls allow inverted flight, leveling restores the horizon',()=>{
  const s=new Battle(flat,{mode:'flight',assist:2})
  fly(s,1.29,()=>({roll:1}))
  assert.ok(s.player.up.y<-.8)
  fly(s,3.5,()=>({level:true}))
  assert.ok(Math.abs(s.player.bank)<.15)
  assert.ok(Math.abs(s.player.pitch)<.06)
})

test('Ground protection, manual impact and the automatic boundary return',()=>{
  for(const assist of [0,1,2]) {
    const s=new Battle(flat,{mode:'flight',assist})
    // Start low enough for impact before standard auto-level engages.
    s.player.pos.y=s.player.agl=s.player.clear=534
    fly(s,1.12,()=>({pitch:-1}))
    fly(s,14)
    if(assist===0)assert.ok(s.player.alive&&s.player.agl>5)
    else assert.equal(s.result?.reason,'ground')
  }
  const p=plane(0,0,1200,-LIMIT-300,0,210)
  updatePlayer(p,NEUTRAL,DT,flat,0,centre)
  assert.ok(p.turning)
  for(let j=0;j<13*HZ;j++)updatePlayer(p,NEUTRAL,DT,flat,0,centre)
  assert.ok(!p.turning)
  assert.ok(p.pos.z> -LIMIT)
})

test('Standard auto-level recovers from a hands-off dive at safe altitude',()=>{
  const s=new Battle(flat,{mode:'flight',assist:1})
  fly(s,1.12,()=>({pitch:-1}))
  fly(s,14)
  assert.ok(s.player.alive)
  assert.ok(Math.abs(s.player.pitch)<.02)
  assert.ok(s.player.pos.y>200)
})

test('Stall and recovery respond to throttle',()=>{
  const s=new Battle(flat,{mode:'flight'})
  fly(s,1.61,()=>({throttle:-1}))
  assert.ok(s.player.stall&&s.player.speed>=SPEED.min)
  fly(s,2.1,()=>({throttle:1,level:true}))
  assert.equal(s.player.stall,false)
})

test('Moving target lead, swept hit and mountain masking',()=>{
  const t={pos:vec(100,700,-340),velocity:vec(45,0,113)}
  const origin=vec(0,720,0)
  const dt=leadTime(origin,t,810)
  assert.ok(Math.abs(t.pos.clone().addScaledVector(t.velocity,dt).distanceTo(origin)-810*dt)<.0001)
  const p={last:vec(0,0,100),pos:vec(0,0,-100)}
  assert.equal(hit(vec(-100,0,0),vec(100,0,0),p,1),true)
  assert.equal(hit(vec(-100,2,0),vec(100,2,0),p,1),false)
  assert.ok(!visible({at:(x,z)=>Math.abs(z+150)<49?910:0},origin,t.pos))
  assert.ok(visible(flat,origin,t.pos))
})

test('Gun overheats, cools, and will not fire while hot',()=>{
  const s=new Battle(flat,{mode:'flight'})
  const gun=()=>({gun:true})
  fly(s,3.05,gun)
  assert.ok(s.player.jam)
  const fired=s.stats.rounds
  fly(s,.75,gun)
  assert.equal(s.stats.rounds,fired)
  fly(s,3.54)
  assert.ok(!s.player.jam&&s.player.heat===0)
  fly(s,.17,gun)
  assert.ok(s.stats.rounds>fired)
})

test('A held missile trigger fires once even if another target is acquired',()=>{
  const s=new Battle(flat,{stage:0})
  fly(s,.6,()=>({follow:true,missile:true}))
  assert.equal(s.stats.fired,0)
  fly(s,12,()=>({follow:true,missile:true}))
  assert.equal(s.stats.fired,1)
  assert.equal(s.player.ammo,7)
  assert.ok(s.stats.missileHits>0)
  fly(s,.4)
  fly(s,12,()=>({follow:true,missile:true}))
  assert.equal(s.stats.fired,2)
  assert.equal(s.player.ammo,6)
})

test('Manual selection cycles exactly once per button press',()=>{
  const s=new Battle(flat,{stage:0})
  assert.equal(s.target.id,1)
  fly(s,.6,()=>({cycle:true}))
  assert.equal(s.target.id,2)
  fly(s,.1)
  fly(s,.2,()=>({cycle:true}))
  assert.equal(s.target.id,3)
})

test('Enemy decoys work only at range and before half damage',()=>{
  const run=(range,hp)=>{
    const s=new Battle(flat,{mode:'battle',count:1})
    const e=s.target,p=s.player
    e.hp=hp
    e.pos.copy(p.pos).addScaledVector(p.forward,range)
    e.last.copy(e.pos)
    e.velocity.setScalar(0)
    launch(s,p,e)
    for(let j=0;j<5*HZ&&!s.result&&s.missiles.length;j++)moveShots(s,DT)
    return s
  }
  const defended=run(1800,100)
  assert.equal(defended.stats.decoys,1)
  assert.equal(defended.target.tracked,0)
  assert.equal(canDeflect(defended.target),false)
  assert.equal(defended.stats.kills,0)
  assert.equal(run(1000,100).stats.kills,1)
  assert.equal(run(2120,50).stats.kills,1)
})

test('Flares divert an incoming missile and cannot be spammed',()=>{
  const s=new Battle(flat,{mode:'battle',count:1})
  const e=s.target
  e.pos.copy(s.player.pos).addScaledVector(s.player.forward,940)
  launch(s,e,s.player)
  fly(s,.11,()=>({flare:true}))
  assert.equal(s.stats.evades,1)
  fly(s,.1)
  fly(s,.2,()=>({flare:true}))
  assert.equal(s.stats.flares,1)
  fly(s,1)
  assert.equal(s.player.hp,100)
})

test('Aircraft LOD monotonically reduces geometry by projected size',()=>{
  assert.deepEqual([290,65,18,3].map(px=>LOD_TRIANGLES[jetDetail(px)]),[7430,3036,420,26])
})

test('Training completes all seven steps with real weapons and no timeouts',()=>{
  const s=new Battle(terrain,{mode:'school',assist:2})
  fly(s,65,s=>{
    const k=s.lesson
    if(s.lessonNext)return NEUTRAL
    return {roll:Number(k===0),pitch:Number(k===1),throttle:Number(k===2),level:k===3,
      follow:k>3,gun:k===4,missile:k===5&&s.locked,flare:k===6}
  })
  assert.equal(s.result?.won,true)
  assert.equal(s.lesson,7)
  assert.equal(s.stats.gunKills,1)
  assert.equal(s.stats.missileHits,1)
  assert.equal(s.stats.flares,1)
})

test('Campaign carries health and score, refills weapons and clears the checkpoint',()=>{
  const storage=store(),profile=new Profile(storage)
  let config={mode:'campaign',stage:0,seed:72831,difficulty:0}
  let total=0
  for(let stage=0;stage<4;stage++) {
    const s=new Battle(terrain,config)
    assert.equal(s.player.ammo,8)
    assert.equal(s.score,total)
    assert.equal(s.mission.count,stage+3)
    if(stage===0)s.damage(s.player,60,'gun')
    fly(s,150,attack)
    assert.equal(s.result?.won,true)
    const awards=profile.record(s,null)
    assert.ok(s.score>total)
    total=s.score
    const fresh=new Profile(storage)
    assert.equal(fresh.stats.best,total)
    if(stage<3) {
      config=awards.checkpoint
      assert.equal(config.stage,stage+1)
      assert.equal(config.hp,Math.min(100,s.player.hp+25))
      assert.deepEqual(config,fresh.checkpoint)
    } else assert.equal(fresh.checkpoint,null)
  }
  assert.equal(profile.stats.totalKills,18)
  assert.equal(profile.stats.clears,1)
})

test('Replay exactly matches a seeded sortie after seeking in both directions',()=>{
  const s=new Battle(terrain,{difficulty:1,stage:2,seed:399})
  const rec=new Recorder(s.config)
  fly(s,150,demoInput,rec)
  assert.ok(s.result)
  const tape=JSON.parse(JSON.stringify(rec.tape()))
  const play=new Playback(terrain,tape)
  play.seek(12)
  const pos=play.sim.player.pos.toArray()
  play.seek(1.5);play.seek(12)
  assert.deepEqual(play.sim.player.pos.toArray(),pos)
  play.seek(999)
  assert.ok(play.done)
  assert.deepEqual(play.sim.result,s.result)
  assert.deepEqual(play.sim.player.pos.toArray(),s.player.pos.toArray())
  assert.throws(()=>new Playback(terrain,{...tape,ticks:1}))
  assert.throws(()=>new Playback(terrain,{...tape,stream:'AA=='}))
  assert.throws(()=>new Playback(terrain,{...tape,stream:'AAAAAAAABAAAAAAA',ticks:4}))
})

test('Course guidance flies all 22 hoops, stores split times and rebuilds a ghost',()=>{
  const storage=store(),profile=new Profile(storage)
  const s=fly(new Battle(terrain,{mode:'trial',assist:0}),168,()=>({follow:true}))
  assert.equal(s.result?.won,true)
  assert.equal(s.missed,0)
  assert.equal(s.gateIndex,22)
  const awards=profile.record(s,null)
  assert.ok(awards.best)
  const ghost=new Ghost(profile.read('ghost.0'))
  assert.ok(ghost.splits.every((t,i)=>i===0||t>ghost.splits[i-1]))
  assert.equal(ghost.splits.at(-1),profile.stats.gates[0])
  ghost.update(7)
  const s2=fly(new Battle(terrain,{mode:'trial',assist:0}),7,()=>({follow:true}))
  assert.ok(s2.player.pos.distanceTo(ghost.pos)<1)
  assert.ok(ghost.q.angleTo(s2.player.q)<.001)
  ghost.update(176)
  assert.equal(ghost.visible,false)
  assert.throws(()=>new Ghost({frames:'-',v:1,splits:[]}))
})

test('Straight flight cannot skip the course from a distance',()=>{
  const s=fly(new Battle(terrain,{mode:'trial'}),180)
  assert.ok(s.gateIndex<12)
  assert.ok(s.missed>0)
  assert.equal(s.penalty,s.missed*5)
})

test('Rush ends at exactly 180 s and never spawns over six opponents',()=>{
  const s=new Battle(terrain,{mode:'rush',difficulty:0,seed:91})
  const rec=new Recorder(s.config)
  let max=0
  fly(s,RUSH_TIME+2,g=>{max=Math.max(max,g.enemies.length);return attack(g)},rec)
  assert.equal(s.result?.time,RUSH_TIME)
  assert.ok(s.result?.won&&s.clearedWaves>1&&s.wave>2)
  assert.ok(max<=6)
  const p=new Playback(terrain,rec.tape())
  p.seek(999)
  assert.deepEqual(p.sim.result,s.result)
})

test('Bad values and unavailable storage cannot break the game',()=>{
  const storage=store()
  storage.setItem('hayate.1.settings',JSON.stringify({paint:-1,volume:999,difficulty:3.2,assist:NaN}))
  storage.setItem('hayate.1.stats','bad')
  storage.setItem('hayate.1.checkpoint',JSON.stringify({stage:12,hp:9999}))
  const p=new Profile(storage)
  assert.deepEqual(p.settings,DEFAULTS)
  assert.equal(p.checkpoint,null)
  assert.equal(p.stats.best,0)
  const broken=new Profile({getItem(){throw Error('denied')},setItem(){throw Error('denied')}})
  broken.update({music:9})
  assert.ok(broken.error)
  assert.equal(broken.settings.music,9)
})
