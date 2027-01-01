// Development-only endurance runner, using the game's real frame clock and normal controls.
import {ride} from '../sim/rider.js'
import {mixMeter} from './mix-meter.js'
import {road,LENGTH,sectionAt,clamp} from '../../src/sim/track.js'

// Tap the final stereo mix inside the test renderer. The OS output is muted
// by the runner. No microphone, loopback device or player data is involved.
function meter(sound,continuous){
  let channels,values,prev=-1,peak=0,power=0,samples=0,invalid=0
  let musicClock=0,loops=0
  let stream
  async function monitor(ctx){
    const tap=await mixMeter(ctx)
    tap.port.onmessage=({data})=>{stream=data}
    tap.onprocessorerror=()=>console.error('Continuous mix meter stopped')
    sound.output.connect(tap)
  }
  function poll(){
    if(!sound?.output)return
    const c=sound.ctx
    if(!channels){
      if(continuous)monitor(c).catch(e=>console.error('Cannot start continuous mix meter',e))
      const split=c.createChannelSplitter(2)
      sound.output.connect(split)
      channels=[0,1].map(i=>{
        const analyser=c.createAnalyser()
        analyser.fftSize=2048
        split.connect(analyser,i)
        return analyser
      })
      values=new Float32Array(channels[0].fftSize)
    }
    if(c.currentTime-prev<.08)return
    prev=c.currentTime
    const music=sound.music?.track
    if(music&&!music.paused){
      if(music.currentTime<musicClock-1)loops++
      musicClock=music.currentTime
    }
    for(const channel of channels){
      channel.getFloatTimeDomainData(values)
      for(const v of values){
        if(!Number.isFinite(v)){invalid++;continue}
        peak=Math.max(peak,Math.abs(v))
        power+=v*v
        samples++
      }
    }
  }
  function read(){
    if(!channels)return
    const c=sound.ctx
    const track=sound.music?.track
    const result={clock:c.currentTime,state:c.state,rate:c.sampleRate,peak,samples,invalid,stream,rms:samples?Math.sqrt(power/samples):0,
      music:track&&!track.paused?track.currentTime:null,musicError:track?.error?.code||sound.music?.error?.message,loops,
      cues:sound.cues.active.size,rivals:sound.pack.voices.filter(v=>v?.audible).length}
    peak=power=samples=invalid=0
    return result
  }
  return {poll,read}
}

const circuit=[
  {name:'keys12',mode:0,grid:1,level:1,keys:true,pause:true,replay:true},
  {name:'expert16',mode:0,grid:2,level:2,dusk:1,view:2,replay:true},
  {name:'attack',mode:1,view:1,until:LENGTH*2+160},
  {name:'free',mode:2,keys:true,dusk:1,assist:1,until:2850,recover:true},
  {name:'rookie8',mode:0,grid:0,level:0,keys:true},
  {name:'multi',mode:0,grid:1,level:1,assist:1,laps:1,view:1,replay:true},
  {name:'demo',demo:true,dusk:1}
]
export function start({app,world},plan){
  const queue=plan.cases||circuit
  const audio=meter(app.audio,plan.continuous)
  let prior=performance.now(),frames=0,active=0,high=0,slow=0,events=[]
  let stage='menu',index=0,stageAt=0,lastStep=-1,command={},wasAt=0,tour=0
  let flags=new Set(),keys=new Set(),visited=-1,pauseFlags,musicLevel
  const virtual={connected:true,mapping:'standard',axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))}
  const press=(button,value=1)=>{
    virtual.buttons[button].pressed=value>.5
    virtual.buttons[button].value=value
  }
  const pulse=(c,button,k)=>c.pad?press(button):tap(k)
  addEventListener('blur',()=>{keys.clear();lastStep=-1})
  const get=()=>queue[index%queue.length]
  const event=(label,values={})=>events.push({label,at:active,...values})
  const advance=(name)=>{
    stage=name;stageAt=active;flags.clear();lastStep=-1
  }
  const key=(code,on)=>{
    if(keys.has(code)===on)return
    if(on)keys.add(code);else keys.delete(code)
    window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,cancelable:true}))
  }
  const up=()=>{for(const k of keys)key(k,false)}
  const tap=code=>{key(code,true);key(code,false)}
  const end=()=>{
    up()
    if(app.state.status!=='title')app.action('home')
    index++
    advance('menu')
  }
  const mark=label=>{
    if(flags.has(label))return false
    flags.add(label)
    return true
  }
  const report=()=>{
    const r=app.race,b=r.me
    return {mode:r.options.mode,level:r.options.level,assist:r.options.assist,seed:r.options.seed,
      stage:r.options.stage,result:r.trial?.result,marks:r.trial?.marks,
      grid:r.all.length,time:r.elapsed,lap:b.lap,off:b.mistake,top:r.topSpeed,jumps:b.jumps,bestJump:b.recordJump,
      times:r.times,rank:r.rank,close:r.battles,clean:r.clean,passes:r.passes,contacts:r.contacts,pushes:r.pushes,longest:r.longest}
  }
  function player(c){
    const race=app.race,b=race.me
    if(c.demo)return
    if(c.push&&b.charge===1&&b.brake<.06&&b.gas>.7&&road(b.s+105).safe>b.v+6){
      pulse(c,4,'KeyE')
    }
    if(!c.keys){
      const controls=ride(race)
      if(c.extra)controls.brake=clamp((b.v-road(b.s+b.v*.12).safe+.77-c.extra)*.87,0,1)
      if(!c.pad)return controls
      const x=controls.steer
      virtual.axes[0]=Math.sign(x)*(.12+.88*Math.abs(x))
      press(7,controls.gas);press(6,controls.brake)
      press(5,race.elapsed>47&&race.elapsed<51?1:0)
      return
    }
    if(c.handbrake){
      const trigger=race.elapsed>=c.handbrake&&race.elapsed<c.handbrake+.26
      key('Space',trigger)
      if(trigger&&mark('slide'))event('handbrake',{s:b.s})
    }
    if(race.elapsed-lastStep>(c.interval||.17)||lastStep<0){
      lastStep=race.elapsed
      const target=ride(race),base=road(b.s+b.v*.19)
      const steer=keys.has('Space')?Math.sign(base.k||target.steer||1):c.straight?0:Math.abs(target.steer)>.29?Math.sign(target.steer):0
      const brake=c.assist&&b.v>base.safe-.32
      command={gas:!brake,brake,steer}
      key('KeyW',!!command.gas)
      key('KeyS',!!command.brake)
      key('KeyA',steer<0);key('KeyD',steer>0)
    }
  }
  function control(){
    const c=get(),age=active-stageAt,st=app.state,r=app.race
    if(stage==='menu'&&age>4){
      if(index===0&&plan.menus) {app.action('how');advance('guide');return}
      if(c.paint!==undefined&&index!==visited){
        visited=index;tap('KeyG');advance('garage');return
      }
      advance('setup')
      if(c.demo){
        if(st.o.dusk!==(c.dusk||0))app.action('dusk')
        tap('KeyD');advance('ride');wasAt=0
      }else{
        Object.assign(st.o,{grid:1,level:1,assist:0,view:0,dusk:0,laps:0,quality:3,guide:1,ghost:1,stats:0,runUp:0,point:0})
        st.o.tilt=c.tilt||0
        for(const k of ['grid','level','assist','view','dusk','laps','quality','guide','ghost','stats','stage','runUp','point'])if(k in c)st.o[k]=c[k]
        app.action('mode'+(c.mode||0))
        if('seed' in c)app.setTestSeed(c.seed)
      }
    }else if(stage==='garage'){
      const selected=()=>document.querySelector('button.selected')?.dataset.action
      if(c.pose&&age<33){
        const pos=Math.floor(age/6)
        if(pos>0&&mark('pose'+pos)){
          if(pos===5)document.querySelector('button[data-action="pose"]').click()
          else tap('KeyV')
          event('stance',{name:document.getElementById('poseName').textContent})
        }
      }else if(c.tour&&age<28){
        const pos=Math.floor(age/4)
        if(pos>0&&mark('preview'+pos)){
          tap('ArrowRight')
          event('preview',{button:selected()})
        }
      }else if(age>4){
        for(let i=0;i<7&&selected()!=='livery-'+c.paint;i++)tap('ArrowRight')
        tap('Enter')
        event('color',{target:c.paint,applied:app.state.o.livery,status:app.state.status})
        if(app.state.status!=='title')tap('Escape')
        advance('menu')
      }
    }else if(stage==='guide'&&age>5){
      tap('Escape');app.action('options');advance('settings')
    }else if(stage==='settings'&&age>5){
      if(plan.mixer){tap('ArrowDown');tap('ArrowDown');tap('Enter');advance('mixer')}
      else{tap('Escape');plan.menus=false;advance('menu')}
    }else if(stage==='mixer'&&age>4){
      if(plan.musicTest){
        // Exercise one full streaming loop, a muted interval, a restart
        // and rapid cancellation. Only touches the isolated test profile.
        if(age<110)return
        if(mark('silent')){
          musicLevel=st.o.musicVolume
          app.action('set-musicVolume',0)
          event('music-off')
        }
        if(age<118)return
        if(mark('restore-music')){
          app.action('set-musicVolume',musicLevel)
          event('music-on',{volume:musicLevel})
        }
        if(age<125)return
        if(age<131){
          const i=Math.floor((age-125)*2)
          if(mark('toggle'+i))app.action('listen')
          return
        }
        if(st.preview!==null)app.action('listen')
      }
      app.action('listen');advance('listen')
    }else if(stage==='listen'){
      if(age>1&&mark('lower')){tap('ArrowDown');tap('ArrowLeft');event('lower',{volume:st.o.engineVolume})}
      if(age>2&&mark('switch')){tap('KeyV');event('sample-view',{view:document.getElementById('listenView')?.textContent})}
      if(age>3&&mark('restore')){tap('ArrowRight');event('restore',{volume:st.o.engineVolume})}
      if(age>6.5){
        event('audition',{mode:st.audioMode,preview:st.preview})
        tap('Escape');tap('Escape');plan.menus=false;advance('menu')
      }
    }else if(stage==='setup'&&age>5){
      if(c.pick!==undefined){
        document.querySelector('[data-action="pick-'+c.pick+'"]').click()
        event('pick',{expected:c.pick,chosen:st.o.stage});advance('picked');return
      }
      pulse(c,0,'Enter');advance('ride');wasAt=0;tour=1
    }else if(stage==='picked'&&age>4){
      tap('Enter');advance('ride');wasAt=0;tour=1
    }else if(stage==='ride'){
      if(st.status==='finish'){
        up()
        event('finish',report());advance('finish')
      }else if(st.status==='pause'){
        up();pauseFlags=new Set(flags);advance('paused')
      }else if(st.status==='driving'){
        if(c.demo&&st.s<wasAt-350){
          event('demo-finish');tap('Escape');end();return
        }
        wasAt=st.s
        if(r.me.lap>tour){tour=r.me.lap;event('lap',report())}
        if(r.trial?.last&&mark('gate'+r.trial.index))event('gate',{index:r.trial.index,hit:r.trial.last.hit,center:r.trial.last.center})
        if((c.until&&st.s>=c.until)||(c.forTime&&r.elapsed>=c.forTime)||age>(c.limit||700)){
          event('ride-end',report());end();return
        }
        if(!c.demo){
          if(c.rewinds){
            for(const seconds of c.rewinds)if(r.elapsed>=seconds&&mark('rewind'+seconds)){
              pulse(c,4,'KeyQ');lastStep=-1
              break
            }
          }
          if(r.me.s>4500&&r.me.s<4700&&mark('130R'))event('130R')
          if(r.elapsed>(c.pauseAt||21)&&c.pause&&mark('pause')){
            pulse(c,9,'Escape');up();pauseFlags=new Set(flags);advance('paused');return
          }
          if(r.elapsed>10&&c.recover&&mark('recovery')){pulse(c,2,'KeyR');event('recovery')}
          if(c.bankSwitch&&Math.abs(r.me.lean)>.071&&mark('leanSwitch')){pulse(c,3,'KeyV');event('lean-switch')}
          if(!c.holdView&&!c.bankSwitch&&r.elapsed>29&&mark('view1')){pulse(c,3,'KeyV');event('view1')}
          if(r.elapsed>47&&mark('back')){if(!c.pad)key('ShiftLeft',true);event('back')}
          if(r.elapsed>51)key('ShiftLeft',false)
          if(!c.holdView&&r.elapsed>68&&mark('view2')){pulse(c,3,'KeyV');event('view2')}
          if(r.elapsed>79&&mark('hide')){pulse(c,12,'KeyH');event('hide')}
          if(r.elapsed>85&&mark('show'))pulse(c,12,'KeyH')
          if(!c.holdView&&r.elapsed>97&&mark('view3')){pulse(c,3,'KeyV');event('view3')}
        }
        return player(c)
      }
    }else if(stage==='paused'&&age>5){
      pulse(c,9,'Escape');advance('ride');flags=pauseFlags||new Set();flags.add('pause')
    }else if(stage==='finish'&&age>7){
      if(c.replay){tap('ArrowDown');tap('Enter');advance('replay')}
      else if(c.next){
        tap('ArrowDown');tap('Enter');index++;advance('ride');tour=1
      }else if(c.select){tap('Escape');advance('select')}
      else end()
    }else if(stage==='select'&&age>5){
      tap('ArrowRight');tap('ArrowUp');advance('switch')
    }else if(stage==='switch'&&age>4){
      tap('Enter');index++;advance('ride');tour=1
    }else if(stage==='replay'){
      if(c.jump&&age>1&&mark('jump')){tap('KeyJ');event('jump-replay')}
      if(age>(c.jump?11:6)&&mark('hold')){tap('Space');tap('ArrowRight');event('seek')}
      if(age>(c.jump?13:10)&&mark('play')){tap('KeyV');tap('Space')}
      if(age>15&&mark('camera')){tap('KeyV');tap('ArrowLeft');event('camera')}
      if(age>19&&mark('skip')){tap('ArrowDown');event('next-highlight')}
      if(age>23&&mark('prior')){tap('ArrowUp');event('previous-highlight')}
      if(c.slow&&age>26&&mark('slow')){tap('KeyF');event('slow-finish')}
      if(c.slow&&age>36.4&&mark('freeze'))event('photo')
      if(age>(c.slow?41:28)){tap('Escape');end()}
    }
  }
  const frame=now=>{
    const dt=Math.max(0,(now-prior)/1000)
    prior=now
    if(!document.hidden&&dt>0&&dt<1)active+=dt
    const c=get(),r=app.race,before=r.me.s,seconds=r.elapsed,pushes=r.pushes
    if(c.pad){
      for(let i=0;i<16;i++)press(i,0)
      virtual.axes[0]=0
    }
    const disconnect=c.pad&&c.disconnect&&stage==='ride'&&r.elapsed>15&&mark('disconnect')
    if(disconnect)event('disconnect')
    app.setTestPad(c.pad&&!disconnect?virtual:null)
    const view=app.state.o.view,priorJumps=r.me.jumps
    const inputs=control()
    app.frame(Math.min(.12,dt),inputs,dt)
    audio.poll()
    if(view!==app.state.o.view&&app.state.status==='driving')event('changed-angle',{view:app.state.o.view,lean:r.me.lean*180/Math.PI,roll:world.roll*180/Math.PI})
    if(r===app.race){
      if(r.me.jumps>priorJumps)event('landing',{s:r.me.s,flight:r.me.jump,height:r.me.apex})
      if(r.pushes>pushes)event('push',{s:r.me.s})
      if(r.elapsed<seconds-.15)event('rewind',{seconds,before,after:r.me.s,elapsed:r.elapsed})
    }
    high=Math.max(high,dt)
    if(dt>.07)slow++
    frames++
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  return {read(){
    const {status,s,rank,o,clean,contacts,passes,audioMode,preview}=app.state
    const b=app.race.me
    const overflow=[]
    for(const e of document.querySelectorAll('button,h1,.manual,.bottom,.courseInfo,.scorecard,.raceData,.standings')){
      const box=e.getBoundingClientRect()
      if(box.top< -1||box.left< -1||box.right>innerWidth+1||box.bottom>innerHeight+1)overflow.push(e.dataset.action||e.className||e.tagName)
    }
    const value={active,frames,high,slow,audio:audio.read(),stage:get().name+'-'+stage,events,visible:!document.hidden,status,s,rank,clean,contacts,passes,view:o.view,
      point:o.point,livery:o.livery,pad:!!get().pad,audioMode,preview,overflow:overflow.length?overflow:undefined,delta:app.race.ghostDelta(),intro:app.race.practice?.intro,
      push:b.push,charge:b.charge,gear:b.gear,brake:b.brake,slip:b.slip,ready:document.getElementById('pushLabel')?.textContent,
      lean:b.lean*180/Math.PI,roll:world.roll*180/Math.PI,tilt:o.tilt,
      air:b.air,slide:b.slide,drift:b.drift,jumps:b.jumps,bestJump:b.recordJump,
      v:b.v,d:b.d,off:b.mistake,section:sectionAt(s).name,lap:b.lap,sim:app.race.elapsed,
      mode:app.race.options.mode,gateCount:app.race.trial?.index,hits:app.race.trial?.hits,stageName:app.race.trial?.course.name,
      res:world.renderer.domElement.width,tri:world.renderer.info.render.triangles,heap:performance.memory?.usedJSHeapSize,draw:world.renderer.info.render.calls}
    events=[];high=0;slow=0
    return value
  }}
}
