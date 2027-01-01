import {Race,STEP} from '../sim/race.js'
import {clamp} from '../sim/track.js'

export const previewSeconds=5
const accelerate={gas:1,brake:0,steer:0}
const slow={gas:0,brake:.76,steer:0}

// Run a short isolated straight with the same gearbox, launch and brakes
// as the game. Add the passing bike only to the sound scene, never to
// collision detection, player records or the paused race.
export class Preview {
  constructor(){
    this.race=new Race({mode:1,assist:2})
    this.me=this.race.me
    Object.assign(this.me,{v:7,rpm:4100})
    this.other={id:1,s:13,d:2.15,v:16.5,gas:.47,rpm:8085}
    this.all=[this.me,this.other]
    this.passed=false
  }
  advance(time){
    const t=clamp(time,0,previewSeconds)
    while(this.race.elapsed+STEP*.5<t){
      this.race.step(this.race.elapsed<3.75?accelerate:slow)
    }
    this.other.s=13+t*this.other.v
    if(!this.passed&&this.me.s>this.other.s+2.6){
      this.passed=true
      return true
    }
    return false
  }
}
