import {clamp} from './math.js'
import {MODES} from './sim/missions.js'

export const DEFAULTS=Object.freeze({
  difficulty:1,assist:0,paint:0,view:0,quality:0,hud:0,shake:1,flip:0,hints:1,
  demo:1,volume:6,music:3,voice:0,stick:1,rate:0,caption:1,range:0,engine:7,weapon:8,alarm:8
})
const limits={difficulty:2,assist:2,paint:2,view:1,quality:3,hud:1,shake:1,flip:1,hints:1,
  demo:1,volume:10,music:10,voice:1,stick:3,rate:2,caption:1,range:2,engine:10,weapon:10,alarm:10}
const prefix='hayate.1.'
function integer(n,limit,def=0) {return Number.isInteger(n)&&n>=0&&n<=limit?n:def}
const score=n=>integer(n,99999999)
const newStats=()=>({
  best:0,battle:0,rush:0,ace:0,waves:0,totalKills:0,gunKills:0,sorties:0,clears:0,combo:0,
  seconds:0,campaign:[0,0,0],gates:[0,0,0],stages:[0,0,0,0],ranks:['','','','']
})
function loadStats(data) {
  const result=newStats()
  if (!data)return result
  for(const k of Object.keys(result)) {
    if(Array.isArray(result[k])) {
      if (!Array.isArray(data[k]))continue
      result[k]=result[k].map((_,i)=>{
        const item=data[k][i]
        return k==='ranks'?(['C','B','A','S'].includes(item)?item:''):score(item)
      })
    } else result[k]=score(data[k])
  }
  return result
}
function checkpoint(data) {
  if(!data||![1,2,3].includes(data.stage))return null
  return {mode:'campaign',stage:data.stage,difficulty:integer(data.difficulty,2,1),
    assist:integer(data.assist,2),paint:integer(data.paint,2),baseScore:score(data.baseScore),
    baseKills:integer(data.baseKills,18),hp:clamp(integer(data.hp,100,100),25,100)}
}
export class Profile {
  constructor(storage) {
    this.storage=storage
    this.error=false
    this.settings={...DEFAULTS}
    const stored=this.read('settings')
    for(const k of Object.keys(DEFAULTS)) {
      this.settings[k]=integer(stored?.[k],limits[k],DEFAULTS[k])
    }
    this.stats=loadStats(this.read('stats'))
    this.checkpoint=checkpoint(this.read('checkpoint'))
    this.last=this.read('replay')
    if(!(this.last?.config?.mode in MODES)||!this.last?.ticks)this.last=null
  }
  read(key) {
    try{return JSON.parse(this.storage.getItem(prefix+key)||'null')}
    catch {this.error=true;return null}
  }
  save(key,value) {
    try {
      this.storage.setItem(prefix+key,JSON.stringify(value))
      return true
    } catch {this.error=true;return false}
  }
  update(changes) {
    for(const [k,n] of Object.entries(changes)) {
      if(Object.hasOwn(limits,k))this.settings[k]=integer(n,limits[k],this.settings[k])
    }
    this.save('settings',this.settings)
  }
  record(sim,tape) {
    const {result:r,mode,config}=sim
    const stats=this.stats
    const stage=config.stage
    if(!r||mode==='school'||mode==='flight')return {}
    const awards={best:false,checkpoint:null}
    stats.seconds+=Math.round(r.time)
    stats.sorties++
    if(mode==='campaign'||mode==='battle'||mode==='rush'||mode==='ace') {
      stats.totalKills+=r.stats.kills
      stats.gunKills+=r.stats.gunKills
      stats.combo=Math.max(stats.combo,r.combo)
    }
    if(mode==='campaign') {
      if (r.score>stats.best) {stats.best=r.score;awards.best=true}
      if (r.won) {
        stats.stages[stage]=Math.max(stats.stages[stage],r.subtotal)
        if('CBAS'.indexOf(r.grade)>'CBAS'.indexOf(stats.ranks[stage])||!stats.ranks[stage])stats.ranks[stage]=r.grade
        if(stage<3) {
          awards.checkpoint=checkpoint({...config,stage:stage+1,hp:Math.min(100,r.hp+25),
            baseScore:r.score,baseKills:r.kills})
        } else {
          stats.clears++
          const i=config.difficulty
          stats.campaign[i]=Math.max(stats.campaign[i],r.score)
        }
        this.checkpoint=awards.checkpoint
        this.save('checkpoint',this.checkpoint)
      }
    } else if(mode==='ace'&&r.score>stats.ace) {
      stats.ace=r.score
      awards.best=true
    } else if(mode==='battle'&&r.score>stats.battle) {
      stats.battle=r.score
      awards.best=true
    } else if(mode==='rush') {
      if(r.score>stats.rush) {stats.rush=r.score;awards.best=true}
      stats.waves=Math.max(stats.waves,sim.clearedWaves)
    } else if(mode==='trial'&&r.won) {
      const i=config.assist,t=Math.round(r.totalTime*1000)
      if(t>0&&(!stats.gates[i]||stats.gates[i]>t)){
        stats.gates[i]=t
        awards.best=true
        this.save('ghost.'+i,sim.course.export())
      }
    }
    this.save('stats',stats)
    if(tape?.ticks) {
      this.last=tape
      this.save('replay',tape)
    }
    return awards
  }
}
