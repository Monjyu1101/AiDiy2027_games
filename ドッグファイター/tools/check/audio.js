// Deterministic Web Audio tests. Use the same buffers, filters, panning
// and output stage as the interactive renderer, without capturing the OS.
import {Sound} from '../../src/audio/sound.js'
import {Mixer} from '../../src/audio/mixer.js'
import {DEFAULTS} from '../../src/profile.js'
import {Vector3} from '../../src/three.js'
import {plane} from '../../src/sim/flight.js'
import {launch} from '../../src/sim/weapons.js'
import {normalizeInput} from '../../src/sim/battle.js'
import {Radio} from '../../src/audio/radio.js'

export async function radioCheck({app,key}) {
  const s=app.sound
  Object.assign(app.settings,DEFAULTS,{volume:2,music:0,voice:1})
  s.mute=false
  app.unlock()
  await s.ctx.resume()
  app.action('settings')
  key('ArrowLeft')
  app.menu.render('set-voice')
  s.radio=new Radio(window.speechSynthesis)
  const deadline=performance.now()+4000
  while(!s.voice&&performance.now()<deadline)await new Promise(r=>setTimeout(r,50))
  if(!s.voice)return {available:false}
  const events=[]
  const line=s.speak('アストラ63、出撃準備完了。')
  const start=performance.now()
  return new Promise(resolve=>{
    const stop=setTimeout(()=>finish('timeout'),25000)
    const finish=status=>{
      clearTimeout(stop)
      resolve({available:true,local:s.voice.localService,lang:s.voice.lang,volume:line.volume,
        status,events,elapsed:performance.now()-start,active:!!s.radio.line,duck:s.mix.dips.length,
        speaking:speechSynthesis.speaking,pending:speechSynthesis.pending,paused:speechSynthesis.paused,
        audioTime:s.ctx.currentTime,gain:s.mix.music.gain.value})
    }
    line.addEventListener('start',()=>events.push({type:'start',duck:s.mix.dips.length,ms:performance.now()-start}))
    line.addEventListener('boundary',e=>events.push({type:e.name,index:e.charIndex,ms:performance.now()-start}))
    line.addEventListener('end',()=>finish('end'))
    line.addEventListener('error',e=>finish(e.error))
  })
}

export async function startRecording(app,label,night) {
  const {sound}=app
  Object.assign(app.settings,DEFAULTS,{range:night?2:0,quality:1})
  sound.mute=false
  if(label==='engine') {
    app.settings.music=0
    app.start({mode:'flight',stage:0,sky:0,assist:0})
  }
  else if(label==='alerts')app.start({mode:'flight',stage:0,sky:0,assist:2})
  else app.start({mode:'campaign',stage:label==='ace'?3:label==='cabin'?2:0,difficulty:1,assist:0,paint:0})
  if(label==='cabin')app.director.reset(1)
  app.unlock()
  await sound.ctx.resume()
  app.drawFlight(0)
  return {rate:sound.ctx.sampleRate,state:sound.ctx.state}
}

export function engineFlight(app) {
  return sim=>{
    const t=sim.time
    app.director.mode=t>=7&&t<12?1:0
    return normalizeInput({throttle:t>2&&t<5.2?1:t>9&&t<10.9?-1:0,
      roll:t>=11.9&&t<14?.9:0,level:t>=14})
  }
}

// Put the aircraft over water for the low pass, then back at altitude
// with a threat on its left. Physics and HUD decide *when* to warn.
export function alertFlight() {
  let low=false,attack=false
  return sim=>{
    const t=sim.time,p=sim.player
    if(t>=4.75&&!low) {
      p.pos.set(0,91,3000)
      low=true
    }
    if(t>=6.86&&!attack) {
      p.pos.y=1400
      const enemy=plane(1,0,0,0,0,212)
      enemy.ammo=2
      enemy.pos.copy(p.pos).addScaledVector(p.right,-1370).addScaledVector(p.forward,1260)
      enemy.forward.copy(p.pos).addScaledVector(p.velocity,3).sub(enemy.pos).normalize()
      launch(sim,enemy,p)
      attack=true
    }
    return normalizeInput({level:true,throttle:t<1.62?-1:t>2.7&&t<4.48?1:0,
      flare:!!sim.incoming&&sim.incoming.distance<660})
  }
}

function fixture() {
  const player={pos:new Vector3(),velocity:new Vector3(0,0,-200),speed:200,
    side:1,throttle:0,g:1,agl:1000}
  return {player,time:1,mission:{sky:0},enemies:[]}
}

export function level(buffer,from,to,side=null) {
  let energy=0,count=0,peak=0
  for(let ch=0;ch<2;ch++) {
    if(side!=null&&side!==ch)continue
    const data=buffer.getChannelData(ch)
    for(let i=Math.round(from*buffer.sampleRate);i<Math.round(to*buffer.sampleRate);i++) {
      const x=data[i]
      if(!Number.isFinite(x))throw Error('Invalid mixer output at sample '+i)
      peak=Math.max(peak,Math.abs(x))
      energy+=x*x
      count++
    }
  }
  return {peak,rms:Math.sqrt(energy/count)}
}

export async function measure(bank) {
  // Short, identical inputs allow before/after comparisons across presets.
  async function render(options,play,duration=.6,rate=48000) {
    const context=new OfflineAudioContext(2,Math.ceil(rate*duration),rate)
    const sound=new Sound({...DEFAULTS,...options},true)
    sound.ctx=context
    sound.mix=new Mixer(context,sound.settings,bank)
    sound.master=sound.mix.master
    sound.mute=false
    const sim=fixture()
    const changes=play(sound,sim)
    const audio=await context.startRendering()
    await changes
    return audio
  }
  const metrics={}
  const report=async(name,settings,play,from=.01,to=.55)=>{
    const signal=await render(settings,play)
    metrics[name]=level(signal,from,to)
    return signal
  }
  const fire=(sound,sim)=>{
    sound.event({type:'gun',time:1},sim)
    sound.event({type:'hit',time:1},sim)
  }
  await report('weaponOff',{weapon:0},fire)
  await report('combatOff',{weapon:0,voice:0},(s,sim)=>{
    const pos=new Vector3(260,0,-170),dir=new Vector3(-1,0,0)
    for(const type of ['hostileGun','whiz','surface','damage','hit','incoming']) {
      s.event({type,time:1,pos,dir,plane:{pos},missile:{pos,dir},weapon:'gun'},sim)
    }
    s.event({type:'damage',weapon:'missile',time:1,pos,dir},sim)
  })
  // Fill the scheduler with delayed cannon reports, then measure only
  // the immediate contact. It must be audible before the first report.
  await report('crowdedHit',{},(s,sim)=>{
    for(let i=0;i<48;i++)s.mix.play('report'+i%4,.15,{delay:.23,bus:s.mix.cannon})
    s.event({type:'damage',time:1,weapon:'gun'},sim)
  },.01,.19)
  await report('alarmOff',{alarm:0},(s,sim)=>s.event({type:'lock',time:1},sim))
  await report('engineOff',{engine:0},(s,sim)=>s.fly(sim))
  await report('fxOff',{volume:0},(s,sim)=>{s.fly(sim);fire(s,sim)})
  await report('cruise',{},(s,sim)=>s.fly(sim),.3,.55)
  await report('rain',{},(s,sim)=>{
    sim.mission.sky=2
    s.fly(sim)
  },.3,.55)
  await report('aboveClouds',{},(s,sim)=>{
    sim.mission.sky=2
    sim.player.pos.y=3600
    s.fly(sim)
  },.3,.55)
  const music=(sound)=>{
    const c=sound.ctx
    const tone=c.createOscillator(),amp=c.createGain()
    tone.frequency.value=500
    amp.gain.value=.05
    tone.connect(amp).connect(sound.mix.music)
    tone.start()
  }
  await report('musicAlone',{volume:0},music,.25,.5)
  await report('musicWithMutedAlert',{volume:0},(s,sim)=>{
    music(s)
    s.event({type:'incoming',time:1},sim)
    sim.incoming={distance:500,pos:new Vector3(0,0,500)}
    s.fly(sim)
  },.25,.5)
  await report('stall',{engine:0},(s,sim)=>{
    sim.player.stall=true
    s.fly(sim)
  },.01,.25)
  await report('low',{engine:0},(s,sim)=>{
    sim.player.low=true
    s.fly(sim)
  })
  await report('turn',{engine:0},(s,sim)=>{
    sim.player.turning=true
    s.fly(sim)
  })
  await report('alertOff',{engine:0,alarm:0},(s,sim)=>{
    sim.player.stall=true
    s.fly(sim)
  })
  const missile=await report('missile',{engine:0},(s,sim)=>{
    sim.incoming={distance:800,pos:new Vector3(-800,0,0)}
    s.fly(sim)
  })
  metrics.missileLeftRatio=level(missile,0,.35,0).rms/level(missile,0,.35,1).rms
  // Clear the alert between the first and second pulse. Check both the
  // currently sounding oscillator and the one scheduled for later.
  const evaded=await render({engine:0},async(s,sim)=>{
    sim.incoming={distance:800,pos:new Vector3(-800,0,0)}
    s.fly(sim)
    await s.ctx.suspend(.05)
    sim.incoming.lured=true
    s.fly(sim)
    await s.ctx.resume()
  })
  metrics.withoutFlare=level(missile,0,.04)
  metrics.beforeFlare=level(evaded,0,.04)
  metrics.afterFlare=level(evaded,.125,.5)
  const punch=(s,sim)=>{
    s.event({type:'kill',time:1,pos:new Vector3(200,0,-50)},sim)
    s.event({type:'launch',time:1,missile:{side:1,pos:new Vector3(4,0,-2)}},sim)
    fire(s,sim)
    s.fly(sim)
  }
  for(const [i,name] of ['impact','standard','night'].entries())await report(name,{range:i},punch)
  const right=await report('right',{},(s,sim)=>{
    s.event({type:'burst',time:1,pos:new Vector3(80,0,0)},sim)
  })
  metrics.rightRatio=level(right,0,.55,1).rms/level(right,0,.55,0).rms
  for(const rate of [44100,48000,96000]) {
    const loud=await render({volume:10,weapon:10,alarm:10,engine:10,range:0},(s,sim)=>{
      music(s)
      sim.mission.sky=2
      sim.player.throttle=1
      sim.player.speed=385
      sim.incoming={distance:360,pos:new Vector3(0,0,-360)}
      punch(s,sim)
      for(let i=0;i<8;i++) {
        s.event({type:'kill',time:1,pos:new Vector3(i*35-140,0,-85)},sim)
        s.event({type:'gun',time:1+i*7/90},sim)
      }
      s.event({type:'damage',time:1,weapon:'missile'},sim)
      for(const type of ['incoming','hostileGun','whiz','surface','hit']) {
        s.event({type,time:1,plane:{pos:sim.incoming.pos},missile:sim.incoming},sim)
      }
    },.9,rate)
    metrics['stress'+rate]=level(loud,0,.9)
  }
  const audition=await render({weapon:0,engine:0,alarm:0},async s=>{
    s.previewMix()
    await s.ctx.suspend(.7)
    s.settings.weapon=8
    s.mix.config()
    await s.ctx.resume()
  },1.6)
  metrics.previewMuted=level(audition,.1,.6)
  metrics.previewUnmuted=level(audition,1.14,1.55)
  return metrics
}

// Capture the last 21 ms of both channels after each real screen change.
// Music is deliberately off so any leftover flight sound is measurable.
export async function transitions({app,step,key}) {
  const sound=app.sound
  Object.assign(app.settings,DEFAULTS,{music:0,quality:1})
  sound.mute=false
  app.unlock()
  const c=sound.ctx
  await c.resume()
  const split=c.createChannelSplitter(2)
  const meters=[c.createAnalyser(),c.createAnalyser()]
  const arr=new Float32Array(1024)
  meters.forEach((meter,i)=>{
    meter.fftSize=arr.length
    split.connect(meter,i)
  })
  sound.output.connect(split)
  const readings={}
  async function sample(id,seconds=.25) {
    const end=c.currentTime+seconds
    while(c.currentTime<end)await new Promise(resolve=>setTimeout(resolve,10))
    let peak=0
    for(const meter of meters) {
      meter.getFloatTimeDomainData(arr)
      for(const x of arr)peak=Math.max(peak,Math.abs(x))
    }
    readings[id]={peak,active:sound.mix.active.size,page:app.page}
  }
  const launch=()=>{
    app.start({mode:'campaign',stage:0})
    step(1.5)
    step(.18,{gun:true,missile:true,flare:true})
  }
  launch()
  await sample('firing',.08)
  key('Escape')
  await sample('paused')
  key('Escape')
  step(.22)
  await sample('resumed',.14)
  const tape=app.recording.tape()
  app.replay(tape,'records')
  step(1.61)
  await sample('replaying',.08)
  key('Space')
  step(0)
  await sample('replayPaused')
  key('ArrowLeft')
  step(0)
  await sample('rewound')
  key('Space')
  step(1.54)
  key('Escape')
  await sample('leftReplay')
  launch()
  sound.suspend(true)
  app.pause()
  await c.suspend()
  sound.suspend(false)
  await c.resume()
  await sample('refocused')
  app.start({mode:'flight',sky:2})
  step(11.55)
  app.home()
  await sample('homeAfterLightning',1.13)
  // Repeated selections during a fade must not leave a stale pause timer
  // on the current song. Check actual output as well as playback state.
  const music=async(id,volume)=>{
    app.settings.music=volume
    sound.apply()
    const deadline=performance.now()+9000
    while(volume&&(sound.music.paused||sound.music.currentTime===0)) {
      if(performance.now()>deadline)throw Error('Song failed to start: '+id)
      await new Promise(resolve=>setTimeout(resolve,30))
    }
    await sample(id,.47)
    readings[id].songs=[...sound.score.tracks.values()].filter(t=>!t.audio.paused).map(t=>t.mode)
  }
  app.settings.volume=0
  await music('hangar',3)
  app.start({mode:'flight',sky:0})
  step(.1)
  await music('skyline',3)
  app.start({mode:'campaign',stage:3,difficulty:1,assist:0})
  await music('breaklight',3)
  app.home()
  app.start({mode:'flight',sky:0})
  app.home()
  await music('rapidReturn',3)
  await music('musicOff',0)
  await music('musicBack',3)
  sound.suspend(true)
  await c.suspend()
  readings.allPaused=[...sound.score.tracks.values()].every(t=>t.audio.paused)
  sound.suspend(false)
  await c.resume()
  await music('musicResumed',3)
  await music('silence',0)
  app.settings.volume=DEFAULTS.volume
  sound.apply()
  app.action('settings')
  key('ArrowRight')
  key('ArrowRight')
  key('ArrowDown')
  await sample('settings')
  const audition=app.menu.sampler
  audition.click()
  await sample('samplePlaying',.51)
  readings.samplePlaying.pressed=audition.getAttribute('aria-pressed')
  key('Enter')
  await sample('sampleStopped')
  readings.sampleStopped.pressed=audition.getAttribute('aria-pressed')
  key('Enter')
  key('Escape')
  await sample('leftSettings')
  app.action('settings')
  key('ArrowLeft')
  app.menu.render('audition')
  sound.output.disconnect(split)
  return readings
}
