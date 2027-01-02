import {Mixer} from '../../src/audio/sound.js'
import {TRACKS,FX} from '../../src/audio/effects.js'
import {settings} from '../../src/profile.js'
import {clamp} from '../../src/math.js'

const rms=(p)=>Math.sqrt(p.reduce((sum,x)=>sum+x*x,0)/p.length)
function serialize(buffer) {
  const left=buffer.getChannelData(0),right=buffer.getChannelData(1)
  let peak=0,sum=0,clipped=0,difference=0
  const wave=new Int16Array(buffer.length*2)
  for(let i=0;i<buffer.length;i++) {
    const l=left[i],r=right[i]
    peak=Math.max(peak,Math.abs(l),Math.abs(r))
    difference+=Math.abs(l-r)
    if(Math.abs(l)>=.9999 || Math.abs(r)>=.9999)clipped++
    sum+=l*l+r*r
    wave[i*2]=Math.round(clamp(l,-1,1)*32767)
    wave[i*2+1]=Math.round(clamp(r,-1,1)*32767)
  }
  const bytes=new Uint8Array(wave.buffer)
  let binary=''
  for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return {peak,rms:Math.sqrt(sum/wave.length),stereo:difference/buffer.length,clipped,data:btoa(binary)}
}
export async function mix(audio,events,seconds,opts={}) {
  await audio.ready
  const ctx=new OfflineAudioContext(2,Math.round(48000*seconds),48000)
  const bus=new Mixer(ctx,audio.pcm,settings(opts))
  const songs={}
  for(const {track} of events)if(track&&!songs[track])songs[track]=await audio.get(track)
  for(const e of events) {
    if(e.cue)bus.play(e.cue,e.t,e.pan,e.scale)
    if(e.track)bus.music(e.track,songs[e.track],e.t)
    if(e.volume!=null) {
      bus.options.master=e.volume
      bus.volume(e.t)
    }
  }
  const buf=await ctx.startRendering()
  return {...serialize(buf),played:bus.played}
}
export async function checkAudio(app) {
  const a=app.audio
  await a.ready
  const clips={}
  if(!a.enabled)throw Error('Failed to open Web Audio')
  for(const id of TRACKS){
    const b=await a.get(id)
    if(b.duration<28||b.numberOfChannels!==2)throw Error(id)
    const v=b.getChannelData(0)
    const level=rms(v)
    if(!(level>.05 && level<.29))throw Error('track '+id+' '+level)
    clips[id]={length:+b.duration.toFixed(3),rms:+level.toFixed(3)}
  }
  for(const key in FX)if(!(rms(a.pcm[key])>.012))throw Error('Empty sound '+key)
  const timeline=[[0,'dew'],[1.15,'coin'],[1.34,'coin'],[1.51,'coin'],[1.64,'cut'],
    [1.75,'hit'],[1.95,'back'],[2.01,'hit'],[2.02,'scatter'],[2.06,'vanish'],[2.37,'coin'],
    [2.46,'coin'],[2.54,'coin'],[2.685,'coin'],[2.79,'coin'],[3.36,'open'],[3.36,'shop'],
    [4.65,'buy'],[5.86,'cancel'],[5.86,'dew'],[6.41,'jump'],[6.95,'wing'],
    [7.41,'magic'],[7.59,'hit'],[8.26,'land'],[8.76,'star'],[8.9,'starweave']]
  const events=timeline.map(([t,name])=>TRACKS.includes(name)?{t,track:name}:{t,cue:name})
  events.push({t:10.1,volume:0})
  const result=await mix(a,events,10.7)
  const silent=await mix(a,events.slice(0,3),1.5,{muted:true})
  if(silent.peak!==0)throw Error('mute test failed')
  return {clips,cues:Object.keys(a.pcm).length,...result}
}
