import {clamp,mix,ease} from '../math.js'
import {DT} from './keys.js'
import {aim,command,warn} from './foes.js'

// Each guardian has a readable wind-up and an opening after every attack.
// Keep the target shown by the warning fixed, so a player can sidestep.
const patterns={
  king:['pounce','bubble','pounce','bound'],
  witch:['pollen','rain','glide','sprout'],
  golem:['smash','rush','prism','quake'],
  dragon:['glide','flare','nova','pounce','comet']
}
const encore={
  king:['bubble','pounce','bound','nova','pounce'],
  witch:['glide','sprout','rain','pollen','nova'],
  golem:['rush','quake','prism','smash','flare'],
  dragon:['nova','comet','glide','flare','pounce','prism']
}
const times={pounce:.86,bubble:.72,bound:.61,pollen:.76,rain:1.1,glide:.86,sprout:.92,
  smash:.88,rush:.91,prism:.83,quake:.78,flare:.86,nova:.88,comet:1.02}
function plan(g,f) {
  const list=(g.rematch?encore:patterns)[f.kind]
  const action=list[f.cycle++%list.length]
  const delay=times[action]*(f.enraged?.82:1)
  warn(g,f,action,delay)
  const delta=g.h.x-f.x
  if(action==='rush' || action==='glide') {
    f.tx=f.x>25?f.a:f.b
    f.dir=Math.sign(f.tx-f.x)
  } else if(action==='smash'||action==='pounce'||action==='bound') {
    f.tx=clamp(g.h.x,f.a,f.b)
    if(Math.abs(delta)<1 && action==='bound') f.tx=f.x>25?f.a:f.b
  }
  if (action==='rain'||action==='comet'||action==='sprout'||action==='quake') {
    const offsets=action==='quake'?[-3.2,0,3.2]:f.enraged?[-6,-3,0,3,6]:[-4,0,4]
    f.targets=offsets.map(d=>g.h.x+d).filter(x=>x>=f.a-1&&x<=f.b+1)
  } else f.targets=[]
}
function rest(f,t=.94) {
  command(f,'rest',f.enraged?t*.82:t)
  f.y=0
  f.vx=f.vy=0
  f.targets=[]
  f.shield=0
}
function waves(g,f,v) {
  for(const d of [-1,1]) {
    g.shoot('wave',f.x,.28,d*v*g.rate,0,{boss:true,r:.26,damage:2,life:3.3})
  }
}
function attack(g,f) {
  const r=g.rate, fast=f.enraged
  const k=f.action
  f.fromX=f.x
  f.fromY=f.y
  switch(k) {
    case 'pounce':
    case 'bound':
    case 'smash':
      f.fromY=f.y
      command(f,'leap',(k==='bound'?.61:.91)/r,k)
      g.emit('lift',f)
      break
    case 'bubble':
    case 'pollen':
    case 'flare':
    case 'prism':
      aim(g,f,k==='prism'?'shard':k,(k==='flare'?7.45:5.45)*r,k==='prism'?.27:.36,fast?5:3)
      if (k==='flare'||k==='prism') waves(g,f,4.5)
      rest(f,1.14)
      break
    case 'rain':
    case 'comet':
    case 'sprout':
    case 'quake':
      for (const x of f.targets) {
        if(k==='sprout'||k==='quake') {
          g.shoot('thorn',x,.09,0,5.1*r,{r:.36,boss:true,life:.4/r})
        } else {
          g.shoot(k,x,6,0,-8.8*r,{boss:true,r:.32,life:1.25/r})
        }
      }
      if(k==='quake'||k==='comet') waves(g,f,5.6)
      g.emit('cast',f)
      rest(f,1.3)
      break
    case 'glide':
    case 'rush':
      command(f,'rush',Math.max(.66,Math.abs(f.tx-f.x)/(12*r)),k)
      g.emit('lift',f)
      break
    case 'nova':
      for(let i=0;i<14;i++) {
        const a=i*Math.PI/7+.16
        g.shoot('nova',f.x,f.y+1.3,Math.cos(a)*5.45*r,Math.sin(a)*5.45*r,{boss:true})
      }
      g.emit('cast',f)
      rest(f,1.1)
      break
  }
}

export function bossThink(g,f) {
  if (f.state==='sleep') {
    command(f,'wake',.86)
    f.dir=-1
    return
  }
  const t=ease(f.age/(f.age+f.wait))
  const air=f.kind==='witch'||f.kind==='dragon'
  if(f.state==='leap') {
    f.x=mix(f.fromX,f.tx,t)
    f.y=f.fromY*(1-t)+(f.action==='bound'?2.2:4.12)*Math.sin(Math.PI*t)
    f.danger=true
    if(!f.wait) {
      g.emit('crash',f)
      if(f.action==='smash') {
        waves(g,f,6.5)
        for (const s of [-1,1]) g.shoot('shard',f.x,.5,4.5*s,4.5,{boss:true})
      } else if(f.enraged || f.action==='pounce') waves(g,f,4.25)
      rest(f,1.32)
    }
  } else if(f.state==='rush') {
    f.x=mix(f.fromX,f.tx,t)
    f.y=air?.1+.85*Math.sin(t*Math.PI):0
    f.danger=true
    if(!f.wait) {
      if(f.enraged) waves(g,f,5.1)
      g.emit('crash',f)
      rest(f,1.18)
    }
  } else if(f.state==='warn') {
    if (air) f.y=mix(f.y,.88,DT*3)
    if (f.kind==='golem' && f.action==='rush') f.shield=.03
    if(!f.wait) attack(g,f)
  } else if(f.state==='rage') {
    if(!f.wait) plan(g,f)
  } else {
    f.dir=Math.sign(g.h.x-f.x)||f.dir
    if(air) f.y=.27+.2*Math.sin(f.step*2.7)
    if(!f.enraged && f.hp<=f.max*.52 && f.wait<.85) {
      f.enraged=true
      command(f,'rage',.96)
      f.shield=.96
      g.emit('rage',f,{id:f.id})
    } else if(!f.wait)plan(g,f)
  }
}
