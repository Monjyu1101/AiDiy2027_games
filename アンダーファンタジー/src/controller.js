import {View} from './render/view.js'
import {Quality} from './render/quality.js'
import {Gallery} from './render/assets.js'
import {World} from './sim/world.js'
import {stage} from './sim/stages.js'
import {Circuit} from './sim/circuit.js'
import {Preview} from './sim/preview.js'
import {journey,depart,outfit} from './sim/journey.js'
import {offer} from './sim/items.js'
import {pinInfo} from './sim/charms.js'
import {code,nameOf,COUNT} from './sim/lands.js'
import {DT,defaults} from './sim/keys.js'
import {Profile} from './profile.js'
import {Menu} from './ui/menu.js'
import {Hud} from './ui/hud.js'
import {Photo} from './ui/photo.js'
import {Input} from './input.js'
import {Tour} from './tour.js'
import {Sound} from './audio/sound.js'
import {OPTIONS} from './ui/pages.js'
import {clamp,mod} from './math.js'

export class Game {
  constructor() {
    this.launched=performance.now()
    this.stages=[]
    this.clock=0
    this.acc=0
    this.guide=0
    this.stack=[]
    this.pad=false
    this.profile=new Profile()
    this.settings=this.profile.settings
    this.quality=new Quality()
    this.menu=new Menu(this)
    this.input=new Input(this)
    this.page='boot'
    this.saveWait=.32
    this.demo=false
    this.preview=null
  }
  async boot() {
    const gallery=this.gallery=new Gallery()
    const query=new URLSearchParams(location.search)
    this.test=query.has('test')
    this.audio=new Sound(this)
    document.body.classList.toggle('testing',this.test)
    const progress=document.querySelector('#progress')
    progress.value=.12
    this.view=new View(document.querySelector('#world'),gallery)
    this.hud=new Hud(this)
    this.photo=new Photo(this)
    this.stages.push(performance.now()-this.launched)
    progress.value=.36
    await gallery.load('dew','title','honey','luna','chime','mona','dawn')
    this.stages.push(performance.now()-this.launched)
    this.resize()
    progress.value=.94
    this.home()
    if(query.has('demo'))this.demoStart()
    document.querySelector('#boot').hidden=true
    this.startup=performance.now()-this.launched
    if(this.test) window.check=(await import('../tools/check/lab.js')).laboratory(this)
    else if(this.page==='home')this.prime()
    window.addEventListener('beforeunload',()=>this.save())
    window.addEventListener('resize',()=>this.resize())
    window.addEventListener('blur',()=>this.blur())
    this.last=performance.now()
    const frame=now=>{
      const dt=clamp((now-this.last)*.001,0,.09)
      this.last=now
      this.update(dt)
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }
  async prime(){
    // Title art fills the window. Compile the first cave underneath once
    // its geometry is ready, unless the player already started playing.
    const candidate=new World(this.profile.read()||journey())
    const warmed=await this.view.workshop.preview(candidate.map,candidate.h.x).firstView
    if(!warmed || this.game || !['home','choose'].includes(this.page))return false
    await new Promise(r=>requestIdleCallback(r,{timeout:390}))
    if(this.game || !['home','choose'].includes(this.page))return false
    this.view.draw(candidate,0,0,{snap:true})
    return true
  }
  prepareNext(g){
    const i=g.data.stage+(g.rematch?3:1)
    if(i>=COUNT||this.game!==g)return
    this.view.workshop.preview(stage(i))
  }
  resize() {
    this.view.scenery=this.settings.glitter
    this.quality.reset(this.settings.quality,innerHeight*devicePixelRatio)
    this.view.size(innerWidth,innerHeight,this.quality.limit)
    this.hud?.resize()
    if(this.page==='atlas'){this.showcase?.resize();this.showcase?.draw()}
    if(this.game && this.page!=='home') this.draw(0)
  }
  cue(name) {this.audio?.play(name)}
  notice(text) {
    const el=document.getElementById('toast')
    el.textContent=text
    el.className='show'
    clearTimeout(this.noticeTime)
    this.noticeTime=setTimeout(()=>{el.className='';el.textContent=''},2000)
  }
  save() {
    if(!this.game||this.demo||this.practice||this.sandbox||this.preview) return true
    if(this.race&&!this.race.unsaved){
      this.game.changed=false
      return true
    }
    const ok=this.profile.save(this.race?.source||this.game.data)
    if(this.race&&ok)this.race.unsaved=false
    if(!ok) this.notice('記録できません。保存先を確認してください。')
    this.game.changed=!ok
    this.saveWait=ok?.43:4
    return ok
  }
  blur() {
    this.input?.release()
    if(this.test)return
    if(this.page==='play'&&!this.demo)this.pause()
    this.save()
    this.audio?.focus(false)
  }
  show(page,sel,transition=true) {
    this.page=page
    this.binding=''
    this.input?.release()
    this.menu.show(sel,transition)
    this.hud?.visible()
    this.audio?.scene()
    document.body.classList.toggle('less',!this.settings.glitter)
  }
  front(page,sel) {
    this.stack.length=0
    this.show(page,sel)
  }
  push(page,sel) {
    if(page==='shop')this.shopPins=false
    this.stack.push({page:this.page,sel:this.menu.current})
    this.show(page,sel)
  }
  back() {
    if(this.photo?.active)return this.photo.exit()
    if(this.binding) {
      this.binding=''
      this.menu.show(this.menu.current,false)
      return
    }
    if(this.page==='play')return this.pause()
    if(this.page==='home')return this.push('quit','back')
    this.cue('cancel')
    if(!this.stack.length) {
      if(this.race) {
        if(this.race.done||this.page==='lost')return this.leaveCircuit()
        return this.push('withdraw','back')
      }
      if(this.page==='lost'||this.page==='result'||this.page==='ending') this.act('home')
      return
    }
    const {page,sel}=this.stack.pop()
    this.show(page,sel,false)
    if(page==='play') {
      this.acc=0
      this.draw(0)
    }
  }
  home() {
    this.preview=null
    this.race=this.outside=null
    this.shopPins=false
    this.lastBeast=null
    this.hud?.fx.reset()
    this.demo=false
    this.practice=false
    this.game=null
    this.guide=0
    this.front('home')
  }
  demoStart() {
    this.demo=new Tour(this)
    this.start(journey())
    this.cue('depart')
  }
  takeOver() {
    if(!this.demo)return
    this.practice=true
    this.demo=false
    this.input.release()
    this.hud.visible()
    this.menu.show(this.menu.current,false)
    this.cue('select')
    this.notice('デモから交代しました。この冒険は保存されません。')
    this.acc=0
    this.draw(0)
  }
  pause() {
    if(this.page!=='play')return
    if(this.preview)return this.finishPreview()
    if(this.demo)return this.home()
    this.save()
    this.cue('open')
    this.push('pause','back')
  }
  start(data) {
    this.lastBeast=null
    this.acc=0
    this.game=new World(data,!!this.race)
    this.view.load(this.game)
    this.hud?.reset()
    this.front(this.game.state==='play'?'play':this.game.state)
    this.draw(0)
    this.save()
    if(!this.test) {
      const g=this.game
      setTimeout(()=>this.prepareNext(g),1250)
    }
  }
  play(index=0) {
    if(this.race)return false
    const p=this.game.data
    if(!depart(p,index))return false
    this.start(p)
    this.cue('depart')
    return true
  }
  enterCircuit() {
    if(this.demo||!this.game?.data.complete||!this.save())return
    if(!this.race) {
      const previous=this.stack.at(-1)||{page:'map',sel:'race'}
      this.outside={game:this.game,stack:this.stack.slice(0,-1),...previous}
    }
    this.race=new Circuit(this.outside.game.data)
    this.start(this.race.book)
    this.cue('depart')
  }
  leaveCircuit() {
    if(!this.outside)return
    const {game,page,sel,stack}=this.outside
    const saved=this.save()
    this.race=this.outside=null
    this.game=game
    if(!saved)game.changed=true
    this.stack=stack
    this.view.load(game)
    this.hud.reset()
    this.acc=0
    this.show(page,sel)
    this.draw(0)
  }
  adjust(key,d) {
    const opt=OPTIONS.find(row=>row[0]===key)
    if(!opt)return
    const s=this.settings, value=s[key]
    s[key]=opt[2]?mod(value+d,opt[2].length):typeof value==='boolean'?!value:clamp(value+d*5,0,100)
    this.profile.configure()
    this.audio?.volume()
    this.view.scenery=this.settings.glitter
    this.cue('cursor')
    document.body.classList.toggle('less',!s.glitter)
    this.menu.show('set-'+key,false)
    if(key==='quality')this.resize()
  }
  beginPreview() {
    if(this.demo||this.preview||this.page!=='shop')return
    const mirror=Preview.open(this.game,this.menu.current)
    if(!mirror) {
      this.cue('error')
      return
    }
    if(this.game.changed)this.save()
    const v=this.view
    mirror.camera={cx:v.cx,cy:v.cy,height:v.height,footing:v.footing,face:v.face,shake:v.shake}
    this.preview=mirror
    this.game=mirror.game
    v.game=this.game
    this.acc=0
    this.hud.reset()
    this.show('play',null,false)
    this.cue('depart')
    this.draw(0)
  }
  finishPreview() {
    if(!this.preview)return
    const {original,selection,camera}=this.preview
    this.preview=null
    this.game=original
    this.acc=0
    Object.assign(this.view,camera,{game:original,snap:false})
    this.hud.reset()
    this.show('shop',selection)
    this.draw(0)
    this.cue('open')
    document.getElementById('speech').textContent='時間を戻したよ。使い心地はどう？'
  }
  purchase() {
    if(this.page!=='shop')return
    if(this.shopPins) {
      const id=this.menu.current.slice(4)
      const q=pinInfo(this.game.data,id)
      if(!q)return
      if(!this.game.pin(id)) {
        this.cue('error')
        document.getElementById('speech').textContent=q.locked?q.reason+'だよ。':q.reason+' で買えるよ。'
        return
      }
      this.events(this.game.read())
      this.save()
      this.draw(0)
      this.menu.show('pin-'+id,false,q.worn?'はずしたよ。またいつでも付けられるよ。':q.item.name+'を装備したよ！')
      return
    }
    const key=this.menu.current.slice(5)
    const q=offer(this.game.data,key)
    if(!q)return
    if(!this.game.buy(key)) {
      this.cue('error')
      document.getElementById('speech').textContent=q.full?'もう最大まで磨いたよ。':
        key==='milk'&&q.reason==='ハート満タン'?'今は元気いっぱいだね！':q.reason+' で買えるよ。'
      return
    }
    this.events(this.game.read())
    this.save()
    this.draw(0)
    const receipt=q.item.instant?'ごくごく。元気が戻ったね！':q.item.name+' が Lv.'+(q.lv+1)+' に！'
    this.menu.show('item-'+key,false,receipt)
  }
  act(id) {
    if(!id) return
    if(this.preview)return this.finishPreview()
    if(id==='preview')return this.beginPreview()
    const p=this.game?.data
    if(id==='back')return this.back()
    if(id==='spin'||id.startsWith('beast-')){
      this.showcase?.rotate(1)
      this.cue('cursor')
      return
    }
    if(id.startsWith('log-'))return this.act('atlas')
    if(id==='rack' && this.page==='shop') {
      this.cue('cursor')
      this.shopPins=!this.shopPins
      this.menu.show(this.shopPins?'pin-'+(p.pin||'pool'):'item-blade',false)
      return
    }
    if(id==='buy'||id.startsWith('item-')||id.startsWith('pin-'))return this.purchase()
    if(id.startsWith('set-'))return this.adjust(id.slice(4),1)
    if(id.startsWith('tip-')){
      this.guide=Number(id.slice(4))
      this.cue('cursor')
      this.menu.show(id,false)
      return
    }
    this.cue('select')
    if(id.startsWith('slot-')){
      this.book=Number(id.slice(5))
      if(this.profile.preview(this.book))return this.push('book')
      this.profile.select(this.book)
      return this.push('choose')
    }
    if(id.startsWith('bind-')) {
      this.binding=id.slice(5)
      this.menu.show(id,false)
      return
    }
    if(id.startsWith('mode-')) {
      this.demo=false
      this.start(journey(id.slice(5)))
      this.cue('depart')
      return
    }
    if(id.startsWith('color-')) {
      if(outfit(p,Number(id.slice(6)))) {
        this.draw(0)
        this.save()
        this.menu.show(id,false)
      }
      return
    }
    if(id.startsWith('gate-')) {
      this.gate=Number(id.slice(5))
      if(this.gate>p.unlocked)return
      if(this.gate===p.stage&&!p.run.result && this.game.state==='play')return this.back()
      this.push('travel','travel-yes')
      return
    }
    switch(id) {
      case 'race':if(p?.complete&&!this.race&&!this.demo)this.push('race','race-go');break
      case 'race-go':case 'race-again':this.enterCircuit();break
      case 'race-exit':this.leaveCircuit();break
      case 'withdraw':this.push('withdraw','back');break
      case 'start': {
        const data=this.profile.read()
        if(data) this.start(data)
        else this.push('choose')
        break
      }
      case 'continue':
        this.profile.select(this.book)
        this.start(this.profile.read())
        break
      case 'new':this.push('replace','back'); break
      case 'replace-yes':
        this.profile.select(this.book)
        this.push('choose')
        break
      case 'travel-yes':this.play(this.gate);break
      case 'photo':this.photo.enter();break
      case 'retry':
        if(this.game.retry()) {
          this.hud?.reset()
          this.front('play')
          this.save()
          this.draw(0)
        }
        break
      case 'next':
        if(this.race) {
          if(this.race.next()){
            this.start(this.race.book)
            this.cue('depart')
          }
        } else if(p.stage===COUNT-1) this.front('ending')
        else this.play(p.stage+1)
        break
      case 'shop':
        if(!this.game||this.game.state!=='play')return
        this.cue('open')
        this.push('shop')
        break
      case 'home':
        if(this.race)return this.push('withdraw','back')
        if(this.save())this.home()
        break
      case 'guide':
        this.guide=0
        this.push('guide')
        break
      case 'quit':this.push('quit','back');break
      case 'bye':window.desktop?.quit();break
      case 'reset-keys':
        this.settings.keys=defaults()
        this.profile.configure()
        this.menu.show('reset-keys',false)
        break
      default:
        if(['books','map','keys','settings','wardrobe','atlas','records'].includes(id))this.push(id)
    }
  }
  events(list) {
    for(const e of list) {
      this.audio?.event(e)
      this.hud?.event(e)
      this.input?.event(e)
    }
  }
  update(dt) {
    this.clock+=dt
    this.input?.poll(dt)
    if (this.page==='shop') this.menu.tick(this.settings.glitter?this.clock:1)
    if (this.page==='atlas')this.menu.tick(this.clock)
    if (this.test && !this.live) return
    if(this.page==='play' && this.quality.frame(dt)) {
      this.view.size(innerWidth,innerHeight,this.quality.limit)
    }
    if(this.demo)this.demo.update(dt)
    else if(this.page==='play') this.advance(dt)
  }
  advance(dt) {
    const g=this.game
    this.acc+=dt
    while(this.acc>=DT && g.state==='play' && !this.preview?.done) {
      this.acc-=DT
      if(this.demo) {
        this.demo.play(g)
        if(this.demo.id)break
      }else g.step(this.input.sample())
    }
    if(this.preview?.done)return this.finishPreview()
    this.events(g.read())
    this.audio.footsteps(g.h)
    this.draw(dt)
    if(this.preview)return
    this.saveWait-=dt
    if(g.state!=='play') {
      if(this.race&&g.state==='result')this.race.record(g)
      this.save()
      this.front(g.state)
    } else if(this.demo?.id)this.demo.order()
    else if(!this.demo && g.changed && this.saveWait<=0)this.save()
  }
  draw(dt,shot) {
    if(!this.game)return
    if(this.photo?.active)return this.photo.draw()
    this.view.draw(this.game,dt,this.game.time,shot)
    this.hud?.draw(dt)
  }
}
