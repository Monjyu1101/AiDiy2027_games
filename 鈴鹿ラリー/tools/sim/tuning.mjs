// Compare approaches under the same seeds. A timing aid, never counted as visible play.
import {writeFileSync,mkdirSync} from 'node:fs'
import {Race,STEP} from '../../src/sim/race.js'
import {drive} from '../../src/sim/pilot.js'
import {road} from '../../src/sim/track.js'
const tag=process.argv[2]||'handling'
if(!/^[A-Za-z0-9_-]+$/.test(tag))throw Error('Invalid result name')
const runs=Number(process.argv[3]||2)
const configs=[
  ['first ride',0,0,.37,.4],['first ride',1,0,.37,.4],
  ['keys',1,0,.17,.29],['keys',2,0,.17,.29],
  ['manual keys',1,1,.17,.29],['manual keys',2,2,.17,.29],
  ['stick',1,1],['stick',1,2],['stick',2,1],['stick',2,2],
  ['late brake',2,1,0,0,1.35],['late brake',2,2,0,0,1.35]
]
function test(seed,[control,level,assist,interval=0,dead=0,extra=0]){
  const race=new Race({grid:1,level,assist,seed,laps:1})
  const b=race.me
  let input,last=-Infinity,hold=0,first=0
  while(!race.done&&race.elapsed<230){
    if(race.elapsed-last>=interval){
      last=race.elapsed
      input=drive(race)
      if(interval){
        input.steer=Math.abs(input.steer)>dead?Math.sign(input.steer):0
        const brake=assist&&b.v>road(b.s+b.v*.19).safe-.32
        input.brake=Number(brake)
        input.gas=Number(!brake)
      }else if(extra){
        input.brake=Math.max(0,Math.min(1,(b.v-road(b.s+b.v*.12).safe+.77-extra)*.87))
      }
    }
    if(b.charge===1&&b.brake<.06&&b.gas>.7&&road(b.s+105).safe>b.v+6)race.usePush()
    race.step(input)
    if(race.rank===1)first+=STEP
    if(b.off)hold+=STEP
  }
  const firstRival=Math.min(...race.all.slice(1).map(r=>r.finished||Infinity))
  return {control,level,assist,seed,rank:race.rank,time:race.me.finished||230,
    gap:Math.max(0,race.elapsed-firstRival),off:hold,contacts:race.contacts,passes:race.passes,
    close:race.battles,push:race.pushes,first}
}
const results=[]
for(const config of configs){
  if(process.argv[4]&&!config[0].includes(process.argv[4]))continue
  const rows=[416,10487,555,731,9041,35998,9635,16].slice(0,runs).map(seed=>test(seed,config))
  results.push(...rows)
  const mean=k=>(rows.reduce((s,r)=>s+r[k],0)/rows.length).toFixed(1)
  console.log(config.slice(0,3).join(' '),['rank','time','gap','off','contacts','passes','close','push','first'].map(k=>k+' '+mean(k)).join(' '))
}
mkdirSync('.check/endurance',{recursive:true})
writeFileSync('.check/endurance/'+tag+'.json',JSON.stringify(results))
