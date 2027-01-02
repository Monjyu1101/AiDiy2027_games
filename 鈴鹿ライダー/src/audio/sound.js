import {clamp,delta,under} from '../sim/track.js'
import {Ambience,noiseBank} from './ambience.js'
import {Powertrain,runningRpm} from './powertrain.js'
import {RivalSound} from './rival-sound.js'
import {Cues} from './cues.js'
import {LoopMusic,prepareMusic} from './music.js'
import {Preview} from './preview.js'
import {Mixer,fade,gain,levels,mixDefaults} from './mixer.js'

export {mixDefaults}

export class Sound {
  constructor(){
    this.ctx=null
    this.level=mixDefaults.volume/100
    this.mix=levels(mixDefaults)
    this.prevGear=0
    this.prevHit=0
  }
  async init(offline=null){
    if(this.ctx){
      if(this.ctx.state==='suspended'&&!this.offline)await this.ctx.resume()
      return
    }
    const ctx=this.ctx=offline||new AudioContext({latencyHint:'interactive'})
    this.offline=!!offline
    this.mixer=new Mixer(ctx,this.level,this.mix)
    if(!offline){
      this.music=new LoopMusic(ctx,this.mixer.buses.musicVolume)
      this.roadMusic=new LoopMusic(ctx,this.mixer.buses.musicVolume,'race')
    }
    const {engineVolume:bike,rivalVolume:pack,ambientVolume:air,cueVolume:cues}=this.mixer.buses
    this.cues=new Cues(ctx,cues,bike)
    const engine=this.engine=gain(ctx,bike)
    const helmet=this.helmet=ctx.createBiquadFilter()
    helmet.type='lowpass';helmet.frequency.value=Math.min(12500,ctx.sampleRate*.46);helmet.Q.value=-3
    helmet.connect(engine)
    this.motor=new Powertrain(ctx,helmet)
    const noise=noiseBank(ctx)
    this.pack=new RivalSound(ctx,pack,noise(3.793,2.12))
    this.ambience=new Ambience(ctx,air,noise)
    this.echo=[]
    for(const [delay,pan,level] of [[.021,-.79,.15],[.034,.83,.12],[.076,-.27,.065]]){
      const reflection=ctx.createDelay(.2),filter=ctx.createBiquadFilter(),panner=ctx.createStereoPanner()
      reflection.delayTime.value=delay;filter.frequency.value=3900;panner.pan.value=pan
      const g=gain(ctx,bike)
      engine.connect(reflection);reflection.connect(filter);filter.connect(panner);panner.connect(g)
      this.echo.push({g,level})
    }
    if(!offline&&ctx.state==='suspended')await ctx.resume()
    await this.motor.init()
  }
  volume(value,mix){
    this.level=clamp(value,0,1)
    if(mix)this.mix=levels(mix)
    this.mixer?.set(this.level,this.mix)
  }
  prepareRace(){
    if(!this.roadMusic)return
    this.roadMusic.play(false)
    this.roadMusic.track.pause()
    this.roadMusic.track.offset=0
    if(this.level&&this.mix.musicVolume)prepareMusic('race').catch(()=>{})
  }
  score(menu=false,running=false){
    const enabled=this.level>0&&this.mix.musicVolume>0
    this.music?.play(enabled&&menu)
    this.roadMusic?.play(enabled&&running&&!menu)
  }
  click(){this.cues?.click()}
  pass(streak){this.cues?.pass(streak)}
  lap(best){this.cues?.lap(best)}
  ready(){this.cues?.ready()}
  push(){this.cues?.push()}
  start(n){this.cues?.start(n)}
  gate(e){this.cues?.gate(e)}
  finish(lastGate){this.cues?.finish(lastGate)}
  mute(){
    this.sampleRide=null
    this.cues?.stop()
    if(!this.prevGear)return
    const t=this.ctx.currentTime
    fade(this.engine.gain,0,t)
    for(const {g} of this.echo)fade(g.gain,0,t)
    this.ambience.stop()
    this.pack.stop()
    this.motor.stop()
    this.prevGear=this.prevHit=0
  }
  preview(t){
    const sample=this.sampleRide??=new Preview()
    if(sample.advance(t))this.pass(1)
    this.update(sample,0,t)
    return sample.me
  }
  update(race,view,t,preThrottle=0,rate=1){
    if(!this.ctx)return
    const now=this.ctx.currentTime
    const to=(param,value,tau=.034)=>{
      if(!this.prevGear)param.cancelScheduledValues(now)
      param.setTargetAtTime(value,now,tau)
    }
    const b=race.me,helmet=view===1
    const waiting=preThrottle>0&&b.v<1
    const effort=waiting?preThrottle*(.67+.2*Math.sin(t*12)):b.gas
    const rpm=waiting?1750+preThrottle*(5500+1250*Math.sin(t*12)):runningRpm(b)
    // At quarter-speed, lower pitch by one octave. The full two octaves
    // would put most of the engine note below small speakers' range.
    const pitch=Math.sqrt(rate)
    this.motor.update(rpm*pitch,effort,b.brake,b.gear)
    to(this.engine.gain,(b.push>0?.91:.82)*(helmet?.97:1))
    to(this.helmet.frequency,Math.min(helmet?4800:12200,this.ctx.sampleRate*.46))
    const stands=clamp(1-Math.abs(delta(b.s,0))/335,0,1)
    const bridge=clamp(1-Math.abs(delta(b.s,under))/56,0,1)
    this.ambience.update(b,helmet,stands,rate)
    for(const {g,level} of this.echo)to(g.gain,level*(.48+stands*.9+bridge*2.9))
    this.pack.update(race,view,pitch)
    if(this.prevGear&&b.gear!==this.prevGear)this.cues.clack(b.gear>this.prevGear,pitch)
    if(this.prevGear&&b.hit>this.prevHit+.02)this.cues.hit(b,pitch)
    this.prevGear=b.gear;this.prevHit=b.hit
  }
}
