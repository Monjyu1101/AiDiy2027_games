import * as T from '../three.js'
import {Studio} from './studio.js'
import {Gallery,skybox} from './assets.js'
import {Cave} from './cave.js'
import {Workshop} from './workshop.js'
import {Shadows} from './shadows.js'
import {traveler,travelerParts} from './traveler.js'
import {creatureModel,mobParts} from './folk.js'
import {guardian} from './guardians.js'
import {relics} from './relics.js'
import {ambient} from './ambient.js'
import {clamp,damp,sat} from '../math.js'

const v=new T.Vector3()
export class View {
  constructor(canvas,gallery=new Gallery()) {
    this.gallery=gallery
    this.canvas=canvas
    const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    renderer.setClearColor(0xc6edff)
    this.scene=new T.Scene()
    this.workshop=new Workshop()
    this.cam=new T.PerspectiveCamera(25,1,.12,85)
    this.studio=new Studio(this.scene)
    this.backdrop=skybox(this.scene)
    this.shadows=new Shadows(this.scene)
    travelerParts(this.studio)
    mobParts(this.studio)
    this.shake=0
    this.height=8.35
  }
  load(g) {
    if(this.cave?.map.index!==g.map.index) {
      this.cave?.dispose()
      this.cave=new Cave(this.studio,g.map,this.workshop.enter(g.map,g.h.x))
      this.sky=this.gallery.texture(g.map.land.id)
    }
    this.game=g
    this.snap=true
  }
  size(w,h,limit=900) {
    this.aspect=w/h
    this.cam.aspect=this.aspect
    const ratio=Math.min(limit/h, 2112/w, window.devicePixelRatio)
    const x=Math.round(w*ratio),y=Math.round(h*ratio)
    if(this.canvas.width!==x || this.canvas.height!==y) this.renderer.setSize(x,y,false)
    this.cam.updateProjectionMatrix()
    this.w=w;this.h=h
  }
  project(x,y,z=0) {
    v.set(x,y,z).project(this.cam)
    return {x:(1+v.x)*this.w*.5,y:(1-v.y)*this.h*.5}
  }
  camera(g,dt,shot) {
    const p=g.h, map=g.map, zoom=shot?.height
    const normal=Math.max(8.35,Math.min(11.5,12.5/this.aspect))
    const height=zoom || (g.arena?Math.max(normal,18.72/this.aspect):normal)
    const width=height*this.aspect
    const floor=Math.min(width*.5-1.55,map.width*.46)
    if(this.snap || shot?.snap || p.ground>=0)this.footing=p.y
    if(this.snap || shot?.snap || Math.abs(p.vx)>1.5) this.face=Math.abs(p.vx)>1.5?Math.sign(p.vx):p.dir
    const lead=this.face*width*.096 + clamp(p.vx*.14,-.766,.766)
    // Keep both fighters in frame, even if the fight moves against one
    // wall. The field of view stays fixed throughout the encounter.
    const center=g.arena?g.center+clamp(((p.x+g.boss.x)*.5-g.center)*.76,-4.2,4.2):0
    const target=shot?.x??(g.arena?center:clamp(p.x+lead,floor,map.width-floor))
    // Keep the landing point on screen. The dead band follows the last
    // foothold, so a short hop does not move the camera up and back.
    const vertical=clamp(this.footing,p.y-1.32,p.y+.45)
    const ty=shot?.y??(g.arena?Math.min(4.7,height*.27):Math.max(1.91,vertical+height*.225))
    if(this.snap || shot?.snap) {
      this.cx=target;this.cy=ty;this.height=height;this.snap=false
    } else {
      this.cx=damp(this.cx,target,g.arena?4.69:6.1,dt)
      this.cy=damp(this.cy,ty,p.vy< -6?9.74:6.9,dt)
      this.height=damp(this.height,height,5.5,dt)
    }
    const cam=this.cam
    const tilt=shot?.tilt??.151, turn=shot?.turn||0
    const distance=this.height*.5 / Math.tan(cam.fov*Math.PI/360)
    this.shake=shot?.snap?0:Math.max(0,this.shake-dt*.83)
    const x=this.cx+Math.sin(g.time*157)*this.shake,y=this.cy+Math.cos(g.time*129)*this.shake*.666
    cam.position.set(x+Math.sin(turn)*distance*Math.cos(tilt),y+Math.sin(tilt)*distance,
      Math.cos(turn)*distance*Math.cos(tilt))
    cam.lookAt(x,y,0)
    cam.updateMatrixWorld()
    this.width=this.aspect*this.height
    this.scale=this.h/this.height
    this.backdrop(this.sky,x,y,this.width,this.height)
  }
  draw(g,dt,now,shot) {
    if(this.game!==g) this.load(g)
    this.camera(g,dt,shot)
    this.cave.show(this.cx,this.width*.5+Math.abs(shot?.turn||0)*5)
    const s=this.studio
    const margin=this.width*.5+2
    if(this.scenery!==false)ambient(s,g.map.zone,now,this.cx,this.width*.5+Math.abs(shot?.turn||0)*9)
    relics(s,g,now,this.cx-margin,this.cx+margin)
    const foeTime=now-g.holdTime
    if(g.boss && !g.boss.dead && Math.abs(g.boss.x-this.cx)<margin+1.6) guardian(s,g.boss,foeTime)
    for(const f of g.foes) if(!f.boss && !f.dead && Math.abs(f.x-this.cx)<margin) creatureModel(s,f,foeTime)
    traveler(s,g,now,shot)
    this.shadows.draw(g,this.cx,this.width*.5+2)
    s.flush()
    this.renderer.render(this.scene,this.cam)
  }
}
