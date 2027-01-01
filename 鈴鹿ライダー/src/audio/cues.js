import {random} from '../sim/track.js'
import {fade,gain} from './mixer.js'

// Short one-shots. Pre-render mechanical sounds once and reuse their buffers.
export function mechanical(ctx){
  const rng=random(7106),rate=ctx.sampleRate
  const samples=(seconds,voice)=>{
    const wave=ctx.createBuffer(1,Math.ceil(seconds*rate),rate)
    const data=wave.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=voice(i/rate,rng()*2-1)
    return wave
  }
  const burst=(t,d)=>t<0?0:Math.min(1,t*1600)*Math.exp(-t/d)
  const clack=samples(.2,(t,x)=>{
    const first=.58*Math.sin(t*2150)+.36*Math.sin(t*4818)+x*.44
    const second=.42*Math.sin(t*997)+x*.6
    return first*burst(t,.012)+second*burst(t-.027,.023)
  })
  const hit=samples(.36,(t,x)=>{
    const body=Math.sin(2*Math.PI*(t*55+2.4*(1-Math.exp(-60*t))))
    return body*burst(t,.068)*.85+x*(burst(t,.018)+.24*burst(t-.058,.065))
  })
  const boost=samples(.8,(t,x)=>x*burst(t,.19)*Math.min(1,t*30))
  return {clack,hit,boost}
}

export class Cues {
  constructor(ctx,destination,engine){
    this.ctx=ctx
    this.destination=destination
    this.engine=engine
    this.sounds=mechanical(ctx)
  }
  // Give each scene its own return, including the echo. Notes scheduled
  // for later in a fanfare cannot leak through when a new scene starts.
  get output(){
    if(!this.bus){
      this.bus=gain(this.ctx,this.destination,1)
      this.echo=this.ctx.createDelay(.2)
      this.echo.delayTime.value=.118
      this.echo.connect(gain(this.ctx,this.bus,.092))
    }
    return this.bus
  }
  stop(){
    for(const node of [this.bus,this.shiftBus])if(node)fade(node.gain,0,this.ctx.currentTime)
    this.bus=this.shiftBus=this.echo=null
    this.nextPass=0
  }
  clack(up,pitch){
    this.shiftBus??=gain(this.ctx,this.engine,1)
    this.sample('clack',.235,(up?1.06:.87)*pitch,this.shiftBus)
  }
  hit(bike,pitch){
    const level=.21+.26*Math.min(1,bike.v/55)
    this.sample('hit',level,(bike.off?.88:1.04)*pitch)
  }
  sample(which,level,rate=1,output=this.output){
    const c=this.ctx,player=c.createBufferSource(),gain=c.createGain()
    gain.gain.value=level;player.buffer=this.sounds[which]
    player.playbackRate.value=rate
    player.connect(gain);gain.connect(output);player.start()
  }
  note(frequency,duration,level,type='sine',delay=0,end=frequency){
    const c=this.ctx,o=c.createOscillator(),g=c.createGain(),t=c.currentTime+delay
    o.connect(g);g.connect(this.output);g.connect(this.echo)
    o.type=type
    o.frequency.setValueAtTime(frequency,t)
    if(end!==frequency)o.frequency.exponentialRampToValueAtTime(end,t+duration*.79)
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(level,t+.004)
    g.gain.exponentialRampToValueAtTime(.0001,t+duration)
    g.gain.linearRampToValueAtTime(0,t+duration+.015)
    o.start(t);o.stop(t+duration+.02)
  }
  chime(f,level,delay=0){
    this.note(f,.37,level,'sine',delay)
    this.note(f*2.007,.155,level*.31,'sine',delay)
    this.note(f*.5,.26,level*.52,'triangle',delay)
  }
  click(){
    if(this.ctx.currentTime<(this.nextClick||0))return
    this.nextClick=this.ctx.currentTime+.055
    this.note(790,.062,.115,'triangle',0,536)
    this.note(262,.06,.17,'sine',0,137)
  }
  pass(streak){
    if(this.ctx.currentTime<(this.nextPass||0))return
    this.nextPass=this.ctx.currentTime+.49
    this.chime([440,554,659,830,880][Math.min(4,Math.max(0,streak-1))],.115)
  }
  lap(best){
    this.chime(523,.12)
    if(best){
      this.chime(784,.135,.105)
      this.chime(1047,.15,.21)
    }
  }
  ready(){this.chime(659,.11);this.chime(988,.15,.105)}
  push(){
    const t=this.ctx.currentTime,filter=this.ctx.createBiquadFilter()
    filter.type='bandpass';filter.Q.value=1.25;filter.connect(this.output)
    filter.frequency.setValueAtTime(280,t)
    filter.frequency.exponentialRampToValueAtTime(Math.min(5200,this.ctx.sampleRate*.46),t+.35)
    this.sample('boost',1.1,1,filter)
    this.note(126,.35,.22,'triangle',0,42)
    this.note(330,.29,.1,'sine',0,990)
  }
  start(n){
    if(n){
      this.note(622,.27,.19,'triangle')
      this.note(155,.18,.2,'sine',0,93)
    }else{
      this.note(933,.52,.23,'triangle')
      this.note(1398,.34,.091)
      this.note(186,.42,.23,'sine',0,46)
    }
  }
  gate(e){
    if(!e.hit){
      this.note(262,.245,.14,'triangle',0,113)
      this.note(140,.28,.128,'sine',0,74)
      return
    }
    const tones=[440,494,554,659,740,880,988,1109,1319]
    const f=tones[Math.min(e.streak-1,tones.length-1)]
    this.chime(f,.158)
    if(e.center)this.chime(f*1.5,.115,.081)
  }
  finish(lastGate){
    const delay=lastGate?.3:0
    if(lastGate)this.gate(lastGate)
    for(const [i,f] of [330,494,659,740,988].entries())this.chime(f,.215,delay+i*.103)
    for(const f of [165,247,392,494])this.note(f,1.13,.085,'triangle',delay+.415)
    this.note(119,.6,.28,'sine',delay+.415,47)
  }
}
