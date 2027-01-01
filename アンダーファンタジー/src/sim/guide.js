import {LEFT,RIGHT,UP,DOWN,ATTACK,MAGIC,JUMP,DASH,USE} from './keys.js'
import {position} from './stages.js'
import {maxHealth,offer} from './items.js'

// Directions for the optional title-screen playthrough. The guide sees the
// current platforms and foes and only has the player's buttons and wallet.
const paths=[
  [12.46,17.71,28.4,33.22,51.8,56.44,66.82,72.95,82.6,89.21],
  [4.52,9.31,15.36,29.14,47.85,63.35,70.63,102.1,108.13,115.52],
  [4.66],
  [12.02,29.3,36.43,61.77,70.47,76.47,82.77,96.31,107.85,120.56],
  [4,9.1,42.2,50.35,56.54,73.02,117.23,124.73],
  [4.66],
  [14.45,29.83,36.26,55.85,67.95,82,97.96,102.81,107.83,125.39,133.85],
  [4.01,9.15,34.47,59.7,64.96,71.07,92.5,99.05,104.82,121.25,126.92,139.18],
  [4.66],
  [5.2,10.62,17.66,27.06,43.74,66.03,75.66,81.85,95.71,110.01,127.35,135.45,141.98],
  [4.45,9.65,26.11,40.25,66.96,71.65,89.64,105.53,116.57,133.63,145.26,150.06,157.42],
  [4.66]
]
const shopping=['blade','wing','magnet','wand','heart','blade','fairy','bell','wand','blade','cape',
  'magnet','heart','wing','wand','blade','bell','fairy','wand','blade','magnet','heart','fairy','bell','cape','heart','cape']

export function want(p) {
  if(p.hp<=Math.min(5,maxHealth(p)-4)&& !offer(p,'milk').reason)return 'milk'
  const counts={}
  for(const id of shopping) {
    counts[id]=(counts[id]||0)+1
    if(p.levels[id]>=counts[id])continue
    if(!offer(p,id).reason)return id
    break
  }
  return ''
}
const aim=(dx,margin=.2)=>Math.abs(dx)<=margin?0:dx>0?RIGHT:LEFT
function crossing(g,platform) {
  let dest=g.banks.find(k=>k.a>platform.a+.01)
  if(!dest)return null
  if(platform.kind==='bank' && dest.a===platform.b && dest.y<=platform.y &&
    g.map.pads.some(o=>o.x>platform.b && o.x<platform.b+5))return null
  if(platform.kind!=='bank' && g.banks.some(t=>t.b>platform.b+4.2 && t.a<platform.b+.25))return null
  const lift=g.lifts.find(l=>l.a+l.b>2*platform.a+2 &&
    g.map.platforms[l.id].a+g.map.platforms[l.id].b>2*(g.map.platforms[platform.id].b-.21) &&
    g.map.platforms[l.id].a<dest.a-.2 && l.id!==platform.id)
  if(lift)dest=lift
  return dest
}
function inRange(g,platform,dest) {
  const predicted=position(g.map.platforms[dest.id],g.time+.69)
  const dy=predicted.y-platform.y
  const dx=predicted.a-g.h.x
  if(dest.kind==='lift' && dy>1.8 && dx>3.21)return false
  return dy<2.34 && (dx<4.87-.58*dy || dest.kind==='bank' && dy<0 && dx<7.15-.3*dy)
}

export class Guide {
  constructor(sideTrips=true) {
    this.sideTrips=sideTrips
    this.lastJump=-1
    this.plan=-1
  }
  boss(g) {
    const f=g.boss,h=g.h,p=g.data
    const dx=f.x-h.x,dist=Math.abs(dx)
    let k=aim(dx,1.3)
    if(h.ground<0) k|=JUMP
    if(!h.magicWait && p.mana>=25 && dist<8.2 && !(g.previous&MAGIC)) k|=MAGIC
    if(dist<f.w+1.98 && f.y<h.y+2)k|=ATTACK
    if(f.state==='leap' && f.wait<.72 && h.ground>=0 || g.shots.some(s=>!s.ally && s.kind==='wave' && Math.abs(s.x-h.x)<2.3 && s.vx*(s.x-h.x)<0))k|=JUMP
    if(!h.dashWait) {
      if(f.state==='rush' && dist<3.5 || (f.targets?.some(x=>Math.abs(x-h.x)<1.1)&&f.wait<.18))k|=DASH
      if(f.state==='leap' && f.wait<.23 && Math.abs(f.tx-h.x)<2.6)k=aim(h.x<25?1:-1)|DASH
    }
    return k
  }
  drive(g) {
    const p=g.data,h=g.h,m=g.map
    if(g.gate) return USE
    if(g.arena)return this.boss(g)
    if(g.state!=='play')return 0
    const floor=g.tiles[h.ground]
    const grounded=!!floor
    let k=RIGHT, flags=0
    let closest=null,dist=Infinity
    for(const f of g.foes) {
      if(f.dead || f.boss || f.x-h.x<-.64 || f.x-h.x>7.48)continue
      const d=Math.hypot(f.x-h.x,f.y+.48*f.h-h.y-.65)
      if(d<dist){closest=f;dist=d}
    }
    const f=closest
    if(f && !h.stun) {
      const tall=f.y-h.y>1.59
      if(!h.magicWait && p.mana>=25 && (f.tile<0 || f.kind!=='jelly' && f.kind!=='cap' ||
          f.y-h.y<-.45 || p.stage>=3 && dist>3.6) && !(g.previous&MAGIC)) flags|=MAGIC
      if(dist<2.96 && f.y<h.y+2.78 && f.y+f.h>h.y-.22) {
        flags|=ATTACK
        if(tall||f.kind==='guard')flags|=UP
        if(grounded && floor.kind==='bank' && f.x-h.x<1.85 && f.x>=h.x && !tall) k=0
      }
    }
    if(g.nearChest>=0)flags|=ATTACK
    if(h.stun)return flags
    if(h.x+1.5<this.lastJump)this.lastJump=h.x-2
    if(!grounded) {
      if(g.previous&JUMP)k|=JUMP
      if(this.plan>=0) {
        const next=g.tiles[this.plan]
        const dx=(next.a+next.b)*.5-h.x
        if(next.kind==='lift')k=aim(dx,.24)|(g.previous&JUMP)
        if(next.kind!=='lift' && h.air>.69 && h.vy<.5 && !h.airDash && !h.dashWait && h.y>=next.y && next.a-h.x>1.43) {
          k|=DASH
        }
      }
      if(this.sideTrips) {
        const air=m.winds.find(w=>Math.abs(w.x-h.x)<w.w && (h.wind || h.y>w.y+w.h-.04))
        if(air && (h.wind || h.vy>.7))k=aim(air.x-h.x,.28)|(g.previous&JUMP)
        const spring=m.pads.find(t=>h.spring && Math.abs(t.x-h.x)<2.1)
        if(spring && h.spring>.25 && h.y<spring.y+4.95) k=aim(spring.x-h.x,.52)|(g.previous&JUMP)
        // A later lift can leave the final updraft a little below the ledge.
        // Release jump for a tick before the boots' second jump.
        if(p.stage===6 && h.x>125.2 && h.x<126.7 && h.vy<-1 && h.y<5.07 && h.y>3.8 &&
           p.levels.wing && !h.airJumps) k=g.previous&JUMP?k&~JUMP:k|JUMP
        // Catch the moving bridge when it is receding from the high route.
        if(p.stage===10 && h.x>32.3 && h.x<34.9 && h.vy<-2.1 &&
           g.lifts[0].a>h.x+1.22 && h.y>=g.lifts[0].y+.4 && !h.dashWait && !h.airDash) k|=DASH
      }
    } else {
      this.plan=-1
      const jumps=paths[p.stage]
      const jump=this.sideTrips && jumps.some(x=>h.x>=x && h.x<x+1.5 && this.lastJump<x-.5)
      const trap=m.thorns.find(t=>t.y===h.y && t.b>h.x-.2 && t.a<h.x+1.08)
      const next=crossing(g,floor)
      const edge=floor.b-h.x
      if((jump||trap) && !(g.previous&JUMP)) {
        this.lastJump=h.x
        k=RIGHT|JUMP
      } else if(next && edge<.48 && next.a>=floor.b-.32 && !(g.previous&JUMP)) {
        if(inRange(g,floor,next)) {
          this.plan=next.id
          this.lastJump=h.x
          k=RIGHT|JUMP
        } else if(edge<.38 || next.kind==='lift') k=0
      } else if(floor.kind==='bank' && next && next.a===floor.b && next.y>floor.y &&
        edge<1.1 && !(g.previous&JUMP)) {
        k=RIGHT|JUMP
      }
      if(k===0 && floor.kind!=='bank' && !next)k=RIGHT
    }
    if(!this.sideTrips && !(k&JUMP) && !flags)k|=DOWN
    return k|flags
  }
}
