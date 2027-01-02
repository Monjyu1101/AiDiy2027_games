import {Vector3,Quaternion} from './three.js'
import {DT,Battle,normalizeInput} from './sim/battle.js'
import {demoInput} from './sim/pilots.js'
import {Recorder,Playback} from './sim/replay.js'
import {Director} from './render/director.js'
import {Quality} from './render/quality.js'
import {Profile} from './profile.js'
import {Controls,isFlightKey} from './input.js'
import {Menu} from './ui/menu.js'
import {HUD} from './ui/hud.js'
import {formatTime} from './ui/pages.js'
import {Sound} from './audio/sound.js'
import {sortieMusic} from './audio/music.js'
import {clamp,mod} from './math.js'
import {basis} from './sim/flight.js'

const byId=k=>document.getElementById(k)
const RATE=[.25,.5,1,1.5,2]
const lessonButtons=['左スティック左右','左スティック上下','RT','左押し込み','LB + A','LB + X','B']
const tilt=new Quaternion()
const Z=new Vector3(0,0,1)
const nameOfMode=['後方','コックピット','旋回','ミサイル追跡']

export class Game {
  constructor(view,{test=false,live=false,demo=false}={}) {
    this.view=view
    this.terrain=view.assets.field
    this.test=test
    this.live=live
    this.dirty=true
    this.focused=true
    this.director=new Director(view)
    this.quality=new Quality(view)
    this.profile=new Profile(localStorage)
    this.settings=this.profile.settings
    this.sound=new Sound(this.settings,!!test||live)
    this.gamepad=false
    this.menu=new Menu(byId('screen'),this)
    this.hud=new HUD(byId('hud'))
    this.input=new Controls(this)
    this.draft=null
    this.page=''
    this.tab=0
    this.returnTo='home'
    this.demoCycle=0
    this.demoManual=false
    this.age=0
    this.elapsed=0
    this.acc=0
    this.end=0
    this.frames=0
    this.fps=0
    this.fpsAt=0
    this.fpsCount=0
    this.last=0
    this.nextFrame=0
    this.cap=0
    this.sim=null
    this.playback=null
    this.showHud=true
    this.replayHud=true
    this.tape=null
    this.idle=0
    this.activeRun=''
    this.preview=null
    this.messageTimer=0
    this.lastPage=''
    this.photo=null
    this.heldDemo=false
    this.photoHidden=false
    this.saving=false
    this.demoOverride=null
    addEventListener('resize',()=>this.resize())
    addEventListener('visibilitychange',()=>{if(document.hidden&&!this.test&&!this.live)this.blur()})
    this.resize()
    this.quality.set(this.settings.quality)
    this.home()
    if(demo||live)this.startDemo()
  }
  unlock() {this.sound.start()}
  usePad(yes) {
    if(yes===this.gamepad)return
    this.gamepad=yes
    if(this.menu.buttons.length||['photo','replay'].includes(this.page)) {
      this.menu.render(this.menu.focusId)
      if(this.page==='photo')this.menu.root.querySelector('.photoGuide').hidden=this.photoHidden
    }
  }
  activity() {this.idle=0}
  blur() {
    if(this.test||this.live)return
    this.focused=false
    this.sound.suspend(true)
    if(this.page==='play'&&!this.sim.result)this.pause()
    if(this.page==='replay')this.replayPaused=true
  }
  focus() {
    this.focused=true
    this.sound.suspend(false)
    this.last=0
    this.activity()
  }
  resize() {
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
    this.hud.resize(w,h)
    this.quality.probe()
    this.quality.apply()
    this.dirty=true
  }
  notice(text,life=2400) {
    const el=byId('notice')
    el.textContent=text
    el.classList.add('show')
    clearTimeout(this.messageTimer)
    this.messageTimer=setTimeout(()=>el.classList.remove('show'),life)
  }
  setPage(page,focus='') {
    this.lastPage=this.page
    this.page=page
    this.age=this.idle=0
    this.dirty=true
    this.input.release()
    this.menu.render(focus)
    const fly=['play','demo','replay'].includes(page)
    document.body.classList.toggle('flying',fly)
    byId('touch').classList.toggle('show',page==='play')
    byId('notice').classList.remove('show')
    if(!fly&&page!=='photo'&&page!=='pause')this.hud.clear()
  }
  home(focus='campaign') {
    this.preview=null
    this.sim=null
    this.tape=null
    this.activeRun=''
    this.playback=null
    this.photo=null
    this.sound.resetFlight()
    this.sound.musicMode('menu')
    this.director.reset()
    this.showHud=true
    this.setPage('home',focus)
  }
  openSortie(mode) {
    const {assist,difficulty,paint}=this.settings
    const resume=mode==='campaign'?this.profile.checkpoint:null
    this.draft={mode,stage:0,difficulty,assist,paint,sky:0,count:3,hp:100,baseScore:0,baseKills:0,ghost:1,
      resume:!!resume,...resume}
    this.sim=null
    this.sound.musicMode('menu')
    this.setPage('sortie')
    this.previewAircraft()
  }
  previewAircraft() {
    const d=this.draft
    const battle=this.preview=new Battle(this.terrain,{...d,mode:'flight',stage:d.mode==='trial'||d.mode==='school'?0:d.stage,
      sky:d.mode==='campaign'?d.stage:d.sky})
    battle.player.pos.y+=715
    this.previewPos=battle.player.pos.clone()
    this.previewQ=battle.player.q.clone()
    this.previewClock=0
    this.director.reset(2)
    this.quality.set(this.settings.quality,true)
  }
  adjust(keyName,amount,total) {
    if(this.page==='sortie') {
      const d=this.draft
      if(keyName==='resume') {
        d.resume=!d.resume
        if(d.resume)Object.assign(d,this.profile.checkpoint)
        else Object.assign(d,{stage:0,hp:100,baseScore:0,baseKills:0,
          assist:this.settings.assist,difficulty:this.settings.difficulty})
      } else if(keyName==='flight') d.mode=d.mode==='trial'?'flight':'trial'
      else if(keyName==='battle') {
        const modes=['battle','rush','ace']
        d.mode=modes[mod(modes.indexOf(d.mode)+amount,modes.length)]
      }
      else if(keyName==='count')d.count=1+mod(d.count-1+amount,total)
      else d[keyName]=mod(d[keyName]+amount,total)
      if(keyName==='paint'&&this.preview)this.preview.config.paint=d.paint
      else if(['stage','sky','flight','resume'].includes(keyName))this.previewAircraft()
    } else if(this.page==='settings') {
      const v=this.settings[keyName]+amount
      this.profile.update({[keyName]:['music','volume','engine','weapon','alarm'].includes(keyName)?clamp(v,0,total-1):mod(v,total)})
      this.sound.apply()
      if(keyName==='voice'&&this.settings.voice) {
        if(this.sound.voice)this.sound.speak('アストラ63、出撃準備完了。')
        else this.notice('日本語のローカル音声を利用できません。')
      }
      if(keyName==='quality')this.quality.set(this.settings.quality)
      if(keyName==='rate'||keyName==='quality')this.quality.probe()
      if(['volume','engine','weapon','range','alarm'].includes(keyName))this.sound.preview(keyName)
      this.dirty=true
    }
  }
  action(id) {
    if(['campaign','battle','flight','school'].includes(id))this.openSortie(id)
    else if(id==='launch') {
      const d=this.draft
      if(d.mode!=='school')this.profile.update({assist:d.assist,difficulty:d.difficulty,paint:d.paint})
      this.start(d)
    } else if(id==='home')this.home()
    else if(id==='demo')this.startDemo()
    else if(id==='quit')window.desktop?.quit()
    else if(id==='audition') {
      const v=this.settings
      if(this.sound.previewing)this.sound.resetFlight()
      else if(!v.volume)this.notice('効果音全体の音量が 0% です。')
      else if(!v.engine&&!v.weapon&&!v.alarm)this.notice('エンジン・兵装・警報の音量がすべて 0% です。')
      else if(!this.sound.mix?.samples)this.notice('効果音素材を読み込めませんでした。')
      else this.sound.previewMix()
    }
    else if(id==='fullscreen')window.desktop?.fullscreen()
    else if(['settings','controls','records'].includes(id)) {
      this.returnTo=this.page
      this.tab=id==='controls'&&this.gamepad?1:0
      this.setPage(id)
    } else if(id==='resume')this.resume()
    else if(id==='photo')this.enterPhoto()
    else if(id==='restart')this.start(this.sim.config)
    else if(id==='next')this.start(this.awards.checkpoint)
    else if(id==='replay')this.replay(this.tape,'results')
    else if(id==='lastReplay')this.replay(this.profile.last,'records')
  }
  back() {
    this.sound.ui('back')
    const page=this.page
    if(page==='home')return
    if(page==='pause')this.resume()
    else if(page==='photo')this.leavePhoto()
    else if(page==='replay')this.leaveReplay()
    else if(page==='demo')this.home('demo')
    else if(page==='play')this.pause()
    else if(['settings','controls','records'].includes(page)) {
      if(this.returnTo==='pause')this.setPage('pause',page)
      else this.home(page)
    } else if(page==='sortie')this.home(this.draft.mode==='trial'?'flight':['rush','ace'].includes(this.draft.mode)?'battle':this.draft.mode)
    else this.home()
  }
  start(config,demo=false) {
    this.sound.resetFlight()
    this.preview=null
    this.tape=null
    this.playback=null
    this.awards=null
    this.activeRun=demo?'demo':'play'
    this.demoManual=false
    this.heldDemo=false
    this.showHud=true
    this.acc=this.end=0
    const seed=this.test?90071:Math.floor(Math.random()*2147483647)
    this.sim=new Battle(this.terrain,{...config,seed},(e,sim)=>this.event(e,sim))
    if(this.sim.course&&config.ghost)this.sim.course.compare(this.profile.read('ghost.'+config.assist))
    this.recording=!demo&&!['school','flight'].includes(config.mode)?new Recorder(this.sim.config):null
    this.director.reset(demo?0:this.settings.view)
    this.quality.set(this.settings.quality)
    this.hud.reset()
    this.setPage(this.activeRun)
    this.sound.musicMode(sortieMusic(this.sim))
    if(!demo&&config.mode!=='school')this.sound.speak(this.sim.mission.radio)
  }
  startDemo() {
    const cycle=this.demoCycle++
    this.start({mode:'campaign',stage:cycle%4,difficulty:cycle%3===2?1:0,assist:0,paint:Math.floor(cycle/2)%3},true)
  }
  event(e,sim) {
    this.director.effects.event(e,sim)
    this.hud.event(e,sim)
    if(e.type==='wave'&&e.wave===3)this.sound.musicMode(sortieMusic(sim))
    this.sound.event(e,sim,this.page==='replay'?RATE[this.replayRate]:1)
    if(e.type==='finish'&&this.page==='play'&&!this.heldDemo) {
      this.tape=this.recording?.tape()||null
      this.awards=this.profile.record(sim,this.tape)
    }
  }
  pause() {
    if(this.page!=='play'||this.sim.result)return
    this.sound.resetFlight()
    this.setPage('pause')
  }
  resume() {
    this.last=0
    this.setPage('play')
  }
  enterPhoto() {
    this.photo={yaw:.36,pitch:.22,radius:22.5,subject:0,old:this.director.mode}
    this.photoHidden=false
    this.director.reset(2,true)
    this.hud.clear()
    this.setPage('photo')
  }
  leavePhoto() {
    this.director.reset(this.photo.old,true)
    this.photo=null
    this.setPage('pause','photo')
  }
  orbit(x,y,z) {
    const p=this.photo
    if(!p)return
    p.yaw+=x
    p.pitch=clamp(p.pitch+y,-1.36,1.36)
    p.radius=clamp(p.radius+z,p.subject===0?12:21,116)
    this.dirty=true
  }
  async picture() {
    if(this.saving||this.test||this.live)return
    this.saving=true
    const photo=this.page==='photo'
    if(photo)this.menu.root.style.visibility='hidden'
    byId('notice').classList.remove('show')
    try {
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const file=await window.desktop?.picture()
      if(file)this.sound.ui('camera')
      this.notice(file?'画像を保存しました　ピクチャ / ドッグファイター / '+file:'画像を保存できませんでした。')
    } finally {
      if(photo)this.menu.root.style.visibility=''
      this.saving=false
    }
  }
  replay(tape,origin) {
    let recording
    try {
      recording=new Playback(this.terrain,tape,(e,s)=>this.event(e,s))
    } catch {
      this.notice('リプレイを読み込めませんでした。')
      return
    }
    this.sound.resetFlight()
    this.replayOrigin=origin
    this.savedSim=this.sim
    this.playback=recording
    this.sim=recording.sim
    this.end=this.acc=0
    this.replayRate=2
    this.replayPaused=false
    this.replayHud=true
    this.replayUIUntil=3.4
    this.showHud=true
    this.hud.reset()
    this.director.reset(0)
    this.quality.set(this.settings.quality)
    this.setPage('replay')
    this.sound.musicMode(sortieMusic(this.sim))
  }
  leaveReplay() {
    this.playback=null
    this.sim=this.savedSim
    this.savedSim=null
    this.sound.resetFlight()
    this.hud.clear()
    if(this.replayOrigin==='records') {
      this.sound.musicMode('menu')
      this.setPage('records','lastReplay')
    } else {
      this.sound.musicMode(sortieMusic(this.sim))
      this.director.reset(2)
      this.setPage('results','replay')
    }
  }
  seek(t) {
    this.sound.resetFlight()
    this.sim=this.playback.seek(t)
    this.sound.musicMode(sortieMusic(this.sim))
    this.hud.reset()
    this.director.reset(this.director.mode)
    this.dirty=true
    this.end=this.acc=0
  }
  key(code) {
    if(code==='F12')return void this.picture()
    if(this.menu.buttons.length) {this.menu.key(code);return}
    if(this.page==='photo') {
      if(code==='Escape')this.leavePhoto()
      if(code==='KeyH') {
        this.photoHidden=!this.photoHidden
        this.menu.root.querySelector('.photoGuide').hidden=this.photoHidden
      }
      if(code==='Tab') {
        const p=this.photo
        p.subject=mod(p.subject+1,1+this.sim.enemies.filter(e=>e.alive).length)
        this.orbit(0,0,0)
      }
      if(code==='Space'||code==='Enter')void this.picture()
      return
    }
    if(this.page==='replay') {
      this.replayUIUntil=this.age+3.25
      if(code==='Escape') {this.leaveReplay();return}
      if(code==='KeyH')this.showHud=!this.showHud
      if(code==='Space'||code==='KeyP'||code==='Enter') {
        if(this.playback.done) {this.seek(0);this.replayPaused=false}
        else {
          this.replayPaused=!this.replayPaused
          if(this.replayPaused)this.sound.resetFlight()
        }
      }
      if(code==='ArrowRight'||code==='ArrowLeft')this.seek(this.sim.time+(code==='ArrowRight'?5:-5))
      if(code==='ArrowDown'||code==='ArrowUp')this.replayRate=clamp(this.replayRate+(code==='ArrowDown'?-1:1),0,4)
      if(code==='KeyV')this.director.reset((this.director.mode+1)%4,true)
      this.dirty=true
      return
    }
    if(this.page==='demo') {
      if(code==='Escape'||code==='KeyP') {this.home('demo');return}
      if(code==='Enter'||code==='NumpadEnter') {this.start({mode:'campaign',stage:0,assist:this.settings.assist,difficulty:this.settings.difficulty,paint:this.settings.paint});return}
      if(isFlightKey(code)&&!this.sim.result) {
        this.heldDemo=true
        this.activeRun='play'
        this.director.reset(this.settings.view)
        this.page='play'
        this.menu.render()
        byId('touch').classList.add('show')
        this.notice('操縦を引き継ぎました。この飛行は記録に残りません。')
      }
    }
    if(this.page!=='play'&&this.page!=='demo')return
    if(code==='KeyV') {
      this.demoManual=true
      this.director.mode=this.director.mode===0?1:0
    }
    if(code==='KeyH')this.showHud=!this.showHud
    if(code==='Escape'||code==='KeyP')this.pause()
    if(this.sim.result&&(code==='Enter'||code==='Space')&&this.page==='play')this.debrief()
  }
  debrief() {
    this.sound.fly(null)
    if(this.heldDemo) {this.home();return}
    this.director.reset(2)
    this.setPage('results')
  }
  updatePreview(dt) {
    const sim=this.preview
    const p=sim.player
    this.previewClock+=dt
    const t=this.previewClock
    const a=.29+Math.sin(t*.37)*.15
    p.q.copy(this.previewQ).multiply(tilt.setFromAxisAngle(Z,a))
    basis(p)
    p.pos.copy(this.previewPos).addScaledVector(p.forward,Math.sin(t*.095)*1253)
    p.pos.y+=Math.sin(t*.4)*44
    this.director.show(sim,dt,{time:t,yaw:2.15+Math.sin(t*.168)*.45,pitch:.207+Math.sin(t*.29)*.083,
      radius:28.8*Math.max(1,1.6*innerHeight/innerWidth),fov:45,preview:true,level:.86})
  }
  photoFrame(dt) {
    const input=this.input
    const p=this.photo
    const x=Number(input.down('ArrowRight'))-Number(input.down('ArrowLeft'))+input.analog.roll
    const y=Number(input.down('ArrowUp'))-Number(input.down('ArrowDown'))-input.analog.pitch
    const z=Number(input.down('Minus'))-Number(input.down('Equal'))-input.analog.throttle
    if(x||y||z)this.orbit(x*dt*1.46,y*dt,dt*z*22)
    input.tapped.clear()
    if(!this.dirty)return
    const subjects=[this.sim.player,...this.sim.enemies.filter(e=>e.alive)]
    this.hud.clear()
    this.director.show(this.sim,dt,{...p,focus:subjects[p.subject],level:.88,shake:false})
    this.dirty=false
  }
  simulate(dt,input=null) {
    const sim=this.sim,replay=this.page==='replay',demo=this.page==='demo'
    if(replay&&this.replayPaused)return
    const span=dt*(replay?RATE[this.replayRate]:1)
    this.acc+=span
    while(this.acc+1e-9>=DT&&!sim.result) {
      if(replay) {
        if(this.playback.done)break
        this.playback.step()
      } else {
        const pilot=demo?normalizeInput(demoInput(sim)):input||this.input.sample()
        this.recording?.push(pilot)
        sim.step(pilot)
      }
      this.acc-=DT
    }
    if(sim.result||(replay&&this.playback.done)) {
      this.end+=this.acc
      this.acc=0
      if(replay) {
        if(this.end>1.9)this.replayPaused=true
      } else if(demo&&this.end>2.9)this.startDemo()
      else if(!demo&&this.end>1.91)this.debrief()
    } else if (demo&&sim.time>104)this.startDemo()
  }
  updateReplayUI() {
    const el=byId('elapsed')
    if(!el)return
    this.menu.root.style.visibility=this.showHud?'':'hidden'
    this.menu.root.classList.toggle('minimal',this.age>this.replayUIUntil&&!this.replayPaused)
    const t=this.sim.time,total=this.playback.duration
    el.style.width=(100*t/Math.max(.001,total))+'%'
    byId('clipTime').textContent=formatTime(t)+' / '+formatTime(total)
    byId('clipSpeed').textContent=this.replayPaused?'一時停止':'× '+RATE[this.replayRate].toFixed(2)
    byId('clipEye').textContent=nameOfMode[this.director.mode]
  }
  drawFlight(dt) {
    const sim=this.sim,d=this.director
    const demo=this.page==='demo',replay=this.page==='replay'
    const t=sim.time+this.end
    const phase=t%29
    if(demo&&!this.demoManual) {
      d.mode=phase<7?0:phase<12?1:phase<17?0:phase<21?2:0
      if(this.demoOverride!=null)d.mode=this.demoOverride
    }
    if(sim.result&&!replay&&this.end>.2)d.mode=2
    const opt={time:t,shake:!!this.settings.shake,zoom:this.input.down('KeyZ'),rear:this.input.down('KeyB')}
    if(d.mode===2||d.mode===3) {
      opt.radius=sim.player.alive?24:84
      opt.pitch=.32
      opt.yaw=t*.27+.62
      opt.level=.83
      if(d.mode===3)opt.missile=sim.missiles.find(m=>m.friendly)||null
    }
    d.show(sim,dt,opt)
    this.hud.draw(sim,d,{demo,replay,hide:!this.showHud||!!sim.result,compact:!!this.settings.hud,
      rear:opt.rear,hints:this.settings.hints,caption:this.settings.caption,pad:this.gamepad,time:t,showFollow:!demo&&!replay,
      flip:this.settings.flip,lessonKey:this.gamepad?lessonButtons[sim.lesson]:null})
    if(sim.result&&!replay&&this.end>.44) {
      const h=this.hud
      h.g.pill(sim.result.won?'MISSION CLEAR':sim.result.reason==='ground'?'CRASH':'SHOT DOWN',h.w*.5,h.h*.34,28)
    }
    if(replay)this.updateReplayUI()
    this.sound.fly(replay&&this.replayPaused||sim.result?null:sim,d.cockpit,d.view.camera,replay?RATE[this.replayRate]:1)
  }
  frame(dt,forced=null) {
    this.frames++
    this.menu.refreshSampler()
    this.age+=dt
    this.idle+=dt
    this.elapsed+=dt
    const page=this.page
    if(page==='home') {
      if(this.settings.demo&&this.idle>25&&this.focused)this.startDemo()
    } else if(page==='sortie')this.updatePreview(dt)
    else if(page==='photo')this.photoFrame(dt)
    else if(page==='results'&&this.sim) {
      const sim=this.sim
      const focus=sim.player.alive?sim.player:sim.enemies.find(e=>e.alive)
      this.director.show(sim,dt,{time:sim.time+2+this.age,yaw:2.11+this.age*.08,pitch:.28,focus,
        level:.88,radius:focus?.id?38:25})
    } else if(page==='play'||page==='demo'||page==='replay') {
      this.simulate(dt,forced)
      if(this.page===page)this.drawFlight(dt)
    } else if(this.sim&&this.dirty) {
      this.director.show(this.sim,dt)
      this.dirty=false
    }
  }
  animate(now) {
    const dt=this.last?(now-this.last)*.001:1/60
    const preview=['sortie','results'].includes(this.page)
    const active=['play','demo','replay'].includes(this.page)
    const pref=this.live?(this.testCap??30):[0,30,60][this.settings.rate]
    const cap=preview?30:pref||this.quality.cadence
    // Preserve fractional vsync intervals on 75, 90, 120 and 144 Hz
    // displays. A simple elapsed-time cutoff would turn 75 into 37.5.
    const period=1000/cap
    if(!this.last||this.cap!==cap||now-this.nextFrame>period*1.6)this.nextFrame=now
    this.cap=cap
    if(this.last&&now<this.nextFrame-1.6)return
    this.nextFrame=Math.max(this.nextFrame+period,now+period*.42)
    this.last=now
    if(!this.focused&&!this.live&&!this.test)return
    this.input.poll(now)
    this.fpsCount++
    if(!this.fpsAt)this.fpsAt=now
    if(now-this.fpsAt>1800) {
      this.fps=1000*this.fpsCount/(now-this.fpsAt)
      this.fpsCount=0;this.fpsAt=now
    }
    if(active||preview)this.quality.sample(dt,cap,active&&!pref)
    this.frame(clamp(dt,0,.113))
  }
}
