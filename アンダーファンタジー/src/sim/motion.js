import {clamp, approach} from '../math.js'
import {position} from './stages.js'
import {GRAVITY, SPEED, LEAP, DT, LEFT, RIGHT, UP, DOWN, JUMP, DASH} from './keys.js'
import {dashWait} from './items.js'

export function body(x,y,ground) {
  return {x,y,ground,vx:0,vy:0,dir:1,air:0,ignore:-1,ignoreTime:0,grace:.1,
    airJumps:0,airDash:false,wind:false,airColumn:null,spring:0,land:0,
    jumpBuffer:0,lashBuffer:0,castBuffer:0,dash:0,dashWait:0,dashDir:1,
    swing:0,attack:0,slash:0,style:'cut',combo:0,comboWait:0,chainWait:0,chain:0,plunge:false,
    magic:0,magicWait:0,picoWait:0,stun:0,invincible:0,hit:0,step:0}
}
export const future = t=>({...t,prevA:t.a,prevY:t.y})
export function surfaces(g) {
  for (const t of g.lifts) {
    t.prevA=t.a
    t.prevY=t.y
    position(g.map.platforms[t.id],g.time,t)
  }
}

export function beneath(g,x,y=90,margin=0,exclude=-1) {
  let best = null
  for (const t of g.tiles) {
    if (t.id===exclude || x+margin<t.a || x-margin>t.b || t.y>y+.005) continue
    if(!best || t.y>best.y) best=t
  }
  return best
}

export function obstacle(g,x,y,thickness=.3) {
  return g.map.thorns.some(t=>x>t.a-thickness && x<t.b+thickness && y>=t.y-.4 && y<t.y+.34)
}

function landed(g,t,speed) {
  const p=g.h
  p.ground=t.id
  p.airJumps=0
  p.airDash=false
  p.grace=.115
  if (speed>4.3 || p.plunge) {
    g.emit('land',p,{power:speed})
    p.land=.16
  }
  if (p.plunge) g.slam()
  p.vy=0
  p.air=0
  p.y=t.y
}

function leap(g,air) {
  const p=g.h
  p.vy=LEAP*(air?.96:1)
  p.ground=-1
  p.land=p.grace=p.jumpBuffer=p.spring=0
  if(air) p.airJumps++
  g.emit(air?'wing':'jump',p)
}

function drop(g,t) {
  const p=g.h
  p.ground=-1
  p.vy=-3
  p.ignore=t.id
  p.ignoreTime=.25
  p.grace=p.jumpBuffer=0
  p.y-=.025
  g.emit('drop',p)
}

// Input is sampled at 120 Hz. A landing can consume a buffered jump;
// a late press just after stepping off the lip still counts as a ground jump.
export function move(g,keys,rise) {
  const p=g.h
  const move=Number(!!(keys&RIGHT))-Number(!!(keys&LEFT))
  const down=!!(keys&DOWN)
  if (rise&JUMP) p.jumpBuffer=.145
  if (p.ground>=0) {
    const t=g.tiles[p.ground]
    if(t.kind==='lift') {
      p.x+=t.a-t.prevA
      p.y=t.y
    }
    p.grace=.115
  }
  if (!p.ignoreTime) p.ignore=-1
  if (!p.stun && !p.plunge) {
    if (move && !p.dash && (!p.swing || p.swing<.1)) p.dir=move
    if ((rise&DASH) && !p.dashWait && !p.airDash) {
      p.dashDir=p.dir=move||p.dir
      p.dash=.175
      p.dashHits=[]
      p.dashWait=dashWait(g.data)
      p.invincible=Math.max(p.invincible,.25)
      if(p.ground<0) p.airDash=true
      p.swing=p.attack=p.magic=0
      g.emit('dash',p,{side:p.dir})
    }
    if (!p.dash && p.jumpBuffer) {
      if (down && p.ground>=0 && g.tiles[p.ground].kind!=='bank') drop(g,g.tiles[p.ground])
      else if (p.grace || p.ground>=0) leap(g,false)
      else if (p.airJumps<g.data.levels.wing && p.vy<LEAP*.96) leap(g,true)
    }
  }
  if (!p.stun) {
    const swingSlow=p.ground>=0 && p.swing>.07 ? .74 : 1
    const speed=move*SPEED*swingSlow
    p.vx=p.dash?p.dashDir*14.3:approach(p.vx,p.plunge?0:speed,(p.ground>=0 ? (move?59:79) : 44)*DT)
    if(p.dash) p.vy=0
  }
  const limit=g.arena?g.map.bossRoom:null
  const x0=p.x
  p.x=clamp(p.x+p.vx*DT, limit ? limit.left+.4 : .5, limit?limit.right-.4:g.map.width)
  // Solid rock banks have walls. The thin floating shelves are one-way.
  for (const t of g.banks) {
    if(p.y>=t.y-.015 || p.x+.205<t.a || p.x-.205>t.b) continue
    if(x0+.205<=t.a+.0001 && p.vx>0) {p.x=t.a-.205;p.vx=0}
    if(x0-.205>=t.b-.0001 && p.vx<0) {p.x=t.b+.205;p.vx=0}
  }
  if (p.ground>=0) {
    const t=g.tiles[p.ground]
    if(p.x<t.a-.22 || p.x>t.b+.22) p.ground=-1
    else {
      p.step+=Math.abs(p.vx)*DT*5.2
      if(t.kind!=='lift' && p.x>t.a+.61 && p.x<t.b-.61 && !obstacle(g,p.x,p.y,.82) &&
        !g.map.pads.some(o=>Math.abs(p.y-o.y)<.1 && Math.abs(o.x-p.x)<1.2) &&
        !g.map.winds.some(o=>Math.abs(o.x-p.x)<o.w+.3 && p.y<o.y+o.h-.5)) {
        g.safe={x:p.x,y:p.y,id:t.id}
      }
    }
  }
  const column=g.map.winds.find(v=>Math.abs(v.x-p.x)<v.w && p.y>=v.y-.2)
  const wind=!p.dash && !p.plunge && !down && column && p.y<column.y+column.h && column
  // At the surface gravity briefly wins between two upward pushes.
  // Keep one chime per entry while the traveler hovers at that height.
  if(!column||down||p.y>column.y+column.h+.61)p.airColumn=null
  if (wind) {
    if(p.airColumn!==wind.x && p.vy<4) g.emit('wind',p)
    p.airColumn=wind.x
    p.ground=-1
    p.vy=Math.max(p.vy,Math.min(8,(wind.h+wind.y-p.y)*3+.8))
    p.airDash=false
    p.airJumps=0
  }
  p.wind=!!wind
  if(p.ground<0) {
    p.air+=DT
    const prev=p.y
    if(!p.dash && !wind) {
      if(!p.spring && p.vy>4.25 && !(keys&JUMP) && !p.stun) p.vy=4.25
      p.vy=p.plunge?-21:Math.max(-17.5,p.vy-GRAVITY*DT)
    }
    p.y+=p.vy*DT
    let found
    for(const t of g.tiles) {
      if(t.id===p.ignore || t.a>p.x+.22 || t.b<p.x-.22 || t.prevY>prev+.0001 ||
         t.y<p.y-.0001 || (found && found.y>=t.y)) continue
      if (wind && p.vy>0) continue
      found=t
    }
    if(found) landed(g,found,-p.vy)
  }
  if (p.ground>=0 && !p.stun && !p.dash && !p.spring && !down) {
    for (const t of g.map.pads) {
      if(Math.abs(p.y-t.y)<.02 && Math.abs(p.x-t.x)<.62) {
        p.vy=16.8
        p.ground=-1
        p.grace=p.jumpBuffer=0
        p.spring=.78
        g.emit('bounce',t)
        break
      }
    }
  }
  if(p.y>11.35) {p.y=11.35;p.vy=Math.min(p.vy,0)}
  if(p.y < -3.45) g.fall()
  if(!p.invincible && obstacle(g,p.x,p.y,.12)) g.hurt(2, -p.dir, 'spikes')
}
