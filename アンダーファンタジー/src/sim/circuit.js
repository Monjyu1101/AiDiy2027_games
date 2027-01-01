import {journey,depart} from './journey.js'
import {timeString} from '../math.js'

export const rounds=[2,5,8,11]
export const penalty=2
export const stopWatch=seconds=>{
  const cs=Math.max(0,Math.round(seconds*100))
  return timeString(Math.floor(cs/100))+'.'+String(cs%100).padStart(2,'0')
}
export const trialScore=p=>Math.round((p.stats.time+p.stats.damage*penalty)*100)/100

// The only writes to the original book are the number of completed circuits
// and the personal record. This stays true if the application closes in
// combat, on a purchase or while the results are open.
export class Circuit {
  constructor(source){
    if(!source.complete||source.unlocked<11)throw Error('Locked circuit')
    this.source=source
    this.leg=0
    this.laps=[]
    const p=this.book=structuredClone(source)
    p.stats={...journey().stats,gold:p.gold}
    p.bell=0
    p.seen.shop=true
    depart(p,rounds[0])
  }
  get done(){return this.laps.length===rounds.length}
  get score(){return trialScore(this.book)}
  record(g) {
    const p=this.book
    if(g.data!==p||!g.rematch||g.state!=='result'||!g.bossDown||!p.run.result||
       this.laps.length!==this.leg||p.stage!==rounds[this.leg])return false
    this.laps.push({lap:p.run.time,total:this.score,hp:p.hp})
    if(this.done){
      const old=this.source.rush
      this.improved=!old||this.score<old.best
      this.source.rush={wins:(old?.wins||0)+1,best:this.improved?this.score:old.best}
      this.unsaved=true
    }
    return true
  }
  next(){
    const p=this.book
    if(this.done||this.laps.length!==this.leg+1||!p.run.result||p.hp<=0)return false
    const {hp,mana}=p
    this.leg++
    depart(p,rounds[this.leg])
    p.hp=hp
    p.mana=mana
    return true
  }
}
