import {clamp,stream} from '../math.js'
import {stage} from './stages.js'
import {body,move,beneath,future,surfaces} from './motion.js'
import {mode,bellCount,maxHealth,purchase,bladePower} from './items.js'
import {DT,UP,USE} from './keys.js'
import {scatter,treasure,claimAll,open} from './loot.js'
import {creature,think,command} from './foes.js'
import {battle,advanceShots} from './battle.js'
import {finish,journey} from './journey.js'
import {tryPin} from './charms.js'
import {creatureBit,restoreAlbum} from './album.js'

const timers=['grace','ignoreTime','spring','land','jumpBuffer','lashBuffer','castBuffer',
  'dash','dashWait','swing','attack','comboWait','chainWait','magic','magicWait','picoWait',
  'stun','invincible','hit']

// Single source of truth for the 2.5D walking plane. The renderer, menus and
// diagnostic driver are observers. Closing a shop is free of simulation time.
export class World {
  constructor(data=journey(),rematch=false) {
    this.data=data
    this.rematch=rematch
    this.data.pins??=0
    this.data.pin??=''
    this.ward=0
    this.frozen=0
    this.holdTime=0
    this.clockWait=0
    this.map=stage(data.stage)
    if(rematch)this.map={...this.map,lamps:[],merchant:null,signs:this.map.signs.filter(s=>s.text!=='lamp')}
    this.rate=mode(data).rate
    this.random=stream(52671+data.stage*170+data.run.defeated.length*53+data.run.deaths*137)
    this.time=0
    this.tick=0
    this.previous=0
    this.events=[]
    this.changed=false
    this.stop=0
    this.pending=0
    this.tiles=this.map.platforms.map(future)
    this.banks=this.tiles.filter(x=>x.kind==='bank')
    this.lifts=this.tiles.filter(x=>x.kind==='lift')
    surfaces(this)
    this.shots=[]
    this.foes=this.map.mobs.map((t,i)=>creature(this,t,i))
    data.catalog??=restoreAlbum(data,this.foes)
    this.boss=this.foes.find(f=>f.boss)
    if(this.rematch&&this.boss){
      this.rate*=1.11
      const scale=[2.52,1.86,1.69,1.37][this.map.zone]
      this.boss.hp=this.boss.max=Math.round(this.boss.hp*scale)
    }
    this.bossDown=!!this.boss?.dead
    this.arena=false
    this.nearChest=-1
    this.lines=this.map.coins.map((c,id)=>({...c,id,taken:data.run.coins.includes(id)}))
    this.state=data.run.result?'result':data.hp<=0?'lost':'play'
    this.place()
  }

  place() {
    const lamp=this.map.lamps[this.data.run.lamp]
    const x=lamp?.x??2.6
    const floor=beneath(this,x,lamp?.y??0)
    this.h=body(x,floor.y,floor.id)
    this.safe={x,y:floor.y,id:floor.id}
    this.h.invincible=.78
  }

  emit(type,source=this.h,extra={}) {
    this.events.push({type,x:source.x,y:source.y,...extra})
  }
  read() {
    if(!this.events.length) return []
    const out=this.events
    this.events=[]
    return out
  }
  shoot(kind,x,y,vx,vy,extra={}) {
    this.shots.push({kind,x,y,vx,vy,r:.18,age:0,life:3.1,damage:2,ally:false,...extra})
  }

  get gate() {
    return this.state==='play' && (!this.boss || this.bossDown) &&
      Math.abs(this.h.x-this.map.exit)<1.6 && Math.abs(this.h.y-this.map.exitY)<2.15
  }
  get center() {
    return this.arena ? (this.map.bossRoom.left+this.map.bossRoom.right)*.5 : this.h.x
  }
  get nearMona() {
    const m=this.map.merchant
    return !!m&&this.state==='play'&&!this.arena&&this.nearChest<0&&
      Math.abs(this.h.x-(m.x+m.stop)*.5)<1.96 && Math.abs(this.h.y-m.y)<1.16
  }

  buy(key) {
    if(this.state!=='play' || !purchase(this.data,key)) return false
    if(key==='fairy') this.h.picoWait=0
    if(key==='cape') this.h.dashWait=0
    this.emit('buy',this.h,{key})
    this.changed=true
    return true
  }
  pin(id) {
    if(this.state!=='play'||!tryPin(this.data,id))return false
    this.emit('pin',this.h,{id:this.data.pin})
    this.changed=true
    return true
  }
  heal(n) {
    const p=this.data, old=p.hp
    p.hp=Math.min(maxHealth(p),old+n)
    if(p.hp>old) this.emit('heal',this.h,{value:p.hp-old})
  }

  strike(f,raw,method,volley=0) {
    const h=this.h,p=this.data
    if(f.dead || (f.boss && !this.arena) || this.state!=='play') return
    const ranged=['pico','magic','parry','bloom','echo'].includes(method)
    const shield=f.shield>0 || (f.kind==='guard' && f.state==='roam' &&
      (h.x-f.x)*f.dir>0 && !['dive','slam','rise','round','parry'].includes(method))
    const amount=shield?Math.ceil(raw*.36):raw
    f.hp=Math.max(0,f.hp-amount)
    f.hit=.15
    if(!ranged) {
      h.touch=true
      if(h.plunge && method!=='slam') {
        h.plunge=false
        h.vy=8.4
        h.spring=.29
        h.swing=0
        h.airJumps=0
        h.airDash=false
      }
      p.mana=Math.min(100,p.mana+(shield?3:7))
      this.stop=Math.max(this.stop,method==='round'?.055:.033)
    }
    h.chain=h.chainWait?h.chain+1:1
    h.chainWait=2.56
    p.stats.chain=Math.max(h.chain,p.stats.chain)
    p.run.bestChain=Math.max(h.chain,p.run.bestChain)
    this.emit(shield?'block':'hit',f,{id:f.id,amount,method,volley,dy:f.h*.63,chain:h.chain,side:Math.sign(f.x-h.x)||h.dir})
    if(f.hp>0) {
      if(!f.boss && !shield && !f.danger && (f.state!=='warn' || method==='round' || method==='parry')) {
        f.stun=.14
        f.vx=clamp((f.x-h.x)*2.3,-3.35,3.35)
        f.vy=0
        command(f,'rest',.09)
      }
      return
    }
    f.dead=true
    p.run.defeated.push(f.id)
    p.stats.kills++
    p.catalog|=creatureBit(f.kind)
    p.mana=Math.min(100,p.mana+8)
    this.changed=true
    const bell=bellCount(p)
    if(bell && ++p.bell>=bell) {
      p.bell=0
      this.heal(2)
    }
    scatter(this,f,f.gold)
    this.emit('vanish',f,{id:f.id,kind:f.kind,dy:f.h*.55,boss:f.boss})
    if(f.boss) {
      this.bossDown=true
      this.arena=false
      this.shots.length=0
      p.stats.bosses++
      this.stop=.16
      this.emit('victory',f,{id:f.id})
      h.invincible=2
    }
  }

  slam() {
    const h=this.h
    h.plunge=false
    h.attack=.21
    h.swing=0
    this.emit('slam')
    for(const f of this.foes) {
      if(f.swing===h.slash || f.dead || (f.boss && !this.arena)) continue
      if(Math.abs(f.x-h.x)<2.46+f.w && f.y<=h.y+1.65 && f.y+f.h>h.y-.35) {
        f.swing=h.slash
        this.strike(f,Math.ceil(bladePower(this.data)*1.65),'slam')
      }
    }
    for (const [i,t] of this.map.chests.entries()) {
      if(Math.hypot(t.x-h.x,t.y-h.y)<2.3) open(this,i)
    }
  }

  hurt(raw,dir,why) {
    const p=this.data,h=this.h
    if(this.state!=='play' || h.invincible>0 || h.dash) return
    if(p.pin==='pool' && this.ward===0) {
      this.ward=14
      h.invincible=.84
      this.emit('ward')
      return
    }
    const amount=Math.max(1,Math.round(raw*mode(p).hurt))
    p.hp=Math.max(0,p.hp-amount)
    p.stats.damage+=amount
    h.invincible=1.26
    h.recover=true
    h.stun=.18
    h.hit=.32
    h.vx=dir*5.5
    h.vy=5.55
    h.ground=-1
    h.swing=h.attack=h.magic=h.dash=h.chainWait=h.chain=h.jumpBuffer=0
    h.plunge=false
    this.stop=.055
    this.emit('hurt',h,{value:amount,why})
    this.changed=true
    if(p.hp<=0) this.lost()
  }
  lost() {
    this.state='lost'
    this.data.stats.deaths++
    this.data.run.deaths++
    this.emit('lost')
    this.changed=true
  }
  fall() {
    const d=this.data
    const old=this.h
    d.stats.falls++
    this.emit('splash',old)
    if(d.mode!=='story') {
      const amount=d.mode==='night'?2:1
      d.hp=Math.max(0,d.hp-amount)
      d.stats.damage+=amount
    }
    const s=this.safe
    this.h=body(s.x,s.y,s.id)
    this.h.invincible=1.65
    this.h.recover=true
    this.h.slash=old.slash
    this.emit('return')
    this.changed=true
    if(!d.hp) this.lost()
  }
  retry() {
    if(this.state!=='lost'||this.rematch) return false
    const d=this.data
    d.hp=maxHealth(d)
    d.mana=100
    Object.assign(this,new World(d))
    this.changed=true
    this.emit('return')
    return true
  }
  clear() {
    if(!this.gate) return false
    claimAll(this)
    if(!finish(this.data)) return false
    this.state='result'
    this.emit('clear')
    this.changed=true
    return true
  }

  step(keys=0) {
    if(this.state!=='play') return
    const rise=(keys&~this.previous)|this.pending
    this.previous=keys
    if(this.stop>0) {
      this.pending=rise
      this.stop=Math.max(0,this.stop-DT)
      return
    }
    this.pending=0
    this.tick++
    this.time=this.tick*DT
    const h=this.h,p=this.data
    this.ward=Math.max(0,this.ward-DT)
    this.frozen=Math.max(0,this.frozen-DT)
    this.clockWait=Math.max(0,this.clockWait-DT)
    p.run.time+=DT
    p.stats.time+=DT
    p.mana=Math.min(100,p.mana+DT*(this.arena?2.1:1.4))
    for(const key of timers) h[key]=Math.max(0,h[key]-DT)
    if(!h.invincible)h.recover=false
    if (!h.chainWait) h.chain=0
    surfaces(this)
    move(this,keys,rise)
    if(this.state!=='play' || this.h!==h) return
    if(this.boss && !this.bossDown && !this.arena && h.x>=this.map.bossRoom.trigger) {
      this.arena=true
      this.emit('arena',this.boss)
    }
    battle(this,keys,rise)
    if(this.frozen)this.holdTime+=DT
    if(!this.frozen)for(const f of this.foes) {
      think(this,f)
      if(this.state!=='play') return
    }
    advanceShots(this)
    if(this.state!=='play') return
    const use=!!(rise&(UP|USE))
    treasure(this,use)
    if(use && this.gate) this.clear()
  }
}
