import {COUNT, OUTFITS, shardCount, isArena} from './sim/lands.js'
import {stage} from './sim/stages.js'
import {journey} from './sim/journey.js'
import {validPins} from './sim/charms.js'
import {ALL_SPECIES} from './sim/album.js'
import {defaults,actions} from './sim/keys.js'
import {PERMANENT,MODES,maxHealth} from './sim/items.js'

const PREFIX='under-fantasy.1.'
const config={
  master:76,music:52,effects:84,muted:false,shake:true,glitter:true,hints:true,
  quality:0, touch:0, rumble:true, numbers:true, slot:0
}
const limits={master:100,music:100,effects:100,quality:3,touch:2,slot:2}
const whole=(n,a=0,b=1e10)=>Number.isSafeInteger(n)&&n>=a&&n<=b
const amount=(n,a=0,b=1e10)=>Number.isFinite(n)&&n>=a&&n<=b
const inList=(a,max)=>Array.isArray(a)&&a.length<=max&&new Set(a).size===a.length&&a.every(x=>whole(x,0,max-1))
export const usableCode = code=>typeof code==='string' &&
  /^(Key[A-Z]|Digit[0-9]|Shift(Left|Right)|Space|Arrow(Up|Down|Left|Right)|Slash|Comma|Period|Semicolon|Bracket(Left|Right))$/.test(code)
export function validSave(p) {
  try {
    if(!p || p.version!==1 || !MODES.some(m=>m.key===p.mode)) return false
    if(!whole(p.unlocked,0,COUNT-1) || !whole(p.stage,0,p.unlocked) ||
      !whole(p.gold) || !whole(p.stamp,0,8.6e15) || !whole(p.bell,0,6)) return false
    if(!PERMANENT.every(i=>whole(p.levels[i.key],0,i.prices.length))) return false
    if(!whole(p.hp,0,maxHealth(p)) || !amount(p.mana,0,100)) return false
    if(!inList(p.cleared,COUNT) || !Array.isArray(p.stars) || p.stars.length!==COUNT ||
      !p.stars.every((n,i)=>whole(n,0,isArena(i)?0:7)) || !Array.isArray(p.times) ||
      p.times.length!==COUNT || !p.times.every(t=>amount(t))) return false
    if(!validPins(p) || !whole(p.outfit,0,OUTFITS.length-1) || shardCount(p)<OUTFITS[p.outfit].need ||
      p.complete!==p.cleared.includes(COUNT-1))return false
    if(!whole(p.catalog??0,0,ALL_SPECIES))return false
    if(p.rush!=null&&(!p.complete||!whole(p.rush.wins,1)||!amount(p.rush.best,.01)))return false
    if (!p.seen || typeof p.seen!=='object'||Array.isArray(p.seen))return false
    if(!Object.keys(journey().stats).every(k=>k==='time'?amount(p.stats[k]):whole(p.stats[k]))) return false
    if(p.gold+p.stats.spent!==p.stats.gold)return false
    const m=stage(p.stage),r=p.run
    if(!r || !amount(r.time)||!whole(r.income)||!whole(r.deaths)||!whole(r.bestChain) ||
      !whole(r.lamp,-1,m.lamps.length-1)||!whole(r.stars,0,7)||typeof r.result!=='boolean')return false
    if (!inList(r.coins,m.coins.length)||!inList(r.chests,m.chests.length)||!inList(r.defeated,m.mobs.length))return false
    if(!Array.isArray(r.loot)||r.loot.length>1024) return false
    return r.loot.every(c=>[1,5,10].includes(c.v) && amount(c.x,-4,m.width+4) && amount(c.y,-8,22)
      && amount(c.vx,-15,15)&&amount(c.vy,-30,17)&&amount(c.age)&&whole(c.bounces)&&typeof c.magnet==='boolean')
  } catch {return false}
}

export function settings(raw) {
  const s={...config,keys:defaults()}
  if(!raw||typeof raw!=='object')return s
  for(const [k,v] of Object.entries(config)) {
    if(typeof v==='boolean'? typeof raw[k]==='boolean' : whole(raw[k],0,limits[k])) s[k]=raw[k]
  }
  const keys=Object.keys(s.keys)
  if(raw.keys && keys.every(k=>usableCode(raw.keys[k])) &&
     new Set(keys.map(k=>raw.keys[k])).size===keys.length) {
    for (const k of keys) s.keys[k]=raw.keys[k]
  }
  return s
}

// Two alternating copies per slot. One invalid or interrupted write leaves
// the other copy readable. Menu previews never alias the live adventure.
export class Profile {
  constructor(storage) {
    this.available=true
    try {this.storage=storage??window.localStorage}
    catch {this.available=false}
    this.settings=settings(this.get('settings'))
    this.slots=[0,1,2].map(i=>this.pick(i))
  }
  get(key) {
    try {
      const data=this.storage?.getItem(PREFIX+key)
      if(!data || data.length>1e6) return null
      return JSON.parse(data)
    } catch {return null}
  }
  put(key,value) {
    try {
      if (!this.storage) throw Error('No storage')
      this.storage.setItem(PREFIX+key,JSON.stringify(value))
      this.available=true
      return true
    } catch {
      this.available=false
      return false
    }
  }
  pick(slot) {
    const entries=[0,1].map(i=>this.get('book.'+slot+'.'+i))
      .filter(e=>e && whole(e.serial,1,1e14)&&validSave(e.data))
    return entries.sort((a,b)=>b.serial-a.serial)[0]||null
  }
  preview(i=this.settings.slot) {return this.slots[i]?.data}
  read(i=this.settings.slot) {
    const data=this.preview(i)
    return data?structuredClone(data):null
  }
  configure() {return this.put('settings',this.settings)}
  select(i) {
    if(!whole(i,0,2))return false
    this.settings.slot=i
    return this.configure()
  }
  save(data,i=this.settings.slot) {
    if(!whole(i,0,2))return false
    data.stamp=Date.now()
    if(!validSave(data)) return false
    const serial=(this.slots[i]?.serial??0)+1
    const record={serial,data:structuredClone(data)}
    const ok=this.put('book.'+i+'.'+(serial%2),record)
    this.slots[i]=record
    return ok
  }
  bind(id,code) {
    if(!usableCode(code) || !actions.some(row=>row[0]===id))return false
    const map=this.settings.keys
    const other=Object.keys(map).find(k=>map[k]===code)
    if (other) map[other]=map[id]
    map[id]=code
    this.configure()
    return true
  }
}
