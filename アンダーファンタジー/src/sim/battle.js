import {clamp,approach} from '../math.js'
import {ATTACK, DOWN, UP, MAGIC, DT} from './keys.js'
import {magicCount,magicPower,bladePower} from './items.js'
import {open} from './loot.js'

export function target(g,x,y,range,dir=0) {
  let result=null
  for(const f of g.foes) {
    if(f.dead || (f.boss && !g.arena) || (f.x-x)*dir<-.4) continue
    const d=Math.hypot(f.x-x,f.y+f.h*.5-y)
    if(d>range) continue
    result=f
    range=d
  }
  return result
}
export function companion(g) {
  const p=g.h
  return {x:p.x-1.16*p.dir,y:p.y+1.98+Math.sin(g.time*4)*.15}
}

function cast(g) {
  const p=g.h, a=g.data
  p.castBuffer=0
  if(a.mana<25) {
    g.emit('empty',p)
    p.magicWait=.27
    return
  }
  a.mana-=25
  if(a.pin==='hour' && g.clockWait===0) {
    g.clockWait=12
    g.frozen=2
    g.emit('freeze',p)
  }
  a.stats.casts++
  p.magic=.33
  p.magicWait=.46
  const opponent=target(g,p.x,p.y+.95,10,p.dir) || target(g,p.x,p.y+.95,7)
  if(opponent) p.dir=Math.sign(opponent.x-p.x)||p.dir
  const count=magicCount(a)
  for(let i=0;i<count;i++) {
    const off=i-(count-1)*.5
    const x=p.x+p.dir*.45,y=p.y+.87
    g.shoot('magic',x,y,9*p.dir,off*6,{ally:true,damage:magicPower(a),life:1.65,
      speed:12.7,lock:opponent?.id,offset:off,volley:a.stats.casts})
  }
  g.emit('magic',p)
}
function support(g) {
  const n=g.data.levels.fairy,p=g.h
  if(!n || p.picoWait) return
  const orb=companion(g)
  const f=target(g,orb.x,orb.y,6.7)
  if(!f) return
  p.picoWait=[0,1.65,1.22,.89][n]
  g.shoot('pico',orb.x,orb.y,Math.sign(f.x-orb.x)*5,2.6,
    {ally:true,damage:4+n*4,speed:9.8,lock:f.id,life:1.5})
  g.emit('pico',orb)
}

function begin(g,keys) {
  const p=g.h
  const down=(keys&DOWN) && p.ground<0
  p.lashBuffer=0
  p.slash++
  if(down) {
    p.plunge=true
    p.combo=0
    p.style='dive'
    p.attack=p.swing=.21
  } else {
    p.combo=p.comboWait?p.combo%3+1:1
    p.comboWait=.79
    p.style=keys&UP?'rise':p.combo===3?'round':p.combo===2?'back':'cut'
    p.attack=p.combo===3?.42:.28
    p.swing=p.attack-.035
  }
  p.span=p.swing
  p.touch=false
  if(g.data.pin==='echo' && p.style==='round') {
    g.shoot('echo',p.x,p.y+.94,11.5*p.dir,0,{r:.57,ally:true,
      damage:Math.ceil(bladePower(g.data)*1.28),life:.669,contacts:[]})
    g.emit('echo',p)
  }
  g.emit(p.plunge?'dive':'swing',p,{side:p.dir,style:p.style,combo:p.combo})
}

function arc(p,x,y,r,h=r) {
  const dx=(x-p.x)*p.dir
  const dy=y-p.y
  if(p.plunge) return Math.abs(dx)<r+.74 && dy>-.87-h && dy<1+h
  if(p.style==='rise') return dx>-.56-r && dx<1.42+r && dy>-h && dy<2.68+h
  if(p.style==='round') return Math.abs(dx)<r+2.16 && dy>-.19-h && dy<1.96+h
  return dx>-.18-r && dx<1.9+r && dy>-.18-h && dy<1.91+h
}

function sword(g) {
  const p=g.h, elapsed=p.span-p.swing
  if(!p.plunge && (elapsed<.035 || elapsed>p.span*.78)) return
  for(const f of g.foes) {
    if(f.dead || f.swing===p.slash || (f.boss && !g.arena)) continue
    if(arc(p,f.x,f.y+f.h*.51,f.w,f.h*.43)) {
      f.swing=p.slash
      const power=bladePower(g.data)
      const damage=Math.ceil(power*(p.plunge || p.combo===3?1.67:p.combo===2?1.16:1))
      g.strike(f,damage,p.style)
    }
  }
  for(const s of g.shots) {
    if(s.ally || s.dead || s.kind==='thorn' || s.kind==='wave') continue
    if(!arc(p,s.x,s.y,s.r)) continue
    s.ally=true
    s.kind='parry'
    s.vx=11*p.dir
    s.vy=0
    s.speed=13.7
    s.damage=bladePower(g.data)*2
    s.life=1.25
    s.age=0
    s.lock=target(g,s.x,s.y,10)?.id
    g.data.stats.parries++
    g.data.mana=Math.min(100,g.data.mana+12)
    g.emit('parry',s)
  }
  for(const [i,t] of g.map.chests.entries()) {
    if(arc(p,t.x,t.y+.37,.47)) open(g,i)
  }
}

export function battle(g,keys,rise) {
  const p=g.h
  if(rise&ATTACK) p.lashBuffer=.135
  if(rise&MAGIC) p.castBuffer=.15
  if(p.dash && g.data.pin==='bloom') {
    for(const f of g.foes) {
      if(f.dead || p.dashHits.includes(f.id) || f.boss&&!g.arena)continue
      if(Math.abs(f.x-p.x)<.71+f.w && p.y<f.y+f.h+.17 && p.y+1.67>f.y) {
        p.dashHits.push(f.id)
        g.strike(f,Math.ceil(bladePower(g.data)*1.54),'bloom')
        g.emit('bloom',f)
      }
    }
  }
  if(p.stun || p.dash) return
  support(g)
  if(p.castBuffer && !p.magicWait && !p.plunge) cast(g)
  if((p.lashBuffer || (keys&ATTACK)) && !p.attack && !p.plunge && p.magic<=.16) begin(g,keys)
  if(p.swing || p.plunge) sword(g)
}

export function advanceShots(g) {
  const p=g.h
  for(let i=g.shots.length-1;i>=0;i--) {
    const s=g.shots[i]
    if(g.frozen&&!s.ally)continue
    if(s.dead || s.life<=0 || Math.abs(p.x-s.x)>17 || s.y< -2.8 || s.y>15) {
      g.shots.splice(i,1)
      continue
    }
    s.age+=DT
    s.life-=DT
    if(s.ally && s.speed) {
      let f=g.foes[s.lock]
      if(!f || f.dead) {
        f=target(g,s.x,s.y,6.45)
        s.lock=f?.id
      }
      if(f) {
        const dx=f.x-s.x,dy=f.y+f.h*.52-s.y
        const d=Math.max(.05,Math.hypot(dx,dy))
        const a=clamp((s.age-.083)*11,.044,.57)
        s.vx+=(s.speed*dx/d-s.vx)*a
        s.vy+=(s.speed*dy/d-s.vy)*a
      } else {
        s.vy=approach(s.vy,0,17*DT)
      }
    }
    s.x+=s.vx*DT
    s.y+=s.vy*DT
    if(s.ally) {
      for(const f of g.foes) {
        if(f.dead || (f.boss && !g.arena) || s.contacts?.includes(f.id)) continue
        if(Math.abs(f.x-s.x)<f.w+s.r && s.y>=f.y-s.r && s.y<=f.y+f.h+s.r) {
          // Subsequent stars from a single volley still deal damage, but
          // cannot erase an entire guardian phase in the opening seconds.
          const extra=f.boss && s.volley && f.lastVolley===s.volley
          if(s.volley)f.lastVolley=s.volley
          g.strike(f,extra?Math.ceil(s.damage*.47):s.damage,s.kind,s.volley||0)
          // A guardian's last hit clears the entire projectile field.
          if(!g.shots.length) return
          if(s.contacts){s.contacts.push(f.id);continue}
          s.dead=true
          break
        }
      }
    } else if(Math.abs(p.x-s.x)<s.r+.235 && s.y+s.r>p.y+.08 && s.y-s.r<p.y+1.31) {
      g.hurt(s.damage,Math.sign(s.vx)||p.dir,s.kind)
      s.dead=true
    }
  }
}
