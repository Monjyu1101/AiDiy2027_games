import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Sound} from '../src/audio/sound.js'
import {sortieMusic} from '../src/audio/music.js'
import {mission} from '../src/sim/missions.js'
import {Mixer,decode} from '../src/audio/mixer.js'
import {effects} from '../src/audio/effects.js'
import {readFileSync} from 'node:fs'
import {Radio} from '../src/audio/radio.js'
import {HUD} from '../src/ui/hud.js'
import {flightWarning} from '../src/sim/alerts.js'
import {lightningPhase,rainAmount} from '../src/sim/weather.js'
import {DEFAULTS} from '../src/profile.js'
import {Vector3} from '../src/three.js'

test('決戦曲は暁の決戦、エース対決、連続迎撃の隊長機登場以降に限る',()=>{
  const choose=(mode,stage,wave=0)=>sortieMusic({mode,mission:mission({mode,stage}),wave})
  assert.equal(choose('campaign',2),'battle')
  assert.equal(choose('campaign',3),'ace')
  assert.equal(choose('battle',3),'battle')
  assert.equal(choose('ace',0),'ace')
  assert.equal(choose('rush',0,2),'battle')
  assert.equal(choose('rush',0,3),'ace')
  assert.equal(choose('rush',0,4),'ace')
})

// Test policy here. Signal levels are measured in Electron with real Web Audio.
function fixture() {
  const sound=new Sound({...DEFAULTS},true)
  const tones=[],ducks=[],clips=[]
  sound.ctx={currentTime:0}
  sound.mix={warning:{},caution:{},weapon:{},ambience:{},cannon:{},samples:{},clearWarning(){},
    fly(){},stopFlight(){},play(...args){clips.push(args)},duck(...args){ducks.push(args)}}
  sound.tone=(...args)=>tones.push(args)
  sound.mute=false
  const sim={player:{pos:new Vector3(),side:1,velocity:new Vector3()},time:0,
    enemies:[],mission:{sky:0},incoming:null}
  return {sim,sound,tones,ducks,clips}
}

test('A truncated, incomplete or invalid bank cannot leave a half-loaded mixer',()=>{
  const data=readFileSync(new URL('../assets/audio/foley.bin',import.meta.url))
  const header=JSON.parse(data.toString('utf8',4,4+data.readUInt32LE(0)))
  const context={createBuffer(channels,frames,rate) {
    assert.equal(channels,2)
    assert.equal(rate,32000)
    return {getChannelData:()=>new Float32Array(frames)}
  }}
  const bank=Uint8Array.from(data).buffer
  const clips=decode(context,bank)
  assert.deepEqual(Object.keys(clips),effects)
  assert.throws(()=>decode(context,bank.slice(0,-4)),/water/)
  const invalid=index=>{
    const bytes=Buffer.from(JSON.stringify({...header,index}))
    const block=new ArrayBuffer(4+bytes.length+32)
    new DataView(block).setUint32(0,bytes.length,true)
    new Uint8Array(block,4).set(bytes)
    return block
  }
  assert.throws(()=>decode(context,invalid({})),/gun0/)
  assert.throws(()=>decode(context,invalid({gun0:[0,1.2]})),/gun0/)
  assert.throws(()=>decode(context,invalid({gun0:[-1,1]})),/gun0/)
  const stale=Buffer.from(bank.slice(0))
  stale.write('missing',stale.indexOf('report0'))
  assert.throws(()=>decode(context,stale.buffer),/report0/)
})

test('Changing alerts clears the old pulses once without interrupting confirmation sounds',()=>{
  const {sim,sound,tones}=fixture()
  let cancelled=0
  sound.mix.clearWarning=()=>cancelled++
  sim.player.low=true
  sound.fly(sim)
  sim.incoming={pos:new Vector3(-200,0,0),distance:200}
  sound.fly(sim)
  sound.fly(sim)
  assert.equal(cancelled,1)
  sound.burst=()=>{}
  sound.event({type:'evade',time:1},sim)
  sim.incoming.lured=true
  sim.player.low=false
  sound.fly(sim)
  assert.equal(cancelled,2)
  assert.equal(tones.at(-1)[6],sound.mix.warning)
  assert.equal(sound.alert,'')
})

test('Weapons still have audible feedback on the correct channel if the bank cannot be read',()=>{
  const {sim,sound}=fixture()
  const buses=[]
  sound.mix.samples=null
  sound.burst=(...args)=>buses.push(args.at(-1))
  for(const type of ['gun','damage','flare','launch','burst'])sound.event({type,time:1,missile:{side:1}},sim)
  assert.deepEqual(buses,[sound.mix.cannon,...Array(4).fill(sound.mix.weapon)])
})

test('Two attacking planes keep their own direction, range, firing cadence and replay timing',()=>{
  const {sim,sound,clips}=fixture()
  const left={pos:new Vector3(-1260,0,0)},right={pos:new Vector3(410,0,0)}
  for(const time of [0,1/6])for(const plane of [left,right])sound.event({type:'hostileGun',time,plane},sim,2)
  assert.deepEqual(clips.map(c=>c[0]),['report0','report1','report2','report3'])
  const [far,near,a,b]=clips.map(c=>c[2])
  assert.ok(clips[0][1]<clips[1][1]&&far.cutoff<near.cutoff)
  assert.ok(far.pan<0&&near.pan>0&&far.delay>near.delay)
  assert.ok(Math.abs(a.delay-far.delay-1/12)<1e-6)
  assert.ok(Math.abs(b.delay-near.delay-1/12)<1e-6)
  assert.ok(clips.every(c=>c[2].bus===sound.mix.cannon))
  sound.resetFlight()
  sound.event({type:'hostileGun',time:.3,plane:left},sim)
  assert.equal(clips.at(-1)[0],'report0')
  assert.equal(clips.at(-1)[2].delay,far.delay*2)
  sound.resetFlight()
  sound.event({type:'hostileGun',time:0,plane:left},sim,.25)
  sound.ctx.currentTime=4/6
  sound.event({type:'hostileGun',time:1/6,plane:left},sim,.25)
  assert.ok(Math.abs(clips.at(-1)[2].delay-clips.at(-2)[2].delay)<1e-6)
})

test('Damage follows the incoming round and camera, while target hits have a separate sound',()=>{
  const {sim,sound,tones,clips}=fixture()
  const shot={type:'damage',time:1,weapon:'gun',pos:new Vector3(-8,0,-3),dir:new Vector3(810,0,30)}
  sound.event(shot,sim)
  sound.ctx.currentTime=.17
  sound.fly(sim,1,{matrixWorld:{elements:[-1,0,0]}})
  sound.event({...shot,time:1.17},sim)
  assert.ok(clips[0][2].pan<-.6&&clips[1][2].pan>.6)
  sound.event({type:'hit',weapon:'gun',target:{pos:new Vector3(900,0,0)},time:1.17},sim)
  assert.deepEqual(clips.map(c=>c[0]),['hull0','hull1','impact0'])
  assert.ok(clips[2][2].pan<0)
  assert.equal(tones.length,0)
  sound.event({type:'incoming',time:1.2,missile:{pos:new Vector3(910,0,0)}},sim)
  assert.equal(clips.at(-1)[0],'ignition')
  assert.ok(clips.at(-1)[2].pan<0)
  sim.player.hp=52
  sound.event({...shot,time:1.21,weapon:'missile'},sim)
  assert.ok(clips.some(c=>c[0]==='warhead'))
  sim.player.hp=0
  sound.event({...shot,time:1.22,weapon:'missile'},sim)
  assert.match(clips.at(-1)[0],/^hull/)
})

test('Near misses track a moving projectile and do not suppress a simultaneous pass on the other side',()=>{
  const {sim,sound,clips}=fixture()
  for(const x of [-21,-21,84])sound.event({type:'whiz',time:1,pos:new Vector3(x,0,3),dir:new Vector3(780,0,230)},sim)
  assert.deepEqual(clips.map(c=>c[0]),['snap0','wake0'])
  assert.ok(clips[0][1]>clips[1][1])
  assert.ok(clips[0][2].pass.pan<0&&clips[1][2].pass.pan>0)
  assert.ok(clips.every(([, ,p])=>p.endPan>p.pan))
})

test('The settings audition includes both sides of combat, labels the active sound and clears on exit',()=>{
  const {sound,clips}=fixture()
  sound.previewMix()
  for(const name of ['gun0','impact0','report0','snap0','hull0','ignition','warhead','boom0']) {
    const clip=clips.find(([key])=>key===name)
    assert.ok(clip&&clip[2].preview,name)
  }
  for(const [time,part] of [[1.3,'自機'],[1.6,'命中'],[3,'左前方'],[4.08,'右側'],[5,'発射'],[6.2,'着弾']]) {
    sound.ctx.currentTime=time
    assert.ok(sound.previewHint.includes(part),part)
  }
  sound.resetFlight()
  assert.equal(sound.previewHint,'')
  assert.equal(sound.previewing,false)
})

test('Only the most urgent HUD warning sounds, and a decoy removes the missile',()=>{
  const {sim,sound,tones}=fixture()
  Object.assign(sim.player,{stall:true,low:true,turning:true})
  sim.incoming={pos:new Vector3(-800,0,0),distance:800}
  assert.equal(flightWarning(sim),'incoming')
  sound.fly(sim)
  assert.ok(tones.every(t=>t[7]<0))
  sim.incoming.lured=true
  assert.equal(flightWarning(sim),'turn')
  sim.player.turning=false
  assert.equal(flightWarning(sim),'low')
  sim.player.low=false
  sim.player.autoPull=true
  assert.equal(flightWarning(sim),'low')
  sim.player.autoPull=false
  assert.equal(flightWarning(sim),'stall')
  sim.player.stall=false
  assert.equal(flightWarning(sim),'')
})

test('Missile pulses follow distance, the camera right vector and audio time',()=>{
  const {sim,sound,tones,ducks}=fixture()
  const m=sim.incoming={pos:new Vector3(2400,0,0),distance:2400}
  sound.fly(sim)
  assert.equal(ducks.length,1)
  assert.ok(tones.length>0&&tones.every(t=>t[7]>0&&t[6]===sound.mix.caution))
  sim.time=7
  sound.ctx.currentTime=.21
  sound.fly(sim)
  assert.equal(ducks.length,1)
  m.pos.x=m.distance=350
  sound.fly(sim,1,{matrixWorld:{elements:[-1,0,0]}})
  assert.equal(ducks.length,2)
  assert.ok(tones.at(-1)[7]<0)
  m.lured=true
  sound.ctx.currentTime=1
  sound.fly(sim)
  assert.equal(ducks.length,2)
})

test('A sustained stall repeats after the cooldown and clears on recovery',()=>{
  const {sim,sound,ducks,tones}=fixture()
  sim.player.stall=true
  for(let i=0;i<270;i++) {
    sound.ctx.currentTime=i/90
    sound.fly(sim)
  }
  assert.equal(ducks.length,3)
  assert.equal(tones.length,6)
  sim.player.stall=false
  sound.ctx.currentTime=5
  sound.fly(sim)
  assert.equal(ducks.length,3)
  sim.player.low=true
  sound.settings.alarm=0
  sound.fly(sim)
  assert.equal(ducks.length,3)
  sound.settings.alarm=8
  sound.fly(sim)
  assert.equal(ducks.length,4)
})

test('A warning only lowers the score for its own duration',()=>{
  function param() {
    return {targets:[],cancelScheduledValues(){this.targets=[]},
      setTargetAtTime(value,time){this.targets.push([value,time])}}
  }
  const mix=Object.assign(Object.create(Mixer.prototype),{settings:{...DEFAULTS},
    c:{currentTime:0},dips:[],music:{gain:param()},cannon:{gain:param()},engineDuck:{gain:param()}})
  mix.duck(.6,.31,'alarm')
  mix.c.currentTime=.4
  mix.duck(.6,.55,'weapon')
  assert.deepEqual(mix.music.gain.targets,[[.31,.4],[.55,.6],[1,1]])
  mix.settings.alarm=0
  mix.updateDucking(.45)
  assert.deepEqual(mix.music.gain.targets,[[.55,.45],[1,1]])
  mix.settings.volume=0
  mix.updateDucking(.51)
  mix.duck(1,.38,'weapon')
  assert.deepEqual(mix.music.gain.targets,[[1,.51]])
})

test('Resetting the flight forgets pending gun and alert timing',()=>{
  const {sim,sound,clips,ducks}=fixture()
  sim.player.low=true
  sound.event({type:'gun',time:0},sim)
  sound.fly(sim)
  assert.equal(ducks.length,1)
  sound.resetFlight()
  sound.ctx.currentTime=.14
  sound.fly(sim)
  assert.equal(ducks.length,2)
  assert.equal(clips.length,1)
  assert.equal(sound.lastShot,-1)
})

test('A late frame spaces rounds at replay speed, and slow motion does not clack between shots',()=>{
  const {sim,sound,clips}=fixture()
  sim.frameInput={gun:true}
  for(let i=0;i<3;i++)sound.event({type:'gun',time:i*7/90},sim,2)
  assert.deepEqual(clips.map(c=>c[2].delay),[0,7/180,14/180])
  sound.resetFlight()
  sound.event({type:'gun',time:.5},sim,.25)
  sound.ctx.currentTime=.22
  sim.time=.555
  sound.fly(sim)
  assert.equal(clips.length,4)
  sim.frameInput.gun=false
  sound.fly(sim)
  sound.fly(sim)
  assert.equal(clips.length,5)
  assert.equal(clips[4][0],'clack')
})

test('A flyby reaches the closest side exactly at the Doppler change',()=>{
  const {sim,sound,clips}=fixture()
  sim.enemies=[170,50].map(x=>({pos:new Vector3(x,0,-200),velocity:new Vector3(0,0,400),
    alive:true,range:Math.hypot(x,200)}))
  sound.fly(sim)
  assert.equal(clips.length,1)
  const [name,,options]=clips[0]
  assert.equal(name,'pass')
  assert.equal(options.bus,sound.mix.ambience)
  assert.equal(options.pass.time,.5)
  assert.equal(options.start+options.rate*options.pass.time,.81)
  assert.ok(options.pan>0&&options.pan<.3)
  assert.ok(options.pan<options.pass.pan&&options.endPan<options.pass.pan)
  sound.ctx.currentTime=.1
  sound.fly(sim)
  assert.equal(clips.length,1)
})

test('Rain follows cloud altitude and thunder is scheduled only once per lightning flash',()=>{
  assert.equal(rainAmount(0,0),0)
  assert.equal(rainAmount(2,2030),1)
  assert.equal(rainAmount(2,2730),.5)
  assert.equal(rainAmount(2,3430),0)
  const {sim,sound,clips}=fixture()
  sim.mission.sky=2
  for(const t of [11,11.5,11.56,11.81,12,30,30.18]) {
    sound.ctx.currentTime=sim.time=t
    sound.fly(sim)
  }
  assert.equal(lightningPhase(11.5),0)
  assert.equal(clips.length,2)
  assert.ok(clips.every(([name,,opt])=>name==='thunder'&&opt.delay>0&&opt.bus===sound.mix.ambience))
})

test('Incoming missile captions expire when a flare succeeds or the plane takes a hit',()=>{
  const hud=Object.create(HUD.prototype)
  hud.reset()
  const {sim}=fixture()
  sim.player.hp=100
  hud.event({type:'incoming',time:1},sim)
  assert.match(hud.radio.text,/フレア/)
  hud.event({type:'evade',time:1.7},sim)
  assert.equal(hud.radio,null)
  sim.player.flareWait=3
  hud.event({type:'incoming',time:3},sim)
  assert.match(hud.radio.text,/旋回/)
  hud.event({type:'damage',weapon:'missile',time:4},sim)
  assert.equal(hud.radio,null)
})

test('Radio selects local Japanese only and a cancelled line cannot release the next one',()=>{
  const voices=[{lang:'ja-JP',localService:false},{lang:'en-US',localService:true}]
  let refresh
  const radio=new Radio({getVoices:()=>voices,addEventListener:(_,f)=>{refresh=f},
    speak:line=>line.onstart(),cancel(){}})
  assert.equal(radio.voice,null)
  voices.push({lang:'ja-JP',localService:true})
  refresh()
  assert.equal(radio.voice,voices[2])
  const gains=[]
  const mix={settings:{...DEFAULTS,voice:1},duck:()=>gains.push('duck'),release:()=>gains.push('release')}
  const original=globalThis.SpeechSynthesisUtterance
  try {
    globalThis.SpeechSynthesisUtterance=class {}
    const first=radio.speak('準備完了。',mix)
    mix.settings.range=2
    const next=radio.speak('接近中。',mix,'incoming')
    first.onerror()
    assert.ok(next.volume<first.volume)
    assert.equal(radio.line,next)
    assert.deepEqual(gains,['duck','release','duck'])
    next.onend()
    assert.equal(radio.line,null)
    assert.equal(radio.kind,null)
    assert.equal(gains.at(-1),'release')
    mix.settings.voice=0
    assert.equal(radio.speak('接近中。',mix),undefined)
  } finally {
    if(original)globalThis.SpeechSynthesisUtterance=original
    else delete globalThis.SpeechSynthesisUtterance
  }
})
