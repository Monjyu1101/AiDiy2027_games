// Start decoding while the forest and car are being built. Keep the
// 48 kHz master at its native rate even on high-rate output devices.
let prepared
export function prepareMusic(){
  if(!globalThis.desktop?.menuTrack)return
  if(!prepared)prepared=globalThis.desktop.menuTrack()
    .then(bytes=>new OfflineAudioContext(2,1,48000).decodeAudioData(bytes))
    .catch(error=>{prepared=null;throw error})
  return prepared
}

// Let the audio clock play through long frames without waiting for a
// streaming media decoder. Stopping retains the position on the loop.
class MenuLoop {
  constructor(ctx,destination){
    this.ctx=ctx
    this.destination=destination
    this.offset=0
    this.requested=false
  }
  get paused(){return !this.source}
  get currentTime(){
    return this.paused?this.offset:(this.ctx.currentTime-this.started+this.offset)%this.source.buffer.duration
  }
  async play(){
    this.requested=true
    const buffer=await prepareMusic()
    if(!this.requested||this.source)return
    const source=this.ctx.createBufferSource()
    source.buffer=buffer
    source.loop=true
    source.connect(this.destination)
    this.started=this.ctx.currentTime
    source.start(this.started,this.offset)
    this.source=source
  }
  pause(){
    this.requested=false
    if(!this.source)return
    this.offset=this.currentTime
    this.source.stop()
    this.source.disconnect()
    this.source=null
  }
}

// Both playback paths feed the same volume controls and final limiter.
export class MenuMusic {
  constructor(ctx,destination){
    this.ctx=ctx
    this.destination=destination
    this.playing=false
  }
  play(active){
    if(active===this.playing)return
    this.playing=active
    clearTimeout(this.stopTimer)
    const c=this.ctx
    if(!this.track){
      this.fade=c.createGain()
      this.fade.gain.value=0
      this.fade.connect(this.destination)
      if(globalThis.desktop?.menuTrack)this.track=new MenuLoop(c,this.fade)
      else{
        const track=this.track=new Audio()
        track.loop=true
        track.src=new URL('../../assets/audio/asahi.ogg',import.meta.url).href
        c.createMediaElementSource(track).connect(this.fade)
      }
    }
    if(active){
      return this.track.play().then(()=>{
        if(this.playing)this.fade.gain.setTargetAtTime(.48,c.currentTime,.24)
      }).catch(error=>{
        if(error.name==='NotAllowedError'){
          this.waiting=true
          return
        }
        if(error.name!=='AbortError'){
          this.error=error
          console.warn('Menu music:',error.message)
        }
      })
    }else{
      this.fade.gain.setTargetAtTime(0,c.currentTime,.042)
      if(this.track.paused)this.track.pause()
      else this.stopTimer=setTimeout(()=>this.track.pause(),400)
    }
  }
  resume(){
    if(!this.waiting||!this.playing)return
    this.waiting=false
    this.playing=false
    this.play(true)
  }
}
