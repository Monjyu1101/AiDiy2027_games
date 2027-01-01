import {Vector3} from '../three.js'
import {RAD,clamp,randomSource} from '../math.js'
import {plane,updatePlayer} from './flight.js'
import {DIFFICULTY,mission,formation,makeGates} from './missions.js'
import {MISSILES,moveShots,playerWeapons,lock} from './weapons.js'
import {bandit,updateBandit} from './pilots.js'
import {makeSupplyGates,updateSupply} from './supply.js'
import {Course} from './course.js'
import {startWave,rushTick,waveClear} from './rush.js'
import {startDuel,betweenDuels,duelTick} from './aces.js'

export const HZ=90
export const DT=1/HZ
export const NEUTRAL=Object.freeze({pitch:0,roll:0,yaw:0,throttle:0,follow:false,gun:false,missile:false,
  flare:false,cycle:false,level:false})
export const LESSONS=[
  {title:'機体を傾ける',keys:'A / D',text:'左右どちらかにバンク。翼を傾けてみよう。'},
  {title:'上昇する',keys:'S',text:'機首を上げて空を向こう。W で機首を下げられる。'},
  {title:'加速する',keys:'Shift',text:'スロットルを開き、時速 830 km まで加速。'},
  {title:'水平に戻す',keys:'L',text:'L を押し続けて翼と機首を水平に戻そう。'},
  {title:'機銃で撃墜',keys:'R + Space',text:'R を押し続けて標的を追い、機銃を連射。熱が上がったら指を離そう。'},
  {title:'誘導弾で撃墜',keys:'R + F',text:'R で追尾。橙色のロック表示が出たら F でミサイル発射。'},
  {title:'フレアを放出',keys:'C',text:'C で熱源を放ち、敵の誘導弾をかわす練習。再使用まで約6秒。'}
]
const tmp=new Vector3(),gateDelta=new Vector3(),closest=new Vector3()
const boolKeys=['missile','flare','cycle']

export function normalizeInput(raw={}) {
  const out={}
  for(const k of ['pitch','roll','yaw','throttle']) out[k]=Math.round(clamp(Number(raw[k])||0,-1,1)*127)/127
  for(const k of ['follow','gun','missile','flare','cycle','level']) out[k]=!!raw[k]
  return out
}

export class Battle {
  constructor(terrain,options={},onEvent=()=>{}) {
    const config=this.config={mode:'campaign',stage:0,sky:0,count:3,difficulty:1,assist:0,paint:0,
      seed:90071,hp:100,baseScore:0,baseKills:0,supply:true,...options}
    this.terrain=terrain
    this.random=randomSource(config.seed)
    this.onEvent=onEvent
    this.mode=config.mode
    this.mission=mission(config)
    this.difficulty=DIFFICULTY[this.mode==='school'?0:config.difficulty]
    this.assist=this.mode==='school'?0:config.assist
    this.time=this.ticks=this.serial=0
    this.frameInput=NEUTRAL
    this.pressed={}
    this.bullets=[]
    this.missiles=[]
    this.pip=new Vector3()
    this.target=null
    this.lockTime=this.manualLock=0
    this.locked=this.blocked=this.inRange=this.gunReady=false
    this.combo=this.bestCombo=this.comboTime=0
    this.result=null
    this.threat=false
    this.hostileWait=5.6
    this.incoming=null
    this.caution=0
    this.shake=0
    this.hitFlash=0
    this.hitMark=0
    this.demoShot=-10
    this.sonicAt=-10
    this.rockets=this.mode==='battle'||this.mode==='ace'||(this.mode==='campaign'&&config.stage>0)
    this.stats={kills:0,hits:0,rounds:0,fired:0,missileHits:0,flares:0,damage:0,gunKills:0,decoys:0,evades:0}
    this.score=config.baseScore
    this.gates=this.mode==='trial'?makeGates(terrain):[]
    this.gateIndex=this.missed=this.penalty=0
    this.gateBest=Infinity
    this.lesson=0
    this.lessonAt=0
    this.lessonNext=0
    this.trainingId=0
    this.missileAllowed=this.mode!=='school'
    const [x,y,z,a]=this.mission.start
    const p=this.player=plane(0,x,y,z,a*RAD,196)
    this.course=this.mode==='trial'?new Course(p):null
    this.centre=new Vector3(x*.83,y,z*.74)
    Object.assign(p,{hp:config.hp,heat:0,jam:false,fireWait:0,ammo:MISSILES,
      trigger:0,launchWait:0,flareWait:0,side:1,agl:y-terrain.at(x,z)})
    this.supplyGates=config.supply&&['campaign','battle','rush','ace'].includes(this.mode)?makeSupplyGates(terrain,p):[]
    this.lastSupply=null
    this.wave=this.clearedWaves=this.nextWaveAt=0
    this.enemies=this.mode==='rush'||this.mode==='ace'?[]:formation(this.mission,terrain).map(o=>bandit(this,o))
    this.remaining=this.mode==='ace'?this.mission.count:this.enemies.length
    this.fireAllowed=!['trial','school'].includes(this.mode)
    if(this.mode==='school') p.flareWait=0
    if(this.mode==='rush')startWave(this)
    else if(this.mode==='ace')startDuel(this)
    else lock(this,false,0)
  }
  emit(type,data={}) {this.onEvent({type,time:this.time,...data},this)}
  damage(target,power,weapon,projectile) {
    if(!target.alive||this.result) return
    const own=target===this.player
    if(own&&this.mode==='school') return
    if(own&&weapon!=='ground') power=Math.round(power*this.difficulty.damage)
    const loss=Math.min(target.hp,power)
    target.hp-=loss
    if(own) {
      this.stats.damage+=loss
      this.hitFlash=1
      this.shake=weapon==='missile'?1:.52
      this.emit('damage',{weapon,loss,pos:projectile?.pos,dir:projectile?.v||projectile?.dir})
    } else {
      this.hitMark=.19
      this.emit('hit',{target,weapon,loss})
    }
    if(target.hp>0)return
    target.alive=false
    if(own) {
      this.emit('destroyed',{target,weapon})
      this.finish(weapon==='ground'?'ground':'down')
    } else {
      this.remaining--
      this.stats.kills++
      if(weapon==='gun') this.stats.gunKills++
      this.combo=this.comboTime>0?this.combo+1:1
      this.bestCombo=Math.max(this.bestCombo,this.combo)
      this.comboTime=7
      const raw=(weapon==='gun'?1450:1000)+(target.leader?1000:0)+Math.min(4,this.combo-1)*150
      const value=this.mode==='school'?0:Math.round(raw*this.difficulty.score)
      this.score+=value
      this.emit('kill',{target,weapon,value,combo:this.combo})
      if(this.mode==='ace'&&this.remaining>0)betweenDuels(this)
      if(!this.remaining&&this.mission.count) {
        if(this.mode==='rush')waveClear(this)
        else this.finish('clear')
      }
    }
  }
  finish(reason) {
    if(this.result) return
    let bonus=0
    const won=reason==='clear'
    const combat=this.mode==='battle'||this.mode==='campaign'||this.mode==='ace'
    if(won&&combat) {
      bonus=Math.round((this.player.hp*6+Math.max(0,1350-this.time*8))*this.difficulty.score)
      this.score+=bonus
    } else if(won&&this.mode==='rush') {
      bonus=Math.round((1700+13*this.player.hp)*this.difficulty.score)
      this.score+=bonus
    }
    const style=Math.min(18,this.stats.gunKills*6)+Math.min(15,Math.max(0,this.bestCombo-1)*5)+this.stats.evades*3
    const efficiency=Math.max(0,this.stats.fired-this.stats.missileHits)
    const index=89-this.stats.damage*.58-Math.max(0,this.time-6*this.mission.count)*.29+style-efficiency*2.5
    const grade=won&&combat?(index>=100?'S':index>=78?'A':index>=55?'B':'C'):''
    this.result={reason,won,grade,time:this.time,score:this.score,kills:this.config.baseKills+this.stats.kills,
      subtotal:this.score-this.config.baseScore,bonus,hp:this.player.hp,combo:this.bestCombo,
      totalTime:this.time+this.penalty,missed:this.missed,stats:{...this.stats}}
    if(this.course)this.result.guidance=this.course.guidance
    if(this.mode==='rush'&&won)this.result.grade=this.stats.kills>=21?'S':this.stats.kills>=15?'A':this.stats.kills>=9?'B':'C'
    this.emit('finish',{result:this.result})
  }
  spawnTraining() {
    const p=this.player
    const range=this.lesson===4?753:1860
    const point=tmp.copy(p.pos).addScaledVector(p.forward,range)
    const e=bandit(this,{id:++this.trainingId,x:point.x,z:point.z,
      y:Math.max(point.y,this.terrain.at(point.x,point.z)+338),heading:p.heading,leader:false})
    e.training=true
    if(this.lesson===4) e.hp=e.maxHp=65
    this.enemies=[e]
    this.target=null
    this.remaining=1
    this.fireAllowed=true
    this.missileAllowed=this.lesson===5
    p.ammo=MISSILES
  }
  updateLesson(i) {
    const p=this.player
    if(this.lessonNext) {
      if(this.time<this.lessonNext)return
      this.lessonNext=0
      this.lesson++
      this.lessonAt=this.time
      if(this.lesson>=LESSONS.length) {
        this.finish('clear')
        return
      }
      if(this.lesson===4||this.lesson===5) this.spawnTraining()
      if(this.lesson===6) p.flareWait=0
      this.emit('lesson')
    }
    if(this.remaining && this.target?.range>4100) this.spawnTraining()
    const passed=[
      Math.abs(p.bank)>.4,
      p.pitch>.143,
      p.speed*3.6>=830,
      i.level&&Math.abs(p.bank)<.11&&Math.abs(p.pitch)<.086,
      this.stats.kills>=1,
      this.stats.kills>=2,
      p.flareWait>4.7
    ][this.lesson]
    if(passed&&this.time-this.lessonAt>.24) {
      this.lessonNext=this.time+1.26
      this.fireAllowed=false
      this.emit('lessonOK')
    }
  }
  updateGates() {
    const g=this.gates[this.gateIndex],p=this.player
    this.course.update(this)
    gateDelta.subVectors(g.pos,p.pos)
    const dist=gateDelta.length()
    this.gateBest=Math.min(this.gateBest,dist)
    const before=tmp.subVectors(p.last,g.pos).dot(g.dir)
    const after=-gateDelta.dot(g.dir)
    let crossed=false
    if(before<0&&after>=0) {
      closest.copy(p.last).lerp(p.pos,clamp(-before/(after-before),0,1))
      crossed=closest.distanceTo(g.pos)<g.r
    }
    // Crossing a distant gate plane cannot skip a hairpin.
    if(crossed||(this.gateBest<739&&(after>235||dist>this.gateBest+467))) {
      if(!crossed) {
        this.missed++
        this.penalty+=5
      }
      this.gateIndex++
      this.gateBest=Infinity
      this.course.returning=false
      this.course.split(this,crossed)
      this.emit('gate',{passed:crossed})
      if(this.gateIndex===this.gates.length) this.finish('clear')
    }
  }
  step(input=NEUTRAL) {
    if(this.result)return
    const p=this.player
    this.ticks++
    this.time=this.ticks/HZ
    if(this.mode==='ace')duelTick(this)
    if(this.mode==='rush') {
      rushTick(this)
      if(this.result)return
    }
    for(const key of boolKeys) this.pressed[key]=input[key]&&!this.frameInput[key]
    this.frameInput=input
    this.hostileWait-=DT
    this.shake=Math.max(0,this.shake-DT*2.94)
    this.hitFlash=Math.max(0,this.hitFlash-DT*2.15)
    this.hitMark=Math.max(0,this.hitMark-DT)
    this.caution=Math.max(0,this.caution-DT)
    this.comboTime=Math.max(0,this.comboTime-DT)
    let follow=null
    if(input.follow&&this.target?.alive) follow=this.target
    let controls=input
    if(input.follow&&this.course&&!input.level) {
      follow=this.course.plan(p,this.gates[this.gateIndex],DT)
      controls={...input,throttle:clamp((175-p.speed)*.09,-1,1)}
    }
    const low=p.low,stall=p.stall,turn=p.turning,speed=p.speed
    const crash=updatePlayer(p,controls,DT,this.terrain,this.assist,this.centre,follow)
    if(crash) {
      this.damage(p,1000,'ground')
      return
    }
    if(!low&&p.low) this.emit('low')
    if(!stall&&p.stall) this.emit('stall')
    if(!turn&&p.turning) this.emit('turn')
    if(speed<340&&p.speed>=340&&this.time-this.sonicAt>5) {
      this.sonicAt=this.time
      this.emit('sonic')
    }
    this.threat=false
    for(const e of this.enemies) if(e.alive) updateBandit(this,e,DT)
    playerWeapons(this,input,this.pressed,DT)
    moveShots(this,DT)
    if(this.supplyGates.length)updateSupply(this)
    if(this.result) return
    if(this.mode==='trial') this.updateGates()
    if(this.mode==='school') this.updateLesson(input)
  }
}
