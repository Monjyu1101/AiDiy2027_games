import {Motor} from './motor.js'
import {clamp} from '../sim/track.js'

// Blend out the launch clutch as the wheels take over. In particular,
// rolling off the gas at 12 m/s must not drop straight to idle.
export function runningRpm(bike){
  if(bike.gear!==1||bike.v>=12)return bike.rpm
  const clutch=1-bike.v/12
  const launch=1900+2250*bike.gas
  return bike.rpm-Math.max(0,bike.rpm-launch)*clutch
}

export class Powertrain {
  constructor(ctx,parent){
    this.ctx=ctx
    this.revision=0
    this.current=null
    this.out=ctx.createBiquadFilter()
    this.out.type='highpass';this.out.frequency.value=41;this.out.Q.value=-2
    this.out.connect(parent)
  }
  async init(){
    const ctx=this.ctx
    if(ctx.audioWorklet){
      try{
        await ctx.audioWorklet.addModule(new URL('./engine-processor.js',import.meta.url))
        const node=new AudioWorkletNode(ctx,'suzuka-exhaust',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1]})
        this.node=node
        node.onprocessorerror=()=>{
          node.disconnect()
          this.node=null
          this.workletError='processorerror'
          this.fallback()
        }
        node.connect(this.out)
        this.apply()
        return
      }catch(error){this.workletError=String(error)}
    }
    this.fallback()
  }
  fallback(){
    if(this.loops)return
    const ctx=this.ctx,rate=24000,n=rate,fade=1200
    const motor=new Motor(rate)
    this.loops=[2100,5100,9000,13400].map(rpm=>{
      const a=new Float32Array(n+fade)
      motor.process(a,rpm,.77,0,1)
      motor.process(a,rpm,.77,0,1)
      const wave=ctx.createBuffer(1,n,rate)
      const samples=wave.getChannelData(0)
      samples.set(a.subarray(0,n))
      for(let i=0;i<fade;i++)samples[i]=a[i+n]+(a[i]-a[i+n])*i/fade
      const source=ctx.createBufferSource(),gain=ctx.createGain()
      gain.gain.value=0;gain.connect(this.out)
      source.buffer=wave;source.loop=true;source.connect(gain);source.start()
      return {source,gain,rpm}
    })
    this.apply()
  }
  stop(){
    if(!this.current)return
    this.current=null
    const now=this.ctx.currentTime
    // Park the per-sample model after the output has faded. A quick
    // resume cancels this event before it can silence the next session.
    this.node?.parameters.get('gear').setValueAtTime(0,now+.09)
    for(const loop of this.loops||[])loop.gain.gain.setTargetAtTime(0,now,.015)
  }
  update(rpm,load,brake,gear){
    if(!this.current)this.revision++
    this.current={rpm,load,brake,gear}
    this.apply()
  }
  apply(){
    // addModule and processorerror may complete between animation frames.
    if(!this.current)return
    const {rpm,load,brake,gear}=this.current
    const now=this.ctx.currentTime
    if(this.node){
      const p=this.node.parameters
      if(this.applied!==this.revision){
        p.get('gear').cancelScheduledValues(now)
        p.get('revision').setValueAtTime(this.revision,now)
        this.applied=this.revision
      }
      p.get('rpm').setValueAtTime(rpm,now)
      p.get('load').setValueAtTime(load,now)
      p.get('brake').setValueAtTime(brake,now)
      p.get('gear').setValueAtTime(gear,now)
    }else if(this.loops){
      let upper=this.loops.findIndex(loop=>loop.rpm>=rpm)
      if(upper<0)upper=this.loops.length-1
      upper=Math.max(1,upper)
      const low=this.loops[upper-1].rpm,high=this.loops[upper].rpm
      const t=clamp((rpm-low)/(high-low),0,1)
      this.loops.forEach((loop,i)=>{
        const mix=i===upper?t:i===upper-1?1-t:0
        loop.source.playbackRate.setTargetAtTime(clamp(rpm/loop.rpm,.5,2),now,.02)
        loop.gain.gain.setTargetAtTime(Math.sqrt(mix)*(.47+load*.56),now,.018)
      })
    }
  }
}
