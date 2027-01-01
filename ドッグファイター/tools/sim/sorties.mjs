import {Battle,HZ,normalizeInput} from '../../src/sim/battle.js'
import {demoInput} from '../../src/sim/pilots.js'
import {HeightField} from '../../src/sim/world.js'
import {readRGB} from '../assets/png.mjs'
export const terrain=new HeightField(readRGB(new URL('../../assets/images/elevation.png',import.meta.url)),3)

export function simulate(options,actor,limit=150,verbose=false) {
  const events=[]
  const b=new Battle(terrain,options,(e,s)=>{
    if(['launch','kill','incoming','evade','finish','damage','burst','turn','stall','low'].includes(e.type))
      events.push([e.time.toFixed(1),e.type,e.target?.id||e.loss||'',s.player.hp])
  })
  let active=0
  for(let i=0;i<limit*HZ;i++) {
    b.step(normalizeInput(actor(b)))
    if(b.result) break
    if(b.player.autoPull) active++
  }
  if(verbose) console.table(events)
  return {stage:options.stage+1,mode:options.difficulty,reason:b.result?.reason||'timeout',t:+b.time.toFixed(2),hp:b.player.hp,score:b.score,
    kills:b.stats.kills,am:b.stats.fired,msl:b.stats.missileHits,gun:b.stats.gunKills,in:events.filter(e=>e[1]==='incoming').length,
    terrain:+(active/HZ).toFixed(2),r:Math.round(b.target?.range||0)}
}
const follow=s=>({follow:true,missile:true,gun:true})
const still=s=>({})
const human=s=>({follow:true,missile:s.locked,gun:s.gunReady,flare:!!s.incoming})
const justR=s=>({follow:true,missile:true})
const agents={demo:demoInput,hold:follow,still,human,justR}
export function simReport(seed=90071) {
  for(const [name,actor] of Object.entries(agents)) {
    const rows=[]
    for(let difficulty=0;difficulty<3;difficulty++)for(let stage=0;stage<4;stage++){
      rows.push(simulate({stage,difficulty,seed},actor,name==='still'?90:150))
    }
    console.log(name)
    console.table(rows)
  }
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('sorties.mjs')) {
  if(process.argv[2]) console.log(simulate({stage:+process.argv[2]-1,difficulty:1},demoInput,140,true))
  else simReport()
}
