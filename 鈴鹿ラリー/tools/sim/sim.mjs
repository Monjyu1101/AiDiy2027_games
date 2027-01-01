import {Race} from '../../src/sim/race.js'
import {drive} from '../../src/sim/pilot.js'
import {road} from '../../src/sim/track.js'
let table=[]
for(let level of [0,1,2])for(let grid of [0,1,2])for(let skill of [0,1,2]){
  const r=new Race({level,grid,assist:0}),b=r.me
  let hits=0,first=0,lastRank=100,passes=0,out=0,near=0
  for(let i=0;i<35000&&!r.done;i++){
    const a=drive(r)
    if(skill===0)a.steer=0
    if(skill===1)a.steer=Math.abs(a.steer)>.26?Math.sign(a.steer):0
    a.brake=0
    let h=b.hit
    r.step(a)
    if(b.hit>h)hits++
    if(i%24===0){
      if(r.rank===1)first+=.2
      if(r.rank<lastRank&&i>120)passes++
      if(r.rank>lastRank&&i>120)out++
      if(r.all.slice(1).some(o=>Math.abs(o.s-b.s)<8))near+=.2
      lastRank=r.rank
    }
  }
  table.push([level,r.all.length,skill,Math.round(r.elapsed),r.rank,hits,Math.round(r.battles),Math.round(near),passes,out,Math.round(first),Math.round(b.mistake)])
}
console.log('level grid pilot time place hits close near passes lost first off')
console.table(table)
