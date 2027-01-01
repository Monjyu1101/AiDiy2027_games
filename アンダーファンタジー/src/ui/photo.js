import {icon} from './icons.js'
import {clamp,mod} from '../math.js'

const controls={
  left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',
  plus:'Equal',minus:'Minus',snap:'Enter',subject:'Tab',center:'KeyR',leave:'Escape',hide:'KeyH'
}
const button=(name,text,kind='')=>'<button data-photo="'+name+'" class="'+kind+'">'+text+'</button>'
const map={
  ArrowLeft:[-.085,0,1],ArrowRight:[.085,0,1],ArrowUp:[0,.05,1],ArrowDown:[0,-.05,1],
  Equal:[0,0,.9],NumpadAdd:[0,0,.9],Minus:[0,0,1.11],NumpadSubtract:[0,0,1.11]
}
export class Photo {
  constructor(app) {
    this.app=app
    const el=this.el=document.createElement('aside')
    el.id='lens'
    el.hidden=true
    el.innerHTML='<div class="lens-head">'+icon('camera')+' 星灯りの写真館　<span>ドラッグで回転　右ドラッグで移動　ホイールで拡大</span></div>'+
      '<div class="lens-bar">'+button('leave','戻る <small>Esc</small>')+button('subject','被写体 <small>Tab</small>')+
      button('minus','－','lens-arrow')+button('plus','＋','lens-arrow')+
      button('snap',icon('camera')+' 撮影 <small>F12</small>','shutter')+
      button('center','リセット <small>R</small>')+button('hide','表示切替 <small>H</small>')+'</div>'
    document.getElementById('toast').before(el)
    el.addEventListener('click',e=>{
      const id=e.target.closest('[data-photo]')?.dataset.photo
      if(id)this.key(controls[id])
    })
    el.addEventListener('pointerdown',e=>{
      if(e.target.closest('button'))return
      this.drag={x:e.clientX,y:e.clientY,pointer:e.pointerId,pan:e.button===2 || e.shiftKey}
      el.setPointerCapture(e.pointerId)
    })
    el.addEventListener('pointermove',e=>{
      const d=this.drag
      if(!this.active||!d||d.pointer!==e.pointerId)return
      const u=(e.clientX-d.x)/innerHeight,y=(e.clientY-d.y)/innerHeight
      d.x=e.clientX;d.y=e.clientY
      if(d.pan) {
        this.pose.x-=u*this.pose.height
        this.pose.y+=y*this.pose.height
        this.turn(0,0,1)
      }else this.turn(-1.76*u,1.24*y,1)
    })
    const release=()=>{this.drag=null}
    el.addEventListener('pointerup',release)
    el.addEventListener('pointercancel',release)
    el.addEventListener('wheel',e=>{
      if(!this.active)return
      e.preventDefault()
      this.turn(0,0,Math.exp(clamp(e.deltaY,-150,150)*.00139))
    },{passive:false})
    el.addEventListener('dblclick',e=>{if(!e.target.closest('button'))this.key('KeyH')})
  }
  get active() {return this.app.page==='photo'}
  labels() {
    const pad=this.app.pad
    this.el.querySelector('.lens-head span').textContent=pad?
      '十字キーで回転　LT / RT で距離を調整':'ドラッグで回転　右ドラッグで移動　ホイールで拡大'
    const keys=pad?['B','RB','A','Y','X']:['Esc','Tab','F12','R','H']
    Array.from(this.el.querySelectorAll('small')).forEach((el,i)=>{el.textContent=keys[i]})
  }
  enter() {
    const a=this.app,g=a.game
    if(!g || !['play','pause'].includes(a.page) || a.demo)return
    const h=g.h
    this.back={x:a.view.cx,y:a.view.cy,height:a.view.height,face:a.view.face,footing:a.view.footing}
    this.targets=[{x:h.x+.14*h.dir,y:h.y+1,height:3.47,turn:.138*h.dir,tilt:.096}]
    const m=g.map.merchant
    if(m&&Math.abs(h.x-m.x)<a.view.width*.52)
      this.targets.push({x:m.x-.06,y:m.y+1.48,height:3.28,turn:0,tilt:.119})
    for(const f of g.foes) if(!f.dead&&Math.abs(f.x-h.x)<a.view.width*.58+2) {
      this.targets.push({x:f.x,y:f.y+f.h*.57,height:f.boss?5.89:3.36,turn:f.dir*.196,tilt:.135})
    }
    this.targets.push({x:a.view.cx,y:a.view.cy,height:a.view.height,turn:0,tilt:.151})
    this.index=0
    this.labels()
    this.pose={...this.targets[0],snap:true}
    this.el.hidden=false
    this.el.classList.remove('plain')
    this.drag=null
    a.push('photo')
    a.cue('open')
    this.draw()
  }
  exit() {
    if(!this.active)return
    const a=this.app,v=a.view
    this.drag=null
    this.el.hidden=true
    this.pose=null
    const b=this.back
    v.cx=b.x;v.cy=b.y;v.height=b.height;v.face=b.face;v.footing=b.footing
    v.snap=false
    const {page,sel}=a.stack.pop()
    a.show(page,sel,false)
    a.cue('cancel')
    a.acc=0
    a.draw(0)
  }
  key(code) {
    if(!this.active)return
    if(code==='Escape'||code==='F2')return this.exit()
    if(code==='KeyH')return this.el.classList.toggle('plain')
    if(code==='Enter'||code==='Space')return this.take()
    if(code==='Tab'||code==='KeyR') {
      this.index=code==='Tab'?mod(this.index+1,this.targets.length):0
      this.pose={...this.targets[this.index],snap:true}
      this.app.cue('cursor')
      return this.draw()
    }
    if(map[code])this.turn(...map[code])
  }
  turn(x,y,scale) {
    const p=this.pose,g=this.app.game
    p.turn=clamp(p.turn+x,-.995,.995)
    p.tilt=clamp(p.tilt+y,-.076,.62)
    p.height=clamp(p.height*scale,2.23,10.9)
    p.x=clamp(p.x,Math.max(.14,g.h.x-13),Math.min(g.map.width,g.h.x+13))
    p.y=clamp(p.y,-.4,10.8)
    this.draw()
  }
  draw() {
    if(!this.active)return
    const a=this.app,v=a.view,g=a.game,fx=a.hud.fx
    v.draw(g,0,g.time,this.pose)
    fx.c.clearRect(0,0,v.w,v.h)
    fx.field(g,v,fx.clock)
    fx.swing(g,v)
  }
  async take() {
    if(!this.active || this.busy)return
    this.busy=true
    const a=this.app,v=a.view,fx=a.hud.fx
    try {
      const out=document.createElement('canvas')
      const r=Math.min(2560/Math.max(v.w,v.h),Math.sqrt(4100000/(v.w*v.h)))
      out.width=Math.round(r*v.w)
      out.height=Math.round(r*v.h)
      const ctx=out.getContext('2d',{alpha:false})
      try {
        v.renderer.setSize(out.width,out.height,false)
        this.draw()
        ctx.drawImage(v.canvas,0,0,out.width,out.height)
        ctx.drawImage(fx.canvas,0,0,out.width,out.height)
      } finally {
        v.size(innerWidth,innerHeight,a.quality.limit)
        this.draw()
      }
      const blob=await new Promise(done=>out.toBlob(done,'image/png'))
      const name=await window.desktop.photograph(new Uint8Array(await blob.arrayBuffer()))
      if(!name)throw Error('Photo capture failed')
      a.cue('select')
      a.notice('ピクチャに保存しました　'+out.width+' × '+out.height)
      return name
    } catch {
      a.notice('写真を保存できませんでした。')
    } finally {
      this.busy=false
    }
  }
}
