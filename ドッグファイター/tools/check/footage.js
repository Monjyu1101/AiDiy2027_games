// A deterministic in-engine showreel for development. Game simulation,
// renderer, camera modes, HUD and sound events are the same as in play.
import {normalizeInput} from '../../src/sim/battle.js'
import {DEFAULTS} from '../../src/profile.js'
import {Sound} from '../../src/audio/sound.js'
import {Mixer,gain} from '../../src/audio/mixer.js'
import {musicLevel} from '../../src/audio/music.js'

const fps=30
const scenes=[
  {id:'burner',frames:132,config:{mode:'flight',stage:1,sky:1,paint:0},clean:true},
  {id:'strait',frames:252,config:{mode:'campaign',stage:0,difficulty:1,paint:0}},
  {id:'squall',frames:204,skip:4.7,eye:1,config:{mode:'campaign',stage:2,paint:1}},
  {id:'race',frames:144,config:{mode:'trial',sky:3,paint:2}},
  {id:'ace',frames:186,config:{mode:'campaign',stage:3,paint:0}},
  {id:'break',frames:114,eye:2,config:{mode:'flight',stage:0,sky:0,paint:0},clean:true}
]
const length=scenes.reduce((n,s)=>n+s.frames,0)
const u8ToB64=bytes=>{
  let raw=''
  for(let j=0;j<bytes.length;j+=8192)raw+=String.fromCharCode(...bytes.subarray(j,j+8192))
  return btoa(raw)
}
function pilot(s,part) {
  const t=s.time,e=s.target
  if(part.id==='burner')return {throttle:1,roll:t>2.49&&t<3.47?-.46:0,pitch:t>3.01?.19:0}
  if(part.id==='break')return {throttle:t>.41?.83:0,flare:t>.91&&t<1.11,roll:t>1.22&&t<2.52?.55:0,pitch:t>2.46?.27:0}
  if(part.id==='race')return {throttle:1,roll:t>3.39?-.46:0,pitch:t>3.91?-.08:0}
  if(part.id==='squall')return {
    follow:t>1.87,gun:t>5.87&&t<7.1||t>9.6&&t<10.8,
    missile:s.locked&&!e?.tracked&&t>6,
    flare:!!s.incoming&&s.incoming.distance<1090&&!s.player.flareWait,
    throttle:t<2.28?1:t>4&&t<5.64?-1:0
  }
  const ace=part.id==='ace'
  return {
    follow:t>1.06,throttle:t<1.94?1:t>4.1&&e?.range<761?-.88:0,
    gun:(!ace&&t>1.71&&t<3.54)||e?.range<890&&s.gunReady,
    missile:t>(ace?1.62:3.28)&&s.locked&&!e?.tracked,
    flare:!!s.incoming&&s.incoming.distance<1040&&!s.player.flareWait
  }
}

export function preview(app,width=1600,height=900) {
  const scene=document.createElement('canvas')
  scene.width=width
  scene.height=height
  const ctx=scene.getContext('2d',{alpha:false})
  const dt=1/fps
  Object.assign(app.settings,DEFAULTS,{quality:3,caption:0,hints:0})
  const d=app.director
  const log=[]
  let part=null,i=0,k=-1,number=0,offline=null
  function reset(sound=null) {
    part=null;i=0;k=-1;number=0;offline=sound
    app.home()
    app.sound.mute=true
  }
  function begin() {
    part=scenes[++k]
    i=0
    app.start({difficulty:1,assist:0,...part.config})
    app.view.resize(width,height,height)
    app.hud.resize(width,height)
    app.showHud=!part.clean
    d.reset(part.eye||0)
    const s=app.sim
    if(part.skip)for(let j=0;j<Math.round(part.skip*fps);j++)app.simulate(dt,normalizeInput(pilot(s,part)))
    if(offline) {
      const dispatch=s.onEvent
      s.onEvent=(e,sim)=>{
        dispatch(e,sim)
        if(!['hit','gun','hostileGun','whiz'].includes(e.type))log.push([number,part.id,e.type])
        offline.event(e,sim)
      }
    }
  }
  function step(video) {
    if(!part||i===part.frames)begin()
    const s=app.sim
    const input=normalizeInput(pilot(s,part))
    if(part.id==='ace') {
      if(i===57){d.mode=3;app.showHud=false}
      if(i===116){d.reset(0,true);app.showHud=true}
    }
    if(part.id==='squall'&&i===130)app.key('KeyV')
    if(video) {
      app.frame(dt,input)
      ctx.drawImage(app.view.canvas,0,0,width,height)
      ctx.drawImage(app.hud.canvas,0,0,width,height)
    } else {
      app.simulate(dt,input)
      const opts={time:s.time,shake:true,yaw:s.time*.27+.62,radius:24,pitch:.32,level:.83}
      if(d.mode===3)opts.missile=s.missiles.find(m=>m.friendly)||null
      d.camera(s,dt,opts)
      d.view.camera.updateMatrixWorld(true)
      offline.fly(s,d.cockpit,d.view.camera)
    }
    if(app.page!=='play')throw Error('Unexpected end of scene '+part.id+' at '+i)
    i++;number++
  }
  async function track(encoded) {
    const hz=48000,frames=length*hz/fps
    const c=new OfflineAudioContext(2,frames,hz)
    const snd=new Sound(app.settings,true)
    snd.ctx=c
    snd.mix=new Mixer(c,app.settings,app.sound.bank)
    snd.master=snd.mix.master
    snd.mute=false
    const bgm=c.createBufferSource()
    bgm.buffer=await c.decodeAudioData(Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0)).buffer)
    bgm.connect(gain(c,snd.mix.music,musicLevel('battle',app.settings.music)))
    bgm.start(0,13+1/3)
    reset(snd)
    let done
    for(let f=0;f<length;f++) {
      const pause=c.suspend(f/fps)
      if(!f)done=c.startRendering()
      else c.resume()
      await pause
      step(false)
    }
    c.resume()
    const buffer=await done
    const pcm=new Int16Array(buffer.length*2)
    let peak=0
    for(let k=0;k<2;k++) {
      const samples=buffer.getChannelData(k)
      for(let i=0;i<buffer.length;i++){
        peak=Math.max(peak,Math.abs(samples[i]))
        pcm[2*i+k]=Math.min(32767,Math.max(-32767,Math.round(32767*samples[i])))
      }
    }
    reset()
    return {data:u8ToB64(new Uint8Array(pcm.buffer)),peak,events:log}
  }
  function capture(n) {
    const batch=[]
    for(let j=0;j<n&&number<length;j++){
      step(true)
      batch.push(scene.toDataURL('image/jpeg',.958).split(',')[1])
    }
    return batch
  }
  reset()
  return {fps,length,width,height,capture,track}
}
