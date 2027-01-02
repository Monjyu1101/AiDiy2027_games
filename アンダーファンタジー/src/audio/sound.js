import {RATE,FX,readBank,effectKey} from './effects.js'
import {clamp,stream} from '../math.js'

export function sceneOf(a) {
  const page=a.page,g=a.game
  if(!g)return 'title'
  if(page==='ending')return 'dawn'
  if(page==='shop')return 'shop'
  const area=g.map.land.id
  if(!g.arena)return area
  return area==='luna'?'starweave':'boss'
}

function bus(ctx,next,volume=1) {
  const node=ctx.createGain()
  node.gain.value=volume
  node.connect(next)
  return node
}
function slide(param,value,t,speed=.042) {
  param.cancelScheduledValues(t)
  param.setTargetAtTime(value,t,speed)
}

// The same graph is used for normal playback and offline renders.
export class Mixer {
  constructor(ctx,pcm,settings) {
    this.ctx=ctx
    this.options=settings
    this.bank={}
    this.played={}
    this.last={}
    this.coin=0
    this.rand=stream(9168)
    for(const [name,a] of Object.entries(pcm)) {
      const b=ctx.createBuffer(1,a.length,RATE)
      b.copyToChannel(a,0)
      this.bank[name]=b
    }
    const protect=ctx.createDynamicsCompressor()
    protect.threshold.value=-9
    protect.knee.value=7
    protect.ratio.value=8
    protect.attack.value=.003
    protect.release.value=.216
    protect.connect(ctx.destination)
    this.main=bus(ctx,protect,0)
    this.sfx=bus(ctx,this.main,0)
    this.bgm=bus(ctx,this.main,0)
    this.duck=bus(ctx,this.bgm)
    this.focused=true
    this.marks={}
    this.current=null
    this.loop=null
    this.volume()
  }
  volume(t=this.ctx.currentTime) {
    const p=this.options
    slide(this.main.gain,p.muted||!this.focused?0:p.master/100,t,.029)
    slide(this.sfx.gain,p.effects*.00655,t)
    slide(this.bgm.gain,p.music*.0069,t)
  }
  play(name,t=this.ctx.currentTime,pan=0,scale=1) {
    const b=this.bank[name]
    if(!b)return
    const age=t-(this.last[name]??-123)
    const [gain,delay=.034]=FX[name]
    if(age<delay)return
    this.last[name]=t
    this.played[name]=(this.played[name]||0)+1
    const voice=this.ctx.createBufferSource()
    voice.buffer=b
    let bend=1
    if(name==='coin'){
      this.coin=age>.71?0:(this.coin+1)%6
      bend=2**(([-7,-5,-3,0,2,5][this.coin])/12)
      if(age<.15)scale*=.82
    } else if(['hit','step','cut','back','spit','clink','vanish','land','jump','warn','pico'].includes(name)) {
      bend=.92+this.rand()*.13
    }
    if(name==='victory'||name==='lost'||name==='clear'||name==='star'||name==='arena') {
      const hold=name==='victory'||name==='lost'?1.38:name==='clear'?.99:.55
      slide(this.duck.gain,.455,t,.033)
      this.duck.gain.setTargetAtTime(1,t+hold,.21)
    }
    voice.playbackRate.value=bend
    const level=bus(this.ctx,this.sfx,gain*scale)
    if(pan && this.ctx.createStereoPanner) {
      const p=this.ctx.createStereoPanner()
      p.pan.value=clamp(pan,-.81,.81)
      p.connect(level)
      voice.connect(p)
    }else voice.connect(level)
    voice.start(t)
  }
  music(id,clip,t=this.ctx.currentTime) {
    if(this.current===id || !clip)return
    if(this.loop){
      const last=this.loop
      this.marks[this.current]=(t-last.at+last.offset)%last.buffer.duration
      last.out.gain.cancelAndHoldAtTime(t)
      last.out.gain.linearRampToValueAtTime(0,t+.39)
      last.source.stop(t+.41)
    }
    const previous=this.current
    this.current=id
    const source=this.ctx.createBufferSource()
    source.buffer=clip
    source.loop=true
    const out=bus(this.ctx,this.duck,0)
    source.connect(out)
    out.gain.setValueAtTime(0,t)
    out.gain.linearRampToValueAtTime(id==='starweave'?1.18:1,t+(previous?.43:.67))
    const offset=previous==='shop'?(this.marks[id]||0):0
    this.loop={source,out,buffer:clip,at:t,offset}
    source.start(t,offset)
  }
}
export class Sound {
  constructor(app) {
    this.app=app
    this.cache=new Map()
    this.request=''
    this.enabled=false
    this.lastStep=0
    this.ready=this.setup().catch(e=>{
      console.warn('Audio unavailable',e.message)
      this.enabled=false
    })
  }
  async setup() {
    if(!window.desktop)return
    const ctx=this.context=new AudioContext({latencyHint:'interactive'})
    const pcm=this.pcm=readBank(await window.desktop.effects())
    const mixer=this.mixer=new Mixer(ctx,pcm,this.app.settings)
    mixer.focused=document.hasFocus()||this.app.test
    mixer.volume()
    this.enabled=true
    await this.scene()
  }
  unlock() {
    if(this.context?.state==='suspended')this.context.resume().catch(()=>{})
  }
  focus(on) {
    if(!this.enabled)return
    this.mixer.focused=on
    if(on)this.unlock()
    this.volume()
  }
  volume() {
    if(!this.enabled)return
    this.mixer.options=this.app.settings
    this.mixer.volume()
  }
  async get(key) {
    const record=this.cache.get(key)
    if(record) {
      this.cache.delete(key)
      this.cache.set(key,record)
      return record
    }
    // Decoded stereo is much larger than the packaged Ogg. Only keep the
    // current tune and likely transitions (map, guardian, shop) resident.
    const job=window.desktop.music(key).then(bytes=>this.context.decodeAudioData(bytes))
    this.cache.set(key,job)
    if(this.cache.size>4)this.cache.delete(this.cache.keys().next().value)
    return job
  }
  async scene() {
    if(!this.enabled)return
    const id=sceneOf(this.app)
    const t=this.context.currentTime
    slide(this.mixer.bgm.gain,this.app.settings.music*.0069*(['pause','settings','map','guide','keys','lost','atlas','records'].includes(this.app.page)?.6:1),t,.083)
    if(id===this.request)return
    this.request=id
    this.observe?.({track:id})
    try{
      const clip=await this.get(id)
      if(this.request===id)this.mixer.music(id,clip)
    }catch(e) {
      this.cache.delete(id)
      this.request=''
      console.warn('Could not start '+id,e.message)
    }
  }
  play(name,pan=0,scale=1) {
    if(!FX[name])return
    this.observe?.({cue:name,pan,scale})
    if(this.enabled)this.mixer.play(name,this.context.currentTime,pan,scale)
  }
  event(e) {
    const view=this.app.view
    if(e.type==='arena'||e.type==='victory')this.scene()
    const pan=clamp((e.x-view.cx)/7,-1,1)*.63
    this.play(effectKey(e),pan,e.boss?1.14:e.type==='hit'&&e.method==='magic'?.71:1)
  }
  footsteps(h) {
    const step=Math.floor(h.step/Math.PI)
    if(step!==this.lastStep && h.ground>=0 && Math.abs(h.vx)>1 && !h.dash)this.play('step',0,.74)
    this.lastStep=step
  }
}
