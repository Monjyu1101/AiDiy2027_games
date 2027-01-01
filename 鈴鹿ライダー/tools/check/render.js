import {Race} from '../../src/sim/race.js'
import {Replay} from '../../src/sim/replay.js'
import {drive} from '../../src/sim/pilot.js'
export function film(world){
  const race=new Race({grid:1,level:1,assist:0,seed:416,mode:0,laps:1})
  const trace=new Replay(race)
  while(!race.done&&race.elapsed<200){
    race.step(drive(race))
    trace.capture(race)
  }
  let prior=-1
  const canvas=document.createElement('canvas')
  canvas.width=1280;canvas.height=720
  const ctx=canvas.getContext('2d',{alpha:false})
  return (time,view,dusk)=>{
    if(dusk!==prior){world.configure({view,quality:1,dusk});prior=dusk}
    world.setView(view%3)
    trace.seek(time)
    world.draw(trace,time,1/30,false,false,false,view===3)
    ctx.drawImage(world.renderer.domElement,0,0,1280,720)
    return canvas.toDataURL('image/jpeg',.935).split(',')[1]
  }
}
