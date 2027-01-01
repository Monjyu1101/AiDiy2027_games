// Render the game's own audio graph offline. No microphone, desktop audio, or speakers.
import {Sound} from '../../src/audio/sound.js'
import {Powertrain} from '../../src/audio/powertrain.js'
import {Race} from '../../src/sim/race.js'
import {LENGTH} from '../../src/sim/track.js'
import {mixMeter} from './mix-meter.js'
import {MenuMusic,prepareMusic} from '../../src/audio/music.js'

function measure(buffer,start=0,end=buffer.duration){
  const rate=buffer.sampleRate
  let peak=0,energy=0,count=0,clipped=0,difference=0
  for(let ch=0;ch<buffer.numberOfChannels;ch++){
    const data=buffer.getChannelData(ch)
    for(let i=Math.round(start*rate);i<Math.round(end*rate);i++){
      const v=data[i]
      if(!Number.isFinite(v))throw Error('Invalid audio sample')
      peak=Math.max(peak,Math.abs(v))
      if(Math.abs(v)>=1)clipped++
      difference+=ch===0?-v*v:v*v
      energy+=v*v;count++
    }
  }
  return {rms:Math.sqrt(energy/count),peak,clipped,balance:energy?difference/energy:0}
}

export async function checkAudio(rate=48000){
  const ctx=new OfflineAudioContext(2,rate*13,rate)
  const audio=new Sound()
  audio.volume(.35)
  await audio.init(ctx)
  const race=new Race()
  const b=race.me
  audio.update(race,0,0)
  audio.start(0)
  const at=(t,action)=>ctx.suspend(t).then(()=>{action();return ctx.resume()})
  const contact=(side,speed,view=1)=>audio.cues.contact({s:21,v:36,contactSide:side,contactSpeed:speed},view,1,1)
  const cues=[
    at(1,()=>{
      Object.assign(b,{gas:1,v:51,rpm:7800,gear:5,push:2.4})
      audio.update(race,1,1);audio.ready();audio.push()
    }),
    at(2,()=>{audio.update(race,0,2);audio.gate({center:true,hit:true,streak:6})}),
    at(2.43,()=>{audio.push();audio.ready();audio.finish()}),
    at(2.5,()=>audio.mute()),
    at(3.6,()=>{audio.volume(1);audio.finish()}),
    at(4.9,()=>{audio.volume(0);audio.update(race,0,4.9)}),
    at(5.5,()=>audio.start(0)),
    at(6,()=>{
      const full={engineVolume:100,rivalVolume:100,ambientVolume:100,cueVolume:100}
      audio.volume(1,full)
      Object.assign(b,{v:65,rpm:8200,gear:6,off:true,drift:.5,push:2})
      for(const o of race.all.slice(1))Object.assign(o,{v:47,s:Math.floor(o.id/3)*5-9,d:(o.id%3-1)*2.2,rpm:7100,gas:1})
      audio.update(race,1,6)
    }),
    at(6.5,()=>{
      b.landing=1;b.hit=.5;b.contactSpeed=10;b.contactSide=-1
      audio.update(race,1,6.5);audio.push();audio.start(0);audio.ready();audio.finish()
    }),
    at(7.3,()=>{
      audio.volume(1,{engineVolume:0,rivalVolume:0,ambientVolume:0,cueVolume:0})
      audio.update(race,1,7.3);audio.start(0)
    }),
    at(8,()=>{
      audio.volume(.35,{engineVolume:0,rivalVolume:0,ambientVolume:75,cueVolume:0})
      Object.assign(b,{off:false,air:1,landing:0,hit:0,v:0})
      b.s=510
      audio.update(race,1,8)
    }),
    at(8.5,()=>{
      b.air=0;b.landing=.85
      audio.update(race,1,8.5)
    }),
    at(9,()=>audio.mute()),
    at(9.45,()=>{audio.volume(.35,{});audio.click()}),
    at(10,()=>contact(-1,3)),
    at(10.5,()=>contact(1,3)),
    at(11,()=>contact(1,3,-1)),
    at(11.5,()=>contact(0,1)),
    at(12.1,()=>contact(0,11))
  ]
  const buffer=await ctx.startRendering()
  await Promise.all(cues)
  const {peak,clipped}=measure(buffer)
  const rms=(start,end)=>measure(buffer,start,end).rms
  const balance=start=>measure(buffer,start,start+.4).balance
  return {rate,worklet:!!audio.motor.node,peak,clipped,
    start:rms(0,1),push:rms(1,2),gate:rms(2,2.43),muted:rms(2.7,3.5),
    finish:rms(3.6,4.9),zero:rms(5.4,6),stress:rms(6.4,7.3),
    busesOff:rms(7.6,8),quiet:rms(8.35,8.49),landing:rms(8.5,8.8),click:rms(9.45,9.7),
    left:balance(10),right:balance(10.5),rear:balance(11),tap:rms(11.5,11.95),crash:rms(12.1,12.55)}
}

// Check real output channels across the lap boundary, then switch from a
// full grid to a solo run without leaving a previous opponent playing.
export async function checkRivals(){
  const rate=48000,ctx=new OfflineAudioContext(2,rate*3,rate),sound=new Sound()
  sound.volume(.5,{engineVolume:0,ambientVolume:0,cueVolume:0})
  await sound.init(ctx)
  const {me,all}=new Race({grid:2,seed:416})
  Object.assign(me,{s:LENGTH-2,v:33})
  for(const o of all.slice(1))Object.assign(o,{s:o.id-1,d:-3,v:33,gas:1,rpm:6200})
  const update=(n,view=0)=>sound.update({me,all:all.slice(0,n)},view,ctx.currentTime)
  const voices=()=>sound.pack.voices.filter(v=>v?.audible).length
  const at=(time,action)=>ctx.suspend(time).then(()=>{action();return ctx.resume()})
  let pack=0
  update(2)
  const changes=[
    at(.5,()=>{all[1].d=3;update(2)}),
    at(1,()=>update(2,-1)),
    at(1.5,()=>{all[1].s=90;update(2)}),
    at(2,()=>{all[1].s=0;update(16);pack=voices()}),
    at(2.5,()=>update(1))
  ]
  const audio=await ctx.startRendering()
  await Promise.all(changes)
  const pan=t=>measure(audio,t+.2,t+.48).balance
  return {left:pan(0),right:pan(.5),rear:pan(1),distant:measure(audio,1.8,2).rms,
    pack,full:measure(audio,2.2,2.5).rms,voices:voices(),solo:measure(audio,2.8,3).rms}
}

// Exercise the actual loop bank even on devices supporting AudioWorklet.
export async function checkFallback(){
  const rate=44100,ctx=new OfflineAudioContext(2,rate*3,rate)
  const motor=new Powertrain(ctx,ctx.destination)
  motor.fallback()
  motor.update(1400,0,0,1)
  const step=ctx.suspend(1.23).then(()=>{
    motor.update(7700,1,0,4)
    return ctx.resume()
  })
  const buffer=await ctx.startRendering()
  await step
  return {...measure(buffer),idle:measure(buffer,.1,1.2).rms,full:measure(buffer,1.5,3).rms}
}

// A known single-sample overload on the left and 1,024 missing frames on
// the right exercise the meter independently of any musical content.
export async function checkMeter(){
  const rate=48000,ctx=new OfflineAudioContext(2,rate,rate)
  const tap=await mixMeter(ctx)
  const src=ctx.createBufferSource()
  src.buffer=ctx.createBuffer(2,rate,rate)
  src.buffer.getChannelData(0).fill(.25)[321]=1.125
  src.buffer.getChannelData(1).fill(-.5).fill(0,4096,5120)
  const reading=new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('No continuous meter readings')),5000)
    tap.port.onmessage=({data})=>{
      if(data.frames>=rate*.85){clearTimeout(timeout);resolve(data)}
    }
  })
  src.connect(tap);src.connect(ctx.destination);src.start()
  const [state,buffer]=await Promise.all([reading,ctx.startRendering()])
  return {...state,output:measure(buffer).peak}
}

// Start and cancel before a decoded source can be attached, then cross the
// end of the native 48 kHz loop on a 44.1 kHz output device.
export async function checkMusic(){
  const rate=44100,ctx=new OfflineAudioContext(2,rate*2,rate)
  const music=new MenuMusic(ctx,ctx.destination)
  const pending=music.play(true)
  music.play(false)
  await pending
  const track=music.track,cancelled=track.paused
  const master=await prepareMusic()
  track.offset=master.duration-1
  await music.play(true)
  const source=track.source
  music.play(false)
  await music.play(true)
  const same=source===track.source&&source?.buffer===master
  const output=await ctx.startRendering()
  const l=output.getChannelData(0),r=output.getChannelData(1)
  const seam=Math.max(Math.abs(l[rate]-l[rate-1]),Math.abs(r[rate]-r[rate-1]))
  return {cancelled,same,rate:master.sampleRate,length:master.length,channels:master.numberOfChannels,
    before:measure(output,.75,.99).rms,after:measure(output,1.01,1.25).rms,seam,position:track.currentTime}
}
