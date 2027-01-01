// Tests the visible window through the same input state as a keyboard.
// Never runs in the distributed game. A real user can take over at any time.
export class Tour {
  constructor(app) {
    this.app=app
    this.plan=null
    this.count=0
    this.clock=0
    this.step=0
    this.throttle=30
    this.holds=new Set()
    this.stage=-1
    this.keyframe={}
    this.active=false
    const animate=app.animate.bind(app)
    app.animate=t=>{
      if(this.active) this.drive(t)
      animate(t)
    }
    for(const action of ['keydown','pointerdown','gamepadconnected']) {
      addEventListener(action,()=>this.cancel(),true)
    }
  }
  status() {
    return {tour:this.active?this.plan:'',leg:this.step,tests:this.count,limited:this.app.testCap??30,
      keys:[...this.holds].join(','),gates:this.app.sim?.gateIndex,missed:this.app.sim?.missed,
      lesson:this.app.sim?.lesson,checkpoint:this.app.profile.checkpoint?.stage,age:this.app.age}
  }
  cancel() {
    for(const k of this.holds)this.app.input.held.delete(k)
    this.holds.clear()
    this.active=false
  }
  set(mode) {
    this.cancel()
    if(!mode)return
    this.active=true
    this.plan=mode
    this.clock=performance.now()
    this.last=0
    this.step=0
    this.keyframe={}
    this.stage=-1
    this.app.home()
    this.count++
    console.info('LIVE TOUR',mode,this.count)
  }
  tap(k) {
    this.app.input.press(k)
    this.app.input.held.delete(k)
  }
  take(keys) {
    const input=this.app.input
    for(const k of this.holds) if(!keys.includes(k)) {
      this.holds.delete(k)
      input.held.delete(k)
    }
    for(const k of keys) if(!input.held.has(k)) {
      this.holds.add(k)
      input.press(k)
    }
  }
  choose(id) {
    const m=this.app.menu
    const el=m.buttons.find(el=>el.dataset.act===id)
    if(el)el.click()
    else throw Error('Missing button '+id+' '+this.app.page)
  }
  once(k) {
    if(this.keyframe[k])return false
    this.keyframe[k]=true
    return true
  }
  drive(now) {
    if(this.last&&now-this.last<25)return
    this.last=now
    const a=this.app,s=a.sim,page=a.page,t=s?.time||0
    const age=a.age
    if(this.lastPage!==page||this.lastSim!==s) {
      console.info('LIVE TOUR page',page,this.plan,'stage',s?.config.stage,'time',t,'score',s?.score,'hp',s?.player.hp)
      this.lastPage=page
      this.lastSim=s
    }
    if((now-this.clock)>550000) {
      console.warn('LIVE TOUR timeout',page)
      this.cancel()
      a.startDemo()
      return
    }
    if(page==='home'&&age>2.7) {
      const id={training:'school',campaign:'campaign',race:'flight',free:'flight',duel:'battle',storm:'battle',rush:'battle',ace:'battle'}[this.plan]
      if(!id) {this.cancel();a.startDemo();return}
      this.choose(id)
    } else if(page==='sortie'&&age>1.5) {
      if(this.plan==='campaign'&&a.draft.resume)this.choose('set-resume')
      if(this.plan==='rush'&&this.once('rush'))this.choose('set-battle')
      if(this.plan==='ace'&&this.once('ace')){
        this.choose('set-battle')
        this.choose('set-battle')
        this.choose('set-sky')
      }
      if(this.plan==='race'&&a.draft.mode!=='trial')this.choose('set-flight')
      if(this.plan==='duel'&&this.once('duel')) {
        for(let i=0;i<6;i++)this.choose('set-count')
        this.choose('set-sky')
      }
      if(this.plan==='storm'&&this.once('storm')) {
        for(let i=0;i<5;i++)this.choose('set-count')
        for(let i=0;i<2;i++)this.choose('set-sky')
        this.choose('set-stage')
      }
      if(age>4.6)this.choose('launch')
    } else if(page==='play') {
      if(s.result){this.take([]);return}
      const keys=[],stage=s.config.stage
      if(stage!==this.stage) {
        this.stage=stage
        this.step++
        this.keyframe={}
      }
      if(s.mode==='school') {
        if(!s.lessonNext) {
          if(s.lesson===0)keys.push('KeyA')
          if(s.lesson===1)keys.push('KeyS')
          if(s.lesson===2)keys.push('ShiftLeft')
          if(s.lesson===3)keys.push('KeyL')
          if(s.lesson===4)keys.push('KeyR','Space')
          if(s.lesson===5) {keys.push('KeyR');if(s.locked)keys.push('KeyF')}
          if(s.lesson===6)keys.push('KeyC')
        }
      } else if(s.mode==='trial') {
        keys.push('KeyR')
        if(s.player.speed<225)keys.push('ShiftLeft')
      } else if(s.mode==='flight') {
        if(t<6)keys.push('ShiftLeft')
        if(t>.3&&t<.82)keys.push('KeyW')
        if(t>4&&t<5.25)keys.push('KeyD')
        if(t>6&&t<9)keys.push('KeyA')
        if(t>13&&t<15)keys.push('KeyS')
        if(t>18&&t<20)keys.push('KeyL')
        if(t>27&&t<30)keys.push('ControlLeft')
        if(t>32&&t<40)keys.push('KeyD')
        if(t>49){this.take([]);this.tap('Escape');return}
      } else {
        const e=s.target,p=s.player
        if(t>1.62)keys.push('KeyR')
        if(e?.range>1900&&p.speed<262)keys.push('ShiftLeft')
        if(e?.range<845&&p.speed>172)keys.push('ControlLeft')
        if(e?.range<1250&&e.tracked===0&&p.heat<.86)keys.push('Space')
        if(s.locked&&p.ammo>0&&e.tracked===0&&e.range>1040&&t>1.69&&!p.launchWait)keys.push('KeyF')
        if(s.incoming&&s.incoming.distance<1000&&!p.flareWait)keys.push('KeyC')
      }
      if(s.mode!=='school'){
        if(t>7&&this.once('cabin'))this.tap('KeyV')
        if(t>13.6&&this.once('chase'))this.tap('KeyV')
        if(t>14.7&&t<15.7)keys.push('KeyZ')
        if(t>25&&t<26.4)keys.push('KeyB')
      }
      if((this.plan==='campaign'&&stage===1||this.plan==='free')&&t>5.4&&this.once('pause')) {
        this.take([]);this.tap('Escape');return
      }
      if(t>194) {this.cancel();a.startDemo();return}
      this.take(keys)
    } else if(page==='pause'&&age>1.55) {
      if(t>48)this.finish()
      else if(this.once('photo'))this.choose('photo')
      else if(this.once('settings'))this.choose('settings')
      else this.tap('Escape')
    } else if(page==='photo') {
      this.take(age>1&&age<3.2?['ArrowRight']:[])
      if(age>4.15&&s.remaining&&this.once('enemy'))this.tap('Tab')
      if(age>6.8) {this.take([]);this.tap('Escape')}
    } else if(page==='settings') {
      if(age>1&&this.once('set'))this.tap('ArrowRight')
      if(age>2.9)this.tap('Escape')
    } else if(page==='results'&&age>3.3) {
      if(s.config.stage===0&&a.tape&&this.once('replay'))this.choose('replay')
      else if(a.awards?.checkpoint)this.choose('next')
      else this.finish()
    } else if(page==='replay') {
      if(age>1&&this.once('view'))this.tap('KeyV')
      if(age>2&&this.once('view2'))this.tap('KeyV')
      if(age>3&&this.once('missile'))this.tap('KeyV')
      if(age>4.2&&this.once('slower'))this.tap('ArrowDown')
      if(age>5.6&&this.once('back'))this.tap('ArrowLeft')
      if(age>8&&this.once('next'))this.tap('ArrowRight')
      if(age>9.6&&this.once('hidden'))this.tap('KeyH')
      if(age>13.7)this.tap('Escape')
    }
  }
  finish() {
    console.info('LIVE TOUR finished',this.plan)
    this.take([])
    const next={campaign:'training',training:'storm',storm:'free',free:'duel',duel:'ace',ace:'campaign',race:'free',rush:'campaign'}
    this.set(next[this.plan])
  }
}
