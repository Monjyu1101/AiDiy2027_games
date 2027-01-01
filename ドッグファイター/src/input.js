import {clamp} from './math.js'
import {normalizeInput} from './sim/battle.js'

const FLIGHT=['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
  'ShiftLeft','ShiftRight','ControlLeft','ControlRight','Space','KeyR','KeyT','Tab','KeyF','KeyL','KeyC']
const MENU=['Enter','Space','ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Tab','Escape','NumpadEnter']
const padFlight={0:'Space',1:'KeyC',2:'KeyF',3:'KeyV',4:'KeyR',5:'KeyT',9:'Escape',10:'KeyL',11:'KeyZ',12:'KeyH',13:'KeyB'}
const padMenu={0:'Enter',1:'Escape',9:'Enter',12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight'}
const padPhoto={0:'Space',1:'Escape',3:'KeyH',5:'Tab',9:'Escape'}
const padReplay={...padMenu,0:'Space',3:'KeyV',9:'Space',2:'KeyH'}
const buttonForKey=Object.fromEntries(Object.entries(padFlight).map(([k,key])=>[key,Number(k)]))
export const isFlightKey=code=>FLIGHT.includes(code)

function deadZone(x,d) {
  const n=clamp((Math.abs(x)-d)/(1-d),0,1)
  return Math.sign(x)*(.46*n+.54*n*n)
}
const blank=()=>({roll:0,pitch:0,yaw:0,throttle:0})
export class Controls {
  constructor(app) {
    this.app=app
    this.held=new Set()
    this.tapped=new Set()
    this.buttons=new Set()
    this.padTaps=new Set()
    this.analog=blank()
    this.touches=new Map()
    this.blocked=false
    this.repeatAt=0
    this.repeatCode=null
    this.drag=null
    addEventListener('keydown',e=>{
      if(e.altKey||e.metaKey)return
      if (isFlightKey(e.code)||MENU.includes(e.code)||e.code==='F12')e.preventDefault()
      if(e.repeat&&!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))return
      this.app.unlock()
      this.app.usePad(false)
      if(!e.repeat) this.press(e.code)
      else if(this.app.menu.buttons.length)this.app.key(e.code)
    })
    addEventListener('keyup',e=>this.held.delete(e.code))
    addEventListener('blur',()=>{this.release();app.blur()})
    addEventListener('focus',()=>app.focus())
    addEventListener('pointerdown',e=>{
      app.unlock()
      app.usePad(false)
      const key=e.target.closest('[data-key]')?.dataset.key
      if(key) {
        e.preventDefault()
        e.target.setPointerCapture(e.pointerId)
        this.touches.set(e.pointerId,key)
        this.press(key)
      } else if(app.page==='photo') this.drag={x:e.clientX,y:e.clientY}
    })
    const releasePointer=e=>{
      if(this.touches.has(e.pointerId)) {
        const k=this.touches.get(e.pointerId)
        this.touches.delete(e.pointerId)
        if(![...this.touches.values()].includes(k))this.held.delete(k)
      }
      this.drag=null
    }
    addEventListener('pointerup',releasePointer)
    addEventListener('pointercancel',releasePointer)
    addEventListener('pointermove',e=>{
      if(this.drag&&app.page==='photo') {
        app.orbit((this.drag.x-e.clientX)*.009,(e.clientY-this.drag.y)*.007,0)
        this.drag={x:e.clientX,y:e.clientY}
      }
    })
    addEventListener('wheel',e=>{
      if(app.page==='photo')app.orbit(0,0,Math.sign(e.deltaY)*1.5)
    })
    const touches=document.querySelector('#touch')
    touches.innerHTML=[
      ['KeyW','▼'],['KeyS','▲'],['KeyA','◀'],['KeyD','▶'],['KeyR','追尾'],['Space','機銃'],
      ['KeyF','MSL'],['KeyC','FLR'],['Escape','Ⅱ'],['KeyV','視点'],['KeyL','水平'],['ShiftLeft','加速'],['ControlLeft','減速']
    ].map(([code,t])=>'<button data-key="'+code+'">'+t+'</button>').join('')
  }
  press(code) {
    this.app.activity()
    this.held.add(code)
    this.tapped.add(code)
    this.app.key(code)
  }
  release() {
    this.held.clear()
    this.tapped.clear()
    this.padTaps.clear()
    this.buttons.clear()
    this.touches.clear()
    this.analog=blank()
    this.drag=null
    this.blocked=true
  }
  down(k) {
    return this.held.has(k)||this.tapped.has(k)||this.padTaps.has(k)||
      (this.buttons.size>0&&this.buttons.has(buttonForKey[k]))
  }
  sample() {
    const pressed=k=>Number(this.down(k))
    const a=this.analog
    const input=normalizeInput({
      pitch:(pressed('KeyS')+pressed('ArrowDown')-pressed('KeyW')-pressed('ArrowUp')+a.pitch)*(this.app.profile.settings.flip?-1:1),
      roll:pressed('KeyD')+pressed('ArrowRight')-pressed('KeyA')-pressed('ArrowLeft')+a.roll,
      yaw:pressed('KeyE')-pressed('KeyQ')+a.yaw,
      throttle:pressed('ShiftLeft')+pressed('ShiftRight')-pressed('ControlLeft')-pressed('ControlRight')+a.throttle,
      level:this.down('KeyL'),follow:this.down('KeyR'),gun:this.down('Space'),
      cycle:this.down('KeyT')||this.down('Tab'),missile:this.down('KeyF'),flare:this.down('KeyC')
    })
    this.tapped.clear()
    this.padTaps.clear()
    return input
  }
  poll(now) {
    const pads=navigator.getGamepads?.()
    const pad=pads&&[...pads].find(p=>p?.connected&&p.mapping==='standard')
    if(!pad) {
      if(this.buttons.size||this.app.gamepad||Object.values(this.analog).some(Boolean)) {
        const inUse=this.app.gamepad
        this.padTaps.clear()
        this.buttons.clear()
        this.analog=blank()
        this.app.usePad(false)
        if(inUse&&this.app.page==='play'&&!this.app.sim.result) {
          this.app.pause()
          this.app.notice('ゲームパッドの接続が切れたため一時停止しました。')
        }
      }
      return
    }
    const {app}=this
    const pressed=new Set()
    for(let i=0;i<pad.buttons.length;i++) if(pad.buttons[i].pressed) pressed.add(i)
    if(this.blocked) {
      if(pressed.size===0)this.blocked=false
      return
    }
    const page=app.page
    const flight=page==='play'||page==='demo'
    const mapping=flight?padFlight:page==='photo'?padPhoto:page==='replay'?padReplay:padMenu
    const dead=[.08,.15,.24,.32][app.profile.settings.stick]
    this.analog={
      roll:deadZone(pad.axes[0]||0,dead),
      pitch:deadZone(pad.axes[1]||0,dead),
      yaw:deadZone(pad.axes[2]||0,dead),
      throttle:(pad.buttons[7]?.value||0)-(pad.buttons[6]?.value||0)
    }
    if(!flight&&page!=='photo') {
      if(this.analog.roll>.55)pressed.add(15)
      if(this.analog.roll<-.55)pressed.add(14)
      if(this.analog.pitch>.55)pressed.add(13)
      if(this.analog.pitch<-.55)pressed.add(12)
    }
    if((flight||page==='photo') && Object.values(this.analog).some(v=>Math.abs(v)>.29)) {
      if(!app.gamepad)app.unlock()
      app.usePad(true)
      app.activity()
      if(page==='demo')app.key('KeyR')
    }
    for(const k of pressed) {
      const cmd=page==='demo'&&k===0?'Enter':mapping[k]
      if(!cmd)continue
      const fresh=!this.buttons.has(k)
      if(fresh||(!flight&&k>=12&&this.repeatCode===k&&now>this.repeatAt)) {
        app.usePad(true)
        app.unlock()
        app.activity()
        if(flight)this.padTaps.add(cmd)
        app.key(cmd)
        this.repeatCode=k
        this.repeatAt=now+(fresh?405:155)
        if(page!==app.page)return
      }
    }
    if(!this.blocked)this.buttons=pressed
  }
}
