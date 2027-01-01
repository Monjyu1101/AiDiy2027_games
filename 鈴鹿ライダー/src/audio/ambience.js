import {clamp,random} from '../sim/track.js'
import {fade,gain} from './mixer.js'

// Different loop lengths keep wind, tyre noise and passing traffic from
// rising together. A single fixed-rate stereo buffer serves all three.
export function noiseBank(ctx){
  const rate=48000,rng=random(1989)
  const noise=ctx.createBuffer(2,rate*5,rate)
  for(let channel=0;channel<2;channel++){
    const samples=noise.getChannelData(channel)
    for(let i=0;i<samples.length;i++)samples[i]=rng()*2-1
  }
  return (end,offset)=>{
    const source=ctx.createBufferSource()
    source.buffer=noise
    source.loop=true
    source.loopEnd=end
    source.start(0,offset)
    return source
  }
}

export function roadLevels(b,helmet){
  const speed=b.v/82,rolling=clamp(b.v/14,0,1)
  const tow=clamp(b.slip||0,0,1)
  const lean=clamp((Math.abs(b.lean||0)-.53)/.48,0,1)
  const slide=clamp((Math.abs(b.side||0)-.6)/4.4,0,1)
  const stress=clamp(lean*.64+slide*.54+b.brake*.74,0,1)
  return {
    wind:(b.push>0?1.02:.62)*speed**1.57*(helmet?1.14:1)*(1-.36*tow),
    airHz:(265+b.v*14)*(1-.18*tow),
    road:(.21*speed+(b.curb?.38:0)+(b.off?.35:0))*rolling,
    grit:(b.off?.5:b.curb?.18:.019+.035*b.brake)*rolling,
    scrub:b.off||b.curb?0:.21*stress**1.5*clamp(b.v/26,0,1),
    tyreHz:860+490*stress+5*b.v,
    rumble:b.curb?.27*rolling:0,
    side:b.curb||b.off?Math.sign(b.d)*.34:0
  }
}

export class Ambience {
  constructor(ctx,destination,noise){
    this.ctx=ctx
    this.bus=gain(ctx,destination)
    const wind=noise(5,0),tyres=noise(4.137,1.31)
    this.pan=ctx.createStereoPanner()
    this.pan.connect(this.bus)
    const layer=(source,hz,q,parent=this.bus,type='bandpass')=>{
      const f=ctx.createBiquadFilter()
      f.type=type;f.frequency.value=hz;f.Q.value=q
      const amp=gain(ctx,parent)
      source.connect(f);f.connect(amp)
      return {frequency:f.frequency,level:amp.gain}
    }
    this.wind=layer(wind,300,.15,this.bus,'lowpass')
    this.crowd=layer(wind,690,1.12)
    this.road=layer(tyres,98,1.06,this.pan)
    this.grit=layer(tyres,1700,1.16,this.pan)
    this.scrub=layer(tyres,1250,2.1)
    // Modulate road noise at audio rate. Sampling the same 1.31 m strip
    // pattern once per frame aliases at racing speeds on slower displays.
    this.strip=ctx.createOscillator()
    this.depth=gain(ctx,this.road.level)
    this.strip.connect(this.depth)
    this.strip.start()
  }
  stop(){
    fade(this.bus.gain,0,this.ctx.currentTime)
    this.active=false
  }
  update(b,helmet,stands,rate){
    const now=this.ctx.currentTime,levels=roadLevels(b,helmet)
    const to=(param,value,tau=.034)=>{
      if(!this.active)param.setValueAtTime(value,now)
      else param.setTargetAtTime(value,now,tau)
    }
    to(this.wind.level,levels.wind)
    to(this.wind.frequency,levels.airHz*Math.sqrt(rate))
    to(this.road.level,levels.road,.012)
    to(this.strip.frequency,b.v*rate/1.31,.012)
    to(this.depth.gain,levels.rumble,.012)
    to(this.pan.pan,levels.side)
    to(this.grit.level,levels.grit)
    to(this.scrub.level,levels.scrub,.024)
    to(this.scrub.frequency,levels.tyreHz*Math.sqrt(rate))
    to(this.crowd.level,.073*stands)
    if(!this.active)fade(this.bus.gain,1,now)
    this.active=true
  }
}
