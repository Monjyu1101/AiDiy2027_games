import {stages,medal} from './sim/gates.js'

export function read(key){
  try{
    const value=JSON.parse(localStorage.getItem('rally.'+key))
    if(value&&typeof value==='object'&&!Array.isArray(value))return value
  }catch{}
  return {}
}

const positive=t=>Number.isFinite(t)&&t>0
const count=n=>Number.isSafeInteger(n)&&n>=0?n:0

// Older profiles may have just a lap time. A missing or damaged trace should
// never stop a player from using the time, starting a session or setting a PB.
export function lapRecords(raw){
  const result={}
  for(const i of [0,1,2]){
    const lap=raw?.[i]
    if(!positive(lap?.time))continue
    const {time,sectors,ghost}=lap
    const value={time}
    if(Array.isArray(sectors)&&sectors.length===4&&sectors.every((v,j)=>positive(v)&&(!j||v>sectors[j-1])))value.sectors=sectors
    if(Array.isArray(ghost)&&ghost.length>=2&&ghost.every((v,j)=>
      Array.isArray(v)&&v.length>=3&&v.slice(0,6).every(Number.isFinite)&&
      (j===0||v[0]>=ghost[j-1][0])))value.ghost=ghost
    result[i]=value
  }
  return result
}
export function raceHistory(raw){
  const history={}
  for(const key of ['races','wins','podiums','clean'])history[key]=count(raw?.[key])
  if(positive(raw?.best))history.best=raw.best
  return history
}
export function stageRecords(raw){
  const result={}
  for(const assist of [0,1,2])for(const [index,stage] of stages.entries()){
    const key=assist+'-'+index
    const entry=raw?.[key]
    const total=stage.gates.length
    if(!entry||!positive(entry.adjusted)||count(entry.hits)!==entry.hits||entry.hits>total)continue
    result[key]={...entry,medal:medal(entry.hits,total)}
  }
  return result
}
