// Render the game's own audio graph offline. No microphone, desktop audio, or speakers.
import {Sound} from '../../src/audio/sound.js'
import {Race} from '../../src/sim/race.js'
import {LENGTH,under} from '../../src/sim/track.js'

// Run transitions inside a single graph. A fresh context per check would
// miss stale automation, parked motors and delayed notes from prior scenes.
export async function checkTransitions(rate=48000,fallback=false){
  const ctx=new OfflineAudioContext(2,rate*7,rate)
  if(fallback)Object.defineProperty(ctx,'audioWorklet',{value:undefined})
  const audio=new Sound()
  const race=new Race({grid:2})
  const b=race.me
  const silent={engineVolume:0,rivalVolume:0,ambientVolume:0,cueVolume:0}
  const solo=k=>audio.volume(.35,{...silent,[k]:100})
  const events=[]
  const at=(time,action)=>events.push(ctx.suspend(time).then(()=>{
    try{action()}finally{ctx.resume()}
  }))
  audio.volume(.35,silent)
  await audio.init(ctx)
  Object.assign(b,{s:under,gear:5,rpm:13300,v:69,gas:1,curb:true,hit:.27})
  const pack=race.all
  const rival=pack[1]
  Object.assign(rival,{s:b.s+LENGTH,d:2.1,v:89,rpm:14400,gas:1})
  race.all=[b,rival]
  const run=()=>audio.update(race,0,ctx.currentTime)
  run();audio.start(0)
  at(.25,()=>solo('engineVolume'))
  at(.6,()=>audio.mute())
  at(.63,run)
  at(1,()=>solo('ambientVolume'))
  at(1.4,()=>solo('rivalVolume'))
  at(1.85,()=>{rival.d=-2.1;rival.s=b.s-LENGTH;run()})
  at(2.3,()=>{rival.s+=120;run()})
  at(2.6,()=>{solo('cueVolume');audio.finish()})
  at(2.72,()=>audio.mute())
  at(3.5,()=>{audio.volume(.35,silent);run()})
  at(3.6,()=>{b.gear=4;b.hit=.47;run();audio.push()})
  at(4.1,()=>{solo('engineVolume');run()})
  at(4.4,()=>audio.volume(0))
  at(4.43,()=>audio.volume(.35))
  at(4.8,()=>audio.volume(0))
  at(5,()=>{run();audio.start(0)})
  at(5.3,()=>{
    race.all=pack
    Object.assign(b,{gear:6,rpm:14300,v:88,gas:1,push:1,off:true,curb:false})
    for(const o of pack.slice(1))Object.assign(o,{s:under+o.id*.39-2,d:o.id%2?1:-1,rpm:13200+o.id*57,v:68-o.id,gas:1})
    audio.volume(1,{engineVolume:100,rivalVolume:100,ambientVolume:100,cueVolume:100})
    run();audio.start(0);audio.push()
  })
  at(5.52,()=>{audio.finish({hit:true,center:true,streak:5});audio.ready()})
  at(6.5,()=>audio.mute())
  const buffer=await ctx.startRendering()
  await Promise.all(events)
  const measure=(from,to,channels=[0,1])=>{
    let power=0,peak=0,n=0
    for(const ch of channels){
      const data=buffer.getChannelData(ch)
      for(let i=Math.round(rate*from);i<Math.round(rate*to);i++){
        const v=data[i]
        if(!Number.isFinite(v))throw Error('Non-finite mixer output')
        power+=v*v;peak=Math.max(peak,Math.abs(v));n++
      }
    }
    return {rms:Math.sqrt(power/n),peak}
  }
  const side=(from,to)=>[0,1].map(ch=>measure(from,to,[ch]).rms)
  return {
    rate,mode:audio.motor.node?'worklet':'samples',peak:measure(0,7).peak,
    active:[[.38,.58],[.8,.98],[1.2,1.37],[2.62,2.72],[4.24,4.39],[4.6,4.78],[5.7,6.4]].map(w=>measure(...w).rms),
    silent:[[0,.24],[2.46,2.58],[2.86,3.48],[3.65,4],[4.94,5.28],[6.68,7]].map(w=>measure(...w).peak),
    right:side(1.56,1.83),left:side(2.06,2.28)
  }
}

export async function checkAudio(){
  const rate=48000,ctx=new OfflineAudioContext(2,rate*6,rate)
  const audio=new Sound()
  audio.volume(.35)
  await audio.init(ctx)
  const race=new Race()
  const b=race.me
  audio.update(race,0,0)
  audio.start(0)
  const at=(t,action)=>ctx.suspend(t).then(()=>{action();return ctx.resume()})
  const cues=[
    at(1,()=>{
      Object.assign(b,{gas:1,v:71,rpm:13600,gear:5,push:2.4})
      audio.update(race,1,1);audio.ready();audio.push()
    }),
    at(2,()=>{audio.update(race,0,2);audio.gate({center:true,hit:true,streak:6})}),
    at(2.5,()=>audio.mute()),
    at(3.6,()=>{audio.volume(1);audio.finish()}),
    at(4.9,()=>{audio.volume(0);audio.update(race,0,4.9)}),
    at(5.5,()=>audio.start(0))
  ]
  const buffer=await ctx.startRendering()
  await Promise.all(cues)
  let peak=0
  const window=(start,end)=>{
    let energy=0,count=0
    for(let ch=0;ch<2;ch++){
      const data=buffer.getChannelData(ch)
      for(let i=Math.round(start*rate);i<end*rate;i++){
        const v=data[i]
        if(!Number.isFinite(v))throw Error('Invalid audio sample')
        peak=Math.max(peak,Math.abs(v))
        energy+=v*v;count++
      }
    }
    return Math.sqrt(energy/count)
  }
  const start=window(0,1),push=window(1,2),gate=window(2,2.5),muted=window(3,3.5)
  const finish=window(3.6,4.9),zero=window(5.4,6)
  return {start,push,gate,muted,finish,zero,peak}
}
