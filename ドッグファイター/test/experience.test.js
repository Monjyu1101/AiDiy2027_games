import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Quality} from '../src/render/quality.js'
import {Battle,NEUTRAL,DT,HZ} from '../src/sim/battle.js'
import {Profile} from '../src/profile.js'
import {effects} from '../src/audio/effects.js'
import {fire,moveShots} from '../src/sim/weapons.js'
import {Vector3} from '../src/three.js'
const flat={at:()=>0}
const screen=(fn)=>{
  const names=['innerWidth','innerHeight','devicePixelRatio']
  const old=names.map(k=>Object.getOwnPropertyDescriptor(globalThis,k))
  Object.assign(globalThis,{innerWidth:1920,innerHeight:1080,devicePixelRatio:1.25})
  try {
    const view={quality:0,resize(w,h,r){this.width=w;this.height=h;this.target=r}}
    const q=new Quality(view)
    q.set(0)
    fn(q,view)
  } finally {
    names.forEach((key,i)=>{if(old[i])Object.defineProperty(globalThis,key,old[i]);else delete globalThis[key]})
  }
}
function sample(q,fps,seconds,adapt=true){
  for(let i=0;i<fps*seconds;i++) q.sample(1/fps,q.cadence,adapt)
}

test('Automatic rate waits for sustained load and holds HD before reducing resolution',()=>screen((q,view)=>{
  assert.equal(view.target,720)
  sample(q,38,3)
  assert.equal(q.cadence,60)
  sample(q,60,2)
  assert.equal(q.cadence,60)
  sample(q,40,5)
  assert.equal(q.cadence,30)
  assert.equal(view.target,720)
  sample(q,30,13)
  assert.equal(view.target,810)
  sample(q,18,8)
  assert.ok(view.target<720)
  q.probe()
  assert.equal(q.cadence,60)
}))

test('Explicit 60 Hz preference keeps cadence and can reduce 3D resolution independently',()=>screen((q,view)=>{
  sample(q,35,17,false)
  assert.equal(q.cadence,60)
  assert.equal(view.target,432)
  assert.equal(view.width,1920)
  assert.equal(view.height,1080)
  q.set(3)
  sample(q,27,14,false)
  assert.equal(view.target,1260)
  q.set(3,true)
  assert.equal(view.target,900)
}))

test('Automatic fast hardware can increase detail and ignores suspended frames',()=>screen((q,view)=>{
  for(let i=0;i<300;i++)q.sample(1,60,true)
  assert.equal(q.cadence,60)
  sample(q,60,42)
  assert.equal(view.target,1080)
  assert.equal(view.quality,2)
  assert.equal(q.cadence,60)
}))

test('Mach crossing creates a bounded one-shot event at the visual effect time',()=>{
  const booms=[]
  const sim=new Battle(flat,{mode:'flight',assist:0},e=>{if(e.type==='sonic')booms.push(e.time)})
  const throttle={...NEUTRAL,throttle:1}
  for(let i=0;i<HZ*4;i++)sim.step(throttle)
  assert.equal(booms.length,1)
  assert.equal(booms[0],sim.sonicAt)
  assert.ok(sim.player.speed>340)
  sim.player.speed=339.9
  sim.step(throttle)
  assert.equal(booms.length,1)
})

test('One near miss cue per passing bullet, no damage for an audible miss',()=>{
  const events=[]
  const sim=new Battle(flat,{mode:'flight'},e=>events.push(e.type))
  const p=sim.player
  const b={friendly:false,age:0,life:1,power:6,pos:p.pos.clone().add(new Vector3(48,5,-24)),
    last:new Vector3(),v:new Vector3(0,0,974)}
  sim.bullets.push(b)
  for(let i=0;i<20;i++)moveShots(sim,DT)
  assert.equal(p.hp,100)
  assert.deepEqual(events,['whiz'])
})

test('Enemy gunfire beyond 730 m is reported and a direct hit retains its contact and velocity',()=>{
  const events=[]
  const sim=new Battle(flat,{mode:'campaign'},e=>events.push(e))
  const p=sim.player,enemy=sim.enemies[0]
  enemy.range=1520
  enemy.pos.copy(p.pos).addScaledVector(p.right,-enemy.range)
  fire(sim,enemy,p.right,814,6,0)
  assert.equal(events[0].type,'hostileGun')
  assert.equal(events[0].plane,enemy)
  const b=sim.bullets[0]
  b.pos.copy(p.pos).addScaledVector(p.right,-16)
  moveShots(sim,DT)
  assert.equal(sim.bullets.length,0)
  assert.equal(events[1].type,'damage')
  assert.equal(events[1].pos,b.pos)
  assert.equal(events[1].dir,b.v)
  assert.equal(events.length,2)
})

test('Only nearby blocked rounds report a splash or a solid impact, never a hit or near miss',()=>{
  for(const altitude of [0,40]) {
    const events=[]
    const sim=new Battle({at:()=>altitude},{mode:'flight'},e=>events.push(e))
    const p=sim.player
    p.pos.set(0,170,3000)
    for(const x of [90,850])sim.bullets.push({pos:new Vector3(x,altitude+3,3000),
      last:new Vector3(),v:new Vector3(0,-885,0),age:0,life:2,friendly:x===90})
    moveShots(sim,DT)
    assert.deepEqual(events.map(e=>e.type),['surface'])
    assert.equal(events[0].water,altitude===0)
    assert.equal(sim.bullets.length,0)
    assert.equal(sim.stats.hits,0)
    assert.equal(p.hp,100)
  }
})

test('All sound bank entries are self-contained stereo samples with headroom and tapered ends',()=>{
  const b=readFileSync(new URL('../assets/audio/foley.bin',import.meta.url))
  const base=4+b.readUInt32LE()
  const info=JSON.parse(b.toString('utf8',4,base))
  assert.equal(info.rate,32000)
  let end=0
  assert.deepEqual(Object.keys(info.index),effects)
  for(const key of effects) {
    const [offset,n]=info.index[key]
    assert.equal(offset,end,key)
    end=offset+n
    let peak=0
    for(let j=base+offset*4;j<base+end*4;j+=2)peak=Math.max(peak,Math.abs(b.readInt16LE(j)))
    assert.ok(peak>12000&&peak<32000,key)
    assert.equal(b.readInt32LE(base+offset*4),0)
    assert.equal(b.readInt32LE(base+end*4-4),0)
  }
  assert.equal(base+end*4,b.length)
})

test('Sound controls and rate survive a restart and reject invalid values',()=>{
  const storage=new Map()
  const local={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
  const changes={engine:10,range:2,alarm:7,weapon:5,volume:8,music:0,rate:2}
  const profile=new Profile(local)
  profile.update(changes)
  profile.update({engine:15,range:-1,volume:'x',rate:3})
  const restored=new Profile(local)
  for(const [k,v] of Object.entries(changes))assert.equal(restored.settings[k],v)
})
