import * as T from '../three.js'
import {Studio} from './studio.js'
import {mobParts,creatureModel} from './folk.js'
import {guardian} from './guardians.js'
import {clamp,damp,TAU} from '../math.js'

// A small, transparent second viewport. Opening a book never moves the
// gameplay camera or advances enemies, effects, cooldowns or the clock.
export class Showcase {
  constructor() {
    const canvas=this.canvas=document.createElement('canvas')
    this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
    this.renderer.setClearColor(0,0)
    this.scene=new T.Scene()
    this.cam=new T.PerspectiveCamera(24,1,.044,64)
    this.studio=new Studio(this.scene)
    mobParts(this.studio)
    this.yaw=this.goal=0
    this.last=-1
    canvas.addEventListener('pointerdown',e=>{
      this.drag={id:e.pointerId,x:e.clientX,a:this.yaw}
      canvas.setPointerCapture(e.pointerId)
      e.stopPropagation()
    })
    canvas.addEventListener('pointermove',e=>{
      if(this.drag?.id!==e.pointerId)return
      this.yaw=this.goal=this.drag.a+(e.clientX-this.drag.x)*5.65/canvas.clientWidth
      this.draw()
    })
    canvas.addEventListener('lostpointercapture',()=>this.drag=null)
    canvas.addEventListener('wheel',e=>{
      e.preventDefault()
      this.goal+=Math.sign(e.deltaY||e.deltaX)*Math.PI/6
    },{passive:false})
  }
  display(parent,info,hidden) {
    const canvas=this.canvas
    if(canvas.parentNode!==parent)parent.append(canvas)
    this.info=info
    this.drag=null
    this.yaw=this.goal=-.09
    this.time=0
    this.last=-1
    canvas.classList.toggle('mystery',hidden)
    this.resize()
    this.draw()
  }
  resize() {
    const c=this.canvas
    if(!c.isConnected)return
    const aspect=this.cam.aspect=c.clientWidth/Math.max(1,c.clientHeight)
    this.cam.updateProjectionMatrix()
    const h=Math.min(538,Math.round(c.clientHeight*devicePixelRatio*1.14))
    this.renderer.setSize(Math.round(h*aspect),h,false)
  }
  rotate(sign=1) {
    this.goal+=sign*TAU*.25
  }
  tick(t,animate=true) {
    const dt=this.last<0?.032:clamp(t-this.last,0,.16)
    if(dt<.032)return
    this.last=t
    const moving=Math.abs(this.yaw-this.goal)>.002
    if(!animate&&!moving)return
    if(animate)this.time+=dt
    this.yaw=moving?damp(this.yaw,this.goal,10.3,dt):this.goal
    this.draw()
  }
  draw() {
    if(!this.info||!this.canvas.isConnected)return
    const {info,cam,studio:s,time}=this
    const {kind,def,boss,cy,height}=info
    const dist=height*.5/Math.tan(cam.fov*Math.PI/360)
    cam.position.set(0,cy+.086*dist,dist)
    cam.lookAt(0,cy,0)
    const flier=['bat','moth','prism','ember','witch','dragon'].includes(kind)
    const y=flier?Math.sin(time*3.1)*height*.025:0
    const f={...def,kind,x:0,y,vy:0,vx:.13,dir:1,step:time,age:0,hit:0,state:'roam',boss}
    s.push(0,0,0,0,this.yaw+.105*Math.sin(time*1.17),0)
    if(boss)guardian(s,f,time)
    else creatureModel(s,f,time)
    s.pop()
    s.flush()
    this.renderer.render(this.scene,cam)
  }
}
