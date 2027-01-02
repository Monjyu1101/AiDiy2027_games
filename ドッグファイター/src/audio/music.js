import {fadeTo,gain} from './mixer.js'

const files={menu:'hangar',battle:'skyline',ace:'breaklight'}
const levels={menu:.85,battle:.59,ace:.71}
export const musicLevel=(mode,volume)=>levels[mode]*Math.pow(volume/10,1.1)

// 連続迎撃では、最初の隊長機が来てから出撃が終わるまで決戦曲を保つ。
export function sortieMusic(sim) {
  const finale=sim.mode==='campaign'&&sim.mission.id==='04'
  return finale||sim.mode==='ace'||(sim.mode==='rush'&&sim.wave>=3)?'ace':'battle'
}

// Keep at most one media element per song. Changing the src on an audible
// element would cut the waveform mid-sample on every sortie and return.
export class Music {
  constructor(ctx,bus) {
    this.ctx=ctx
    this.bus=bus
    this.tracks=new Map()
    this.current=null
    this.suspended=false
    this.volume=0
  }
  load(mode) {
    const audio=new Audio()
    audio.loop=true
    audio.preload='auto'
    const fader=gain(this.ctx,this.bus,0),volume=fader.gain
    const source=this.ctx.createMediaElementSource(audio)
    source.connect(fader)
    const track={audio,mode,volume,source,timer:null}
    audio.addEventListener('playing',()=>{
      if(track===this.current&&!this.suspended&&this.volume) {
        fadeTo(volume,musicLevel(mode,this.volume),this.ctx.currentTime,.23)
      }
    })
    audio.addEventListener('error',()=>console.warn('音楽を再生できません',files[mode]))
    audio.src=new URL('../../assets/audio/'+files[mode]+'.ogg',import.meta.url).href
    this.tracks.set(mode,track)
    return track
  }
  select(mode) {
    const next=this.tracks.get(mode)||this.load(mode)
    if(this.current&&next!==this.current)this.retire(this.current,true)
    this.current=next
    this.play()
  }
  retire(track,rewind=false) {
    clearTimeout(track.timer)
    const {audio,volume}=track
    const finish=()=>{
      audio.pause()
      if(rewind&&audio.readyState)audio.currentTime=0
      track.timer=null
    }
    if(this.suspended||audio.paused) {
      fadeTo(volume,0,this.ctx.currentTime,0)
      finish()
    } else {
      fadeTo(volume,0,this.ctx.currentTime,rewind?.25:.04)
      track.timer=setTimeout(finish,rewind?300:80)
    }
  }
  play() {
    const track=this.current
    if(!track||this.suspended||!this.volume||track.audio.error)return
    if(track.timer!==null) {
      clearTimeout(track.timer)
      track.timer=null
      fadeTo(track.volume,musicLevel(track.mode,this.volume),this.ctx.currentTime,.12)
    }
    if(track.audio.paused)track.audio.play().catch(()=>{})
  }
  setVolume(volume) {
    if(this.volume===volume)return
    this.volume=volume
    const track=this.current
    if(!track)return
    if(!volume) {
      for(const item of this.tracks.values())this.retire(item,item!==track)
    } else if(!this.suspended) {
      this.play()
      if(track.audio.readyState>=2)fadeTo(track.volume,musicLevel(track.mode,volume),this.ctx.currentTime,.045)
    }
  }
  suspend(yes) {
    this.suspended=yes
    if(yes) {
      for(const item of this.tracks.values())this.retire(item,item!==this.current)
    } else this.play()
  }
}
