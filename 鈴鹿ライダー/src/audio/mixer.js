import {clamp} from '../sim/track.js'

export const mixDefaults={volume:35,engineVolume:85,rivalVolume:70,ambientVolume:75,cueVolume:75,musicVolume:35}
const channels=Object.keys(mixDefaults).filter(k=>k!=='volume')
const levelOf=(mix,k)=>mix[k]/(k==='musicVolume'?100:mixDefaults[k])

// Finish the fade at exactly zero, even if a slider changes direction mid-fade.
export function fade(param,value,time){
  param.cancelScheduledValues(time)
  param.setTargetAtTime(value,time,.009)
  param.setValueAtTime(value,time+.075)
}

export function gain(ctx,parent,value=0){
  const node=ctx.createGain()
  node.gain.value=value
  node.connect(parent)
  return node
}

// The compressor can still pass short peaks when the pack, impacts and a
// chime coincide. Leave normal signals linear and round off the top smoothly.
function ceiling(ctx){
  const limiter=ctx.createWaveShaper()
  const curve=new Float32Array(4097)
  for(let i=0;i<curve.length;i++){
    const x=4*i/(curve.length-1)-2
    const excess=Math.abs(x)-.56
    curve[i]=excess<=0?x:Math.sign(x)*(.56+.28*Math.tanh(excess/.28))
  }
  limiter.curve=curve
  limiter.oversample='2x'
  limiter.connect(ctx.destination)
  return limiter
}

export class Mixer {
  constructor(ctx,level,mix){
    this.ctx=ctx
    this.output=ceiling(ctx)
    const comp=ctx.createDynamicsCompressor()
    comp.threshold.value=-16;comp.knee.value=10
    comp.ratio.value=5;comp.attack.value=.005;comp.release.value=.18
    // The curve spans ±2, so scale by 1/2 before entering its ±1 domain.
    comp.connect(gain(ctx,this.output,.5))
    this.master=gain(ctx,comp,level)
    this.buses=Object.fromEntries(channels.map(k=>[k,gain(ctx,this.master,levelOf(mix,k))]))
  }
  set(level,mix){
    const t=this.ctx.currentTime
    fade(this.master.gain,level,t)
    for(const k of channels)fade(this.buses[k].gain,levelOf(mix,k),t)
  }
}

export function levels(mix){
  return Object.fromEntries(channels.map(k=>[k,clamp(mix[k]??mixDefaults[k],0,100)]))
}
