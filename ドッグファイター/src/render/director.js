import * as T from '../three.js'
import {AircraftLibrary,Jet} from './aircraft.js'
import {Effects} from './effects.js'
import {SupplyGates} from './supply.js'
import {Cockpit} from './cockpit.js'
import {Gates} from './gates.js'
import {projectShadow} from './shadow.js'
import {clamp,damp,smooth,lerp,TAU,RAD} from '../math.js'

const origin=new T.Vector3(),aim=new T.Vector3(),local=new T.Vector3(),up=new T.Vector3()
const axisX=new T.Vector3(1,0,0),axisY=new T.Vector3(0,1,0),axisZ=new T.Vector3(0,0,1)
const adjust=new T.Quaternion()
export class Director {
  constructor(view) {
    this.view=view
    this.library=new AircraftLibrary(view.light)
    this.effects=new Effects(view)
    this.supplies=new SupplyGates(view.scene,view.light)
    this.interior=new Cockpit(view)
    this.gates=new Gates(view.scene,view.light)
    this.hero=new Jet(view.scene,this.library)
    this.ghost=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({
      color:0xf2aefe,transparent:true,opacity:.41,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
    }))
    this.ghost.visible=false
    view.scene.add(this.ghost)
    this.bandits=Array.from({length:8},()=>new Jet(view.scene,this.library,3))
    this.eye=0
    this.mode=0
    this.cameraQ=new T.Quaternion()
    this.fresh=true
    this.fov=56
    this.look=0
    this.blur=0
  }
  reset(mode=0,preserve=false) {
    if(!preserve)this.effects.reset()
    this.mode=mode
    this.eye=mode===1?1:0
    this.look=0
    this.fresh=true
  }
  camera(sim,dt,options) {
    const p=sim.player,c=this.view.camera
    const t=options.time??sim.time
    const cameraMode=this.mode
    const chase=cameraMode===0||cameraMode===1
    const rear=options.rear&&chase
    const dest=cameraMode===1&&!rear?1:0
    const lerpRate=Math.max(.001,dt)*2.14
    this.eye+=clamp(dest-this.eye,-lerpRate,lerpRate)
    const blend=smooth(0,1,this.eye)
    const zoom=options.zoom&&!rear
    let fov=(zoom?33:(rear?64:lerp(55.8,63,blend)))+p.throttle*4.1
    if (this.fresh) {
      this.cameraQ.copy(p.q)
      this.fov=fov
    }
    this.cameraQ.slerp(p.q,1-Math.exp(-dt*(10+23*blend)))
    if (chase&&!rear) {
      c.quaternion.copy(this.cameraQ).slerp(p.q,blend*.97)
      c.position.set(0,lerp(5.14,1.493,blend),lerp(24.5,-4.53,blend))
      if(zoom) c.position.y+=1.15*(1-blend)
      c.position.applyQuaternion(c.quaternion).add(p.pos)
      c.quaternion.multiply(adjust.setFromAxisAngle(axisX,-.047*(1-blend)))
      if(options.shake!==false) {
        const vibration=sim.shake*.008+Math.max(0,Math.abs(p.g)-5)*.00019
        c.quaternion.multiply(adjust.setFromAxisAngle(axisX,vibration*Math.sin(118*t)))
        c.quaternion.multiply(adjust.setFromAxisAngle(axisZ,vibration*Math.sin(171*t)))
      }
    } else {
      const radius=options.radius??20
      const yaw=options.yaw??(.46+t*.25)
      const pitch=options.pitch??.26
      const focus=options.focus||p
      if (rear) {
        local.set(0,4.27,-23)
      } else if(cameraMode===3&&options.missile) {
        const m=options.missile
        // A slightly offset tracking shot shows the casing and fins
        // without placing the camera inside the exhaust plume.
        local.crossVectors(m.dir,axisY).normalize().multiplyScalar(1.71)
        local.addScaledVector(m.dir,-5.23)
        local.y+=.94
        c.position.copy(m.pos).add(local)
        aim.copy(m.pos).addScaledVector(m.dir,19)
        c.up.copy(axisY)
        c.lookAt(aim)
        fov=66
      } else {
        local.set(radius*Math.sin(yaw)*Math.cos(pitch),radius*Math.sin(pitch),radius*Math.cos(yaw)*Math.cos(pitch))
        fov=options.fov??49
      }
      if(cameraMode!==3||!options.missile||rear) {
        c.position.copy(local).applyQuaternion(focus.q).add(focus.pos)
        c.up.copy(focus.up).lerp(axisY,options.level??.48).normalize()
        aim.copy(focus.pos)
        c.lookAt(aim)
      }
    }
    const ground=sim.terrain.at(c.position.x,c.position.z)
    c.position.y=Math.max(c.position.y,ground+3)
    this.fov=this.fresh?fov:damp(this.fov,fov,11,dt)
    c.fov=this.fov
    // Off-axis projection lets preflight use a stable composition through
    // the whole orbit, without distorting the model with a moving aim point.
    if(options.preview)c.setViewOffset(innerWidth,innerHeight,-.203*innerWidth,.19*innerHeight,innerWidth,innerHeight)
    else if(c.view?.enabled)c.clearViewOffset()
    else c.updateProjectionMatrix()
    this.fresh=false
    this.cockpit=chase&&!rear?smooth(.51,.94,blend):0
  }
  show(sim,dt,options={}) {
    const view=this.view,cam=view.camera
    this.camera(sim,dt,options)
    const p=sim.player
    if(!p.alive || this.cockpit>.02 || cam.position.distanceTo(p.pos)<10.7) this.hero.hide()
    else this.hero.show(p,cam,view.canvas.height,sim.config.paint)
    for(let i=0;i<this.bandits.length;i++) {
      const jet=this.bandits[i], enemy=sim.enemies[i]
      if(!enemy?.alive) jet.hide()
      else {
        const scale=1+smooth(60,830,enemy.range)*.69
        jet.show(enemy,cam,view.canvas.height,enemy.leader?4:3,scale)
      }
    }
    this.gates.update(sim)
    const ghost=sim.course?.ghost
    const dist=ghost?.visible?ghost.pos.distanceTo(p.pos):0
    this.ghost.visible=dist>17&&dist<4000
    if(this.ghost.visible) {
      this.ghost.geometry=this.library.geometry(0,dist<155?1:dist<940?2:3).hull
      this.ghost.position.copy(ghost.pos)
      this.ghost.quaternion.copy(ghost.q)
      this.ghost.scale.setScalar(1+smooth(100,1100,dist)*.44)
      this.ghost.material.opacity=.45*smooth(17,44,dist)*(1-smooth(2100,4000,dist))
    }
    this.supplies.update(sim,options.preview)
    this.effects.update(sim,options.time??sim.time,cam)
    view.light.set(sim.mission.sky)
    projectShadow(view.light.u,p)
    view.frame(options.time??sim.time,sim.mission.sky)
    if(this.cockpit>.005&&p.alive)this.interior.draw(sim,this.cockpit)
  }
}
