import {Race} from '../../src/sim/race.js'
import {Replay} from '../../src/sim/replay.js'
import {drive} from '../../src/sim/pilot.js'
import {Sound,mixDefaults} from '../../src/audio/sound.js'
import {trackside} from '../../src/audio/rival-sound.js'
import {jumpEye} from '../../src/render/camera.js'

// 30 frames per second. Each cut uses the same 120 Hz driving simulation
// and the same interpolated pose for the renderer and in-game audio graph.
const shots=[
  // race seconds, frames, view (3 = jump camera), light, playback speed
  [2,144,0,0],
  [6.8,120,3,0,.5],
  [11.8,99,1,0],
  [21.68,90,2,0],
  [29.5,105,3,0],
  [53.8,81,0,0],
  [56.5,111,3,0,.5],
  [67.24,102,0,0],
  [115.6,123,0,1],
  [149,90,2,1],
  [152,126,1,1],
  [156.9,60,0,1]
]
const timeline=shots.flatMap(([start,frames,view,dusk,speed=1])=>
  Array.from({length:frames},(_,i)=>({time:start+i*speed/30,view,dusk,speed})))

// The film and the A/B audition both use the actual 30 Hz playback path.
async function renderAudio(frames,volume,update){
  const rate=48000,offline=new OfflineAudioContext(2,frames*rate/30,rate)
  const s=new Sound()
  s.volume(volume)
  await s.init(offline)
  update(s,0)
  const controls=Array.from({length:frames-1},(_,i)=>offline.suspend((i+1)/30).then(()=>{
    update(s,i+1)
    return offline.resume()
  }))
  const buffer=await offline.startRendering()
  await Promise.all(controls)
  const pcm=new Int16Array(buffer.length*2)
  for(let c=0;c<2;c++){
    const a=buffer.getChannelData(c)
    for(let i=0;i<a.length;i++){
      if(!Number.isFinite(a[i])||Math.abs(a[i])>=1)throw Error('Invalid or clipped sample')
      pcm[2*i+c]=Math.round(a[i]*32767)
    }
  }
  const bytes=new Uint8Array(pcm.buffer)
  let data=''
  for(let i=0;i<bytes.length;i+=16384)data+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(data)
}

export function soundDemo(view){
  return renderAudio(6*30,mixDefaults.volume/100,(s,i)=>{
    if(i===0)s.start(0)
    if(i<5*30)s.preview(i/30,view)
    else if(i===5*30)s.mute()
  })
}

export function film(world){
  const race=new Race({grid:1,level:1,assist:0,seed:416,mode:0,laps:1})
  const trace=new Replay(race)
  while(!race.done&&race.elapsed<200){
    race.step(drive(race))
    trace.capture(race)
  }
  if(!race.done)throw Error('Incomplete recording')
  let prior=-1
  const canvas=document.createElement('canvas')
  canvas.width=1920;canvas.height=1080
  const ctx=canvas.getContext('2d',{alpha:false})
  function frame(i){
    const {time,view,dusk,speed}=timeline[i]
    if(dusk!==prior){world.configure({view,quality:2,dusk});prior=dusk}
    world.setView(view%3)
    trace.seek(time)
    world.draw(trace,time,speed/30,false,false,false,view===3?'jump':false)
    ctx.drawImage(world.renderer.domElement,0,0,canvas.width,canvas.height)
    return canvas.toDataURL('image/jpeg',.953).split(',')[1]
  }
  function audio(){
    return renderAudio(timeline.length,.48,(s,i)=>{
      const {view,time,speed}=timeline[i]
      if(i&&Math.abs(timeline[i-1].time-time)>.1)s.mute()
      trace.seek(time)
      const listener=view===3?trackside(trace.me,jumpEye(trace.me,trace.bestJump?.side)):trace.me
      s.update(trace,view,time,{listener,rate:speed})
    })
  }
  return {count:timeline.length,frame,audio}
}
