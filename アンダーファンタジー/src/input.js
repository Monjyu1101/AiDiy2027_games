import {actions,USE,keyName} from './sim/keys.js'
import {icon} from './ui/icons.js'

const nav = new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'])
const confirm = new Set(['Enter','Space','KeyZ'])
const gamepad={0:'jump',1:'dash',2:'attack',3:'magic',4:'map',5:'shop',6:'dash',7:'attack',
  9:'Escape',12:'up',13:'down',14:'left',15:'right'}
const menuPad={0:'Enter',1:'Escape',2:'KeyD',3:'KeyT',4:'KeyQ',5:'Tab',9:'Escape',
  12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight'}
const photoPad={...menuPad,2:'KeyH',3:'KeyR',4:'Minus',6:'Minus',7:'Equal'}
const padNames={jump:'A',dash:'B',attack:'X',magic:'Y',map:'LB',shop:'RB',
  left:'←',right:'→',up:'↑',down:'↓'}
const bits=Object.fromEntries(actions.map(([k,,,,b])=>[k,b]))

export class Input {
  constructor(app) {
    this.app=app
    this.down=new Map()
    this.keys=new Set()
    this.padDown=new Set()
    this.taps=0
    this.drag=null
    this.pad=null
    this.rumbleAt=0
    this.touch=document.querySelector('#touch')
    this.touchActive=navigator.maxTouchPoints>0
    this.touch.innerHTML=[
      ['left','prev'],['right','next'],['up','jump'],['down','jump'],
      ['attack','sword'],['jump','jump'],['dash','dash'],['magic','wand']
    ].map(([id,pic])=>'<button class="touch-'+id+'" data-control="'+id+'" aria-label="'+
      actions.find(r=>r[0]===id)[1]+'">'+icon(pic)+'</button>').join('')
    addEventListener('keydown',e=>{
      if(e.altKey || e.metaKey || e.ctrlKey || e.isComposing)return
      const code=e.code==='NumpadEnter'?'Enter':e.code
      if(!code || code==='Unidentified')return
      if(code!=='F11' && code!=='F5')e.preventDefault()
      if(e.repeat||this.keys.has(e.code)){
        if(app.photo?.active && nav.has(code))app.photo.key(code)
        else if(!app.demo && !app.binding && app.page!=='play' && nav.has(code)) app.menu.navigate(code)
        return
      }
      this.keys.add(e.code)
      this.usePad(false)
      this.press('k'+e.code,code)
    })
    addEventListener('keyup',e=>{this.keys.delete(e.code);this.lift('k'+e.code)})
    addEventListener('pointerdown',e=>this.pointer(e))
    addEventListener('pointermove',e=>this.dragMove(e))
    addEventListener('pointerup',e=>this.endPointer(e))
    addEventListener('pointercancel',e=>this.endPointer(e))
    addEventListener('contextmenu',e=>e.preventDefault())
    addEventListener('blur',()=>{this.keys.clear();this.background=true})
    addEventListener('focus',()=>{this.background=false;app.audio?.focus(true)})
    addEventListener('gamepaddisconnected',()=>{if(app.pad && app.page==='play')app.pause()})
  }

  usePad(pad,pointer=false) {
    const a=this.app
    if(a.pad!==pad) {
      a.pad=pad
      a.hud?.visible()
      if(a.photo?.active)a.photo.labels()
    }
    // Do not replace a button between pointerdown and click.
    if(!pointer && a.menu.pad!==pad && !a.demo && !a.binding && !['boot','play','photo'].includes(a.page)) {
      a.menu.show(a.menu.current,false)
    }
  }
  name(id) {
    return this.app.pad?padNames[id]:keyName(this.app.settings.keys[id])
  }
  action(code) {
    const k=this.app.settings.keys
    if(code==='Enter')return 'use'
    return Object.keys(k).find(a=>k[a]===code) ||
      actions.find(row=>row[3]===code)?.[0] ||
      (code==='ShiftRight'?'dash':null)
  }
  release() {
    this.taps=0
    this.down.clear()
    this.drag=null
    for(const el of this.touch.children)el.classList.remove('pressed')
    this.repeat=null
  }
  lift(source) {this.down.delete(source)}
  sample() {
    let state=this.taps
    this.taps=0
    for(const b of this.down.values())state|=b
    return state
  }
  press(source,code,id=null) {
    const a=this.app
    a.audio?.unlock()
    if(a.binding) {
      if(code==='Escape')return a.back()
      if(!source.startsWith('k')||!a.profile.bind(a.binding,code)) {
        a.notice('矢印、英数字、Shift、Space などのキーを押してください。')
        return
      }
      a.binding=''
      a.menu.show(a.menu.current,false)
      a.cue('select')
      return
    }
    if(code==='F12') {
      a.photo?.active?a.photo.take():window.desktop?.picture().then(file=>a.notice(file?'ピクチャに保存しました':'画像を保存できませんでした'))
      return
    }
    if(a.photo?.active)return a.photo.key(code)
    if(a.demo) {
      if(code==='Escape')return a.home()
      if(confirm.has(code))a.takeOver()
      return
    }
    if(code==='Escape'||code==='KeyP'&&a.page==='play'&&!this.action(code)) {
      a.back()
      return
    }
    if(a.page==='play') {
      if(code==='F2')return a.preview?a.finishPreview():a.photo?.enter()
      const action=id||this.action(code)
      if(action==='use'&&a.game.nearMona)return a.act('shop')
      if(!action&&code==='KeyB')return a.act('atlas')
      if(action==='shop'||action==='map')return a.act(action)
      const bit=action==='use'?USE:bits[action]
      if (bit) {
        this.down.set(source,bit)
        this.taps|=bit
      }
      return
    }
    if(a.page==='shop'&&code==='KeyT')return a.act('preview')
    if(a.page==='shop'&&(code==='KeyR'||code==='PageDown'||source.startsWith('b')&&code==='KeyD'))return a.act('rack')
    if(a.page==='shop'&&(code==='Tab'||code===a.settings.keys.shop&&!nav.has(code)&&!confirm.has(code)))return a.back()
    if(a.page==='map'&&(code==='KeyQ'||code===a.settings.keys.map&&!nav.has(code)&&!confirm.has(code)))return a.back()
    if(a.page==='pause'&&code==='F2')return a.photo.enter()
    if(a.page==='pause'&&code==='KeyB')return a.act('atlas')
    if(a.page==='atlas'){
      if(code==='KeyB')return a.back()
      if(['KeyQ','KeyE','Tab'].includes(code)){
        a.showcase?.rotate(code==='KeyQ'?-1:1)
        a.cue('cursor')
        return
      }
    }
    if(a.page==='home'&&code==='KeyD')return a.demoStart?.()
    if(nav.has(code))return a.menu.navigate(code)
    if(confirm.has(code))return a.act(a.menu.current)
    if(code==='Tab')return a.menu.navigate('ArrowRight')
    if(code==='KeyX'||code==='Backspace')a.back()
  }
  pointer(e) {
    const {app}=this
    app.audio?.unlock()
    this.usePad(false,true)
    if(e.pointerType==='touch'&&!this.touchActive) {this.touchActive=true;app.hud?.visible()}
    if(app.page!=='play'||app.photo?.active)return
    if(e.target.closest('[data-hud]'))return
    if(app.demo) {app.takeOver?.();return}
    const node=e.target.closest('[data-control]')
    const id=node?.dataset.control
    if(node) {
      e.preventDefault()
      node.classList.add('pressed')
      node.setPointerCapture(e.pointerId)
      this.press('p'+e.pointerId,null,id)
      return
    }
    if(e.pointerType==='mouse') {
      const a=['attack','magic','jump'][e.button]
      if(a)this.press('m'+e.button,null,a)
    }
  }
  dragMove(e) {
    if(e.pointerType!=='mouse')return
    if(e.buttons && this.app.page==='play') {
      for(const [i,mask,id] of [[0,1,'attack'],[1,4,'magic'],[2,2,'jump']]) {
        if(!(e.buttons&mask))this.lift('m'+i)
      }
    }
  }
  endPointer(e) {
    this.lift('p'+e.pointerId)
    e.target.closest('[data-control]')?.classList.remove('pressed')
    if(e.pointerType==='mouse')for(let i=0;i<3;i++)this.lift('m'+i)
  }
  poll(dt) {
    const {app}=this
    const pad=navigator.getGamepads?.()?.find(p=>p?.connected&&p.mapping==='standard')
    if(!pad) {
      if(this.pad) {
        this.padDown.clear()
        this.pad=null
        this.release()
        this.usePad(false)
      }
      return
    }
    this.pad=pad
    const current=new Set()
    for(const [i,b] of pad.buttons.entries()) if(b.pressed||b.value>.55)current.add(i)
    if(pad.axes[0]<-.51)current.add(14)
    if(pad.axes[0]>.51)current.add(15)
    if(pad.axes[1]<-.54)current.add(12)
    if(pad.axes[1]>.54)current.add(13)
    if(this.background&&!app.test) {this.padDown=current;return}
    for(const i of this.padDown) if(!current.has(i)) {
      this.lift('b'+i)
      if(this.repeat?.i===i)this.repeat=null
    }
    for(const i of current) {
      if(this.padDown.has(i)) continue
      this.usePad(true)
      const playing=app.page==='play' && !app.photo?.active
      const key=playing&&!app.demo?gamepad[i]:app.photo?.active?photoPad[i]:menuPad[i]
      if(!key)continue
      if(!playing&&(nav.has(key)||app.photo?.active&&['Minus','Equal'].includes(key)))this.repeat={i,key,t:.4}
      if(playing&&key!=='Escape'&&!app.demo) this.press('b'+i,null,key)
      else this.press('b'+i,key)
    }
    if(this.repeat && (this.repeat.t-=dt)<=0 && app.page!=='play'){
      if(app.photo?.active)app.photo.key(this.repeat.key)
      else app.menu.navigate(this.repeat.key)
      this.repeat.t=.122
    }
    this.padDown=current
  }
  event(e) {
    if(!this.pad || !this.app.pad || !this.app.settings.rumble) return
    const t=performance.now()
    if(t-this.rumbleAt<93)return
    const heavy=e.type==='hurt' || e.type==='crash'
    if(!heavy && !['hit','dash','victory'].includes(e.type))return
    this.rumbleAt=t
    this.pad.vibrationActuator?.playEffect?.('dual-rumble',{
      duration:heavy?164:63,strongMagnitude:heavy?.55:.13,weakMagnitude:heavy?.8:.26
    })?.catch(()=>{})
  }
}
