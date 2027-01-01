// Deterministic, non-rendering balance checks. Run beside (never instead of) the visible playtest.
import {Race,STEP,grids} from '../../src/sim/race.js'
import {drive} from '../../src/sim/pilot.js'
import {road} from '../../src/sim/track.js'
import {writeFileSync,mkdirSync} from 'node:fs'
const seeds=[416,10487,555,731,9041,35998,9635,16,7154,12325,21899,79]
const tag=process.argv[2]||'trial'
if(!/^[A-Za-z0-9_-]+$/.test(tag))throw Error('Invalid result name')
const howMany=Number(process.argv[3]||4)
const rows=[]
const round=n=>Math.round(n*10)/10
function trial(grid,level,seed,style){
  const race=new Race({grid,level,seed,laps:1}),b=race.me
  let control={},tap=0,near=0,gaps=0,first=0,slip=0,side=0,home=0,contactS=[],startRank=0
  const order=[]
  while(!race.done&&race.elapsed<210){
    if(tap<=0){
      control=drive(race)
      if(style==='keys'||style==='casual'||style==='push'){
        const dead=style==='casual'?.43:.29
        control.steer=Math.abs(control.steer)>dead?Math.sign(control.steer):0
        control.brake=0
        tap=style==='casual'?36:20
      }
      if(style==='straight')control={gas:1,steer:0,brake:0}
      if(style==='push'&&!b.brake&&road(b.s+105).safe>b.v+6)race.usePush()
    }
    tap--
    const hits=race.contacts
    race.step(control)
    if(hits<race.contacts)contactS.push(Math.round(b.s))
    if(order.length*5<=race.elapsed)order.push(race.rank)
    if(race.elapsed<8)startRank=race.rank
    if(race.rank===1)first+=STEP
    if(b.slip>.5)slip+=STEP
    if(race.all.slice(1).some(o=>Math.abs(o.s-b.s)<5))near+=STEP
    if(race.all.filter(o=>Math.abs(o.s-b.s)<3).length>=4)side+=STEP
    if(b.s>4800&&race.rank===1)home+=STEP
  }
  const results={seed,level,n:grids[grid],style,place:race.rank,time:round(race.elapsed),rankAt8:startRank,
    contacts:race.contacts,passes:race.passes,clean:race.clean,close:round(race.battles),near:round(near),fourWide:round(side),
    lead:round(first),leadFinish:round(home),off:round(b.mistake),draft:round(slip),push:race.pushes,order,contactS}
  rows.push(results)
}
const styles=process.argv.slice(4)
for(let seed of seeds.slice(0,howMany)){
  for(let level of [0,1,2])for(let grid of [0,1,2]){
    for(let style of (styles.length?styles:['keys','pilot']))trial(grid,level,seed,style)
  }
  if(!styles.length){
    trial(1,1,seed,'straight')
    trial(1,1,seed,'casual')
  }
}
mkdirSync('.check/endurance',{recursive:true})
writeFileSync('.check/endurance/'+tag+'.json',JSON.stringify(rows))
for(const level of [0,1,2]){
  for(const style of new Set(rows.map(r=>r.style))){
    const group=rows.filter(r=>r.level===level&&r.style===style)
    if(!group.length)continue
    const mean=k=>round(group.reduce((t,r)=>t+r[k],0)/group.length)
    console.log(level,style,group.length,'win',group.filter(r=>r.place===1).length,
      ...['place','rankAt8','time','contacts','passes','clean','close','fourWide','lead','off','draft','push'].map(k=>k+' '+mean(k)))
  }
}
