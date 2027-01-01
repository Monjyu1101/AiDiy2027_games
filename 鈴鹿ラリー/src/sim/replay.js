import {mix,clamp} from './track.js'
const fields=['s','d','v','side','lean','force','roll','brake','gas','rpm','gear','slip','push','hit','off','curb','brace','drift','air','pitch','travel','landing','turn','flight','slide','contactSpeed','contactSide']
// An impact must happen once at the captured frame, even in slow motion.
const discrete=new Set(['gear','hit','landing','off','curb','contactSpeed','contactSide'])
// A 24 Hz trace is sampled at render time with linear interpolation. Data
// contains only the physical state, not frames or input, so cameras are free.
export class Replay {
  constructor(race){
    this.options=race.options
    this.k=fields.length
    this.stride=this.k*race.all.length
    this.buffer=[]
    this.all=race.all.map(o=>({id:o.id}))
    this.me=this.all[0]
    this.frame=0
    this.duration=0
    this.moments=[0]
    this.hasFinish=false
    this.bestJump=null
    this.ghostState=()=>null
    this.capture(race)
  }
  capture(race,final=false){
    if((!final&&race.elapsed*24+1e-5<this.buffer.length)||race.elapsed>1200)return
    const data=new Float32Array(this.stride)
    let i=0
    for(let o of race.all)for(const field of fields)data[i++]=o[field]
    this.buffer.push(data)
    this.duration=race.elapsed
    const b=race.me
    if(b.jumpAge<.08&&b.jump>(this.bestJump?.distance||0)){
      const land=race.elapsed-b.jumpAge
      let i=this.buffer.length-1
      while(i>0&&this.buffer[i][0]>b.takeoff)i--
      this.bestJump={distance:b.jump,start:i/24,land,side:this.buffer[i][1]>1?-1:1}
    }
  }
  mark(race){
    this.hasFinish=race.done&&race.elapsed<=1200
    if(this.hasFinish&&race.elapsed>this.duration+1e-6)this.capture(race,true)
    const end=Math.max(0,this.duration-6)
    this.moments=[0]
    for(const pass of race.highlights){
      const start=pass.time-2.8
      if(start>this.moments.at(-1)+4&&start<end-4)this.moments.push(start)
    }
    if(end>0)this.moments.push(end)
  }
  jump(t,forward){
    if(forward)return this.moments.find(s=>s>t+.45)??0
    return this.moments.findLast(s=>s<t-.45)??this.moments.at(-1)
  }
  seek(t){
    // The last physics step may be between 24 Hz frames. Preserve the actual
    // crossing so a photo finish never freezes just short of the line.
    const seconds=clamp(t,0,this.duration)
    const last=this.buffer.length-1,edge=(last-1)/24
    const f=last&&seconds>edge?last-1+clamp((seconds-edge)/(this.duration-edge),0,1):seconds*24
    const i=Math.floor(f)
    const a=this.buffer[i],b=this.buffer[i+1]||a
    let k=0
    for(let car of this.all){
      for(let field of fields){
        car[field]=discrete.has(field)?a[k]:mix(a[k],b[k],f-i)
        k++
      }
    }
    this.elapsed=this.lapTime=seconds
    return this
  }
}
