import {MODES,levels,maxHealth} from './items.js'
import {COUNT, OUTFITS, shardCount} from './lands.js'

export function depart(p,index) {
  if (!Number.isInteger(index) || index < 0 || index >= COUNT || index>p.unlocked) return false
  p.stage = index
  p.hp = maxHealth(p)
  p.mana = 100
  p.run = {
    time:0, income:0, deaths:0, lamp:-1, coins:[], chests:[], defeated:[], loot:[],
    stars:p.stars[index], bestChain:0, result:false
  }
  return true
}

export function journey(difficulty='normal') {
  const p = {
    version:1, mode:MODES.some(m=>m.key===difficulty)?difficulty:'normal',
    gold:0, levels:levels(), stats:{kills:0,bosses:0,spent:0,gold:0,purchases:0,chests:0,
      time:0,deaths:0,falls:0,parries:0,casts:0,chain:0,damage:0}, seen:{}, bell:0,
    unlocked:0, cleared:[], stars:Array(COUNT).fill(0), times:Array(COUNT).fill(0),
    outfit:0, pin:'', pins:0, catalog:0, complete:false, stamp:0
  }
  depart(p,0)
  return p
}

export function outfit(p,i) {
  if (!Number.isInteger(i) || !OUTFITS[i] || OUTFITS[i].need>shardCount(p)) return false
  p.outfit = i
  return true
}

export function finish(p) {
  if(p.run.result || p.hp<=0) return false
  const i = p.stage
  if(!p.cleared.includes(i)) p.cleared.push(i)
  if(!p.times[i] || p.times[i]>p.run.time) p.times[i] = p.run.time
  p.unlocked = Math.max(p.unlocked,Math.min(COUNT-1,i+1))
  if (i === COUNT-1) p.complete = true
  p.run.result = true
  return true
}
