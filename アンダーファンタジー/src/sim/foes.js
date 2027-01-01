import {approach,clamp,mix,ease} from '../math.js'
import {DT,GRAVITY} from './keys.js'
import {mode} from './items.js'
import {bossThink} from './guardians.js'

export const FOLK = {
  jelly:{name:'しずくゼリー',hp:13, w:.48,h:.85,gold:5, speed:1.05},
  cap:{name:'とことこ茸',hp:21,w:.41,h:1.12,gold:6,speed:1.45},
  spout:{name:'たねポン',hp:22,w:.44,h:1.14,gold:7,speed:.42},
  roll:{name:'ころりん',hp:29,w:.51,h:1.02,gold:8,speed:1.45},
  guard:{name:'盾のコハク',hp:42,w:.56,h:1.58,gold:10,speed:1.13},
  bat:{name:'ベリーこうもり',hp:10,w:.4,h:.76,gold:5,speed:2.15},
  moth:{name:'みついろ蛾',hp:17,w:.45,h:.97,gold:7,speed:1.4},
  prism:{name:'音叉の精',hp:20,w:.42,h:1.13,gold:9,speed:1.75},
  ember:{name:'ほうき星',hp:26,w:.51,h:.94,gold:9,speed:2.1},
  king:{name:'ポロン',hp:452,w:1.11,h:2.25,gold:45},
  witch:{name:'マロネ',hp:814,w:.86,h:2.49,gold:60},
  golem:{name:'ガラン',hp:1160,w:1.12,h:2.8,gold:80},
  dragon:{name:'ノクス',hp:1840,w:1.12,h:2.69,gold:150}
}

export function creature(g,t,id) {
  const def=FOLK[t.kind], level=g.map.zone
  const factor=t.boss? (g.data.mode==='story'?.566:1) : 1+level*.43+(g.map.index%3)*.085
  const hp = Math.round(def.hp*mode(g.data).hp*factor)
  return {...t,id,homeX:t.x,homeY:t.y,dir:-1,vx:0,vy:0,hp,max:hp,
    h:def.h,w:def.w,gold:def.gold+(t.boss?0:level),
    dead:g.data.run.defeated.includes(id),hit:0,stun:0,state:t.boss?'sleep':'roam',
    wait:0,cool:.21+(id*11%4)*.085,age:0,step:id*.812,cycle:0,shield:0,
    windup:0,action:'',danger:false,swing:-1,enraged:false}
}
export function command(f,state,seconds,action='') {
  f.state=state
  f.age=0
  f.wait=seconds
  f.action=action
  f.danger=false
  f.windup=state==='warn'?seconds:0
}
export function warn(g,f,action,duration) {
  command(f,'warn',duration/g.rate,action)
  f.dir=Math.sign(g.h.x-f.x)||f.dir
  f.tx=g.h.x;f.ty=g.h.y+.72
  f.vx=0
  g.emit('warn',f,{id:f.id,boss:f.boss,action})
}
export function aim(g,f,kind,speed,spread=0,n=1) {
  const y=f.y+f.h*.59
  const a=Math.atan2(f.ty-y,f.tx-f.x)
  for(let i=0;i<n;i++) {
    const ang=a+(i-(n-1)*.5)*spread
    g.shoot(kind,f.x,y,Math.cos(ang)*speed,Math.sin(ang)*speed,{boss:!!f.boss})
  }
  g.emit('spit',f)
}

const flying = (g,f,dx,dy)=>{
  const type=f.kind,rate=g.rate
  const dive=type==='bat'||type==='ember'
  if(f.state==='roam') {
    f.dir=Math.sign(dx)||f.dir
    f.x=mix(f.x,f.homeX+Math.sin(f.step*.87)*.86,2.9*DT)
    f.y=mix(f.y,f.homeY+Math.sin(f.step*2.35)*.35,3.8*DT)
    if(!f.cool && Math.abs(dx)<(dive?5.25:6.4) && Math.abs(dy)<5.8)
      warn(g,f,dive?'swoop':'cast',dive?.51:.68)
  } else if (f.state==='warn') {
    f.y+=Math.cos(f.age*8)*.02
    if(f.wait<=0) {
      if(dive) {
        const d=Math.hypot(dx,dy)
        const t=clamp(d/8.5,.27,.63)/rate
        f.fromX=f.x;f.fromY=f.y
        f.tx=clamp(f.tx+f.dir*.78,.8,g.map.width-.7)
        f.ty=Math.max(.16,f.ty-f.h*.56)
        command(f,'swoop',t)
      } else {
        const prism=type==='prism'
        aim(g,f,prism?'shard':'pollen',(prism?5.8:4.65)*rate,.3,prism?3:1)
        command(f,'rest',.68)
      }
    }
  } else if(f.state==='swoop') {
    const t=ease(f.age/(f.wait+f.age))
    f.x=mix(f.fromX,f.tx,t)
    f.y=mix(f.fromY,f.ty,t)-Math.sin(t*Math.PI)*.14
    f.danger=true
    if(!f.wait) {
      if(type==='ember') {
        for (const s of [-1,1]) g.shoot('nova',f.x,f.y+.4,s*5.8,0)
        g.emit('spit',f)
      }
      command(f,'rest',.48)
    }
  } else if (!f.wait) {
    command(f,'roam',0)
    f.cool=(dive?1.28:1.58)/rate
  }
}

function walking(g,f,dx,dy) {
  const k=f.kind, def=FOLK[k], rate=g.rate
  const d=Math.abs(dx)
  if(f.state==='roam') {
    if(f.x<=f.a+.01) f.dir=1
    else if(f.x>=f.b-.01) f.dir=-1
    else if(d<3.1 && Math.abs(dy)<1.5 && !f.cool) f.dir=Math.sign(dx)||f.dir
    f.vx=f.dir*def.speed*rate
    if(!f.cool && f.y<=f.homeY+.02) {
      if(k==='spout' && d<6.25 && Math.abs(dy)<3.8) warn(g,f,'seed',.56)
      if(k==='guard' && d<2.9 && Math.abs(dy)<2.25) warn(g,f,'hammer',.63)
      if(k==='jelly' && d<3.3 && Math.abs(dy)<2.4) warn(g,f,'hop',.53)
      if((k==='roll'||k==='cap') && d<(k==='roll'?4.8:3.2) && Math.abs(dy)<1.85)
        warn(g,f,'charge',k==='roll'?.52:.45)
    }
  } else if(f.state==='warn' && !f.wait) {
    switch(f.action) {
      case 'seed':
        aim(g,f,'seed',5.5*rate)
        command(f,'rest',.55)
        break
      case 'hop':
        f.vy=6.65
        f.vx=f.dir*3.75*rate
        command(f,'hop',.59)
        break
      case 'charge':
        f.vx=f.dir*(k==='roll'?8:5.8)*rate
        command(f,'charge',(k==='roll'?.63:.55)/rate)
        break
      case 'hammer':
        f.vx=1.9*f.dir
        command(f,'hammer',.23)
        g.emit('hammer',f)
        break
    }
  } else if(f.state==='charge' || f.state==='hop'|| f.state==='hammer') {
    f.danger=true
    if(f.state==='hammer' && dx*f.dir>-.4 && d<2.07 && Math.abs(dy)<1.4)
      g.hurt(2,f.dir,'hammer')
    if(!f.wait || (f.state==='charge' && (f.x<=f.a && f.dir<0 || f.x>=f.b && f.dir>0))) {
      f.vx=0
      command(f,'rest',.57)
    }
  } else if(f.state==='rest' && !f.wait) {
    command(f,'roam',0)
    f.cool=(k==='spout'?1.6:.82)/rate
  }
  f.x=clamp(f.x+DT*f.vx,f.a,f.b)
  f.vy-=GRAVITY*DT
  f.y+=f.vy*DT
  if(f.y<=f.homeY) {f.y=f.homeY;f.vy=0}
}

export function think(g,f) {
  const p=g.h
  if(f.dead || (f.boss && !g.arena)) return
  const dx=p.x-f.x, dy=p.y+.71-f.y-f.h*.5
  if(!f.boss && Math.abs(dx)>12 && f.state==='roam' && !f.hit) return
  f.step+=DT
  f.hit=Math.max(0,f.hit-DT)
  f.stun=Math.max(0,f.stun-DT)
  f.shield=Math.max(0,f.shield-DT)
  f.cool=Math.max(0,f.cool-DT)
  if(f.stun) {
    f.x=clamp(f.x+f.vx*DT,f.a,f.b)
    f.vx=approach(f.vx,0,16*DT)
    return
  }
  f.age+=DT
  f.wait=Math.max(0,f.wait-DT)
  if (f.boss) bossThink(g,f)
  else if (f.tile<0) flying(g,f,dx,dy)
  else walking(g,f,dx,dy)
  if(!f.danger && (f.boss || f.state==='warn' || f.state==='rest' || f.hit>0)) return
  const side=p.x-f.x
  if(Math.abs(side)<f.w+.185 && p.y+.12<f.y+f.h && p.y+1.23>f.y) {
    g.hurt(f.boss?3:f.danger?2:1,Math.sign(side)||f.dir,f.kind)
  }
}
