import * as T from '../three.js'
import {frame,locate,delta,road,clamp,mix,ease,smooth,LENGTH} from '../sim/track.js'
import {V,group} from './art.js'
import {cockpit} from './cockpit.js'
import {makeCar} from './car.js'
import {carStance} from './stance.js'
import {paintwork} from './paintwork.js'
import {cameraBank,followLean,jumpEye} from './camera.js'
import {angles} from './angles.js'
import {ground,roads} from './course.js'
import {environment} from './sky.js'
import {paint} from '../sim/race.js'

import {forest} from './forest.js'
import {dirtSpray} from './spray.js'
import {racingLine} from './guide.js'
import {gateDisplay} from './gate-art.js'


export function createWorld(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),dashboard=cockpit()

  const camera=new T.PerspectiveCamera(50,1,.075,3600)
  const env=environment(scene,renderer)
  const land=group(scene),sampler=ground(land)
  const circuit=group(land)
  roads(circuit)
  for(const part of circuit.children)if(part.isMesh)part.geometry.computeBoundingSphere()
  const trees=forest(land,sampler)
  const spray=dirtSpray(scene)
  const guidance=racingLine(land)
  let showGates

  const cars=paint.map((c,i)=>makeCar(scene,i,c))
  const ghost=makeCar(scene,0,paint[0],true)
  const hero=cars[0]
  const bodyColor=paintwork(hero.root)
  function setLivery(index=0){bodyColor(index);dashboard.setLivery(index)}
  let tier=1,scale=1,dusk=0,view=0,auto=false,fixedCamera=false
  let period=0,frames=0,stable=0,surge=0
  let strength=0,headLean=0,previous=null,angle=-1,roll=0,lastTime=0
  const show={s:110,d:-1.2,lean:0,drift:0,roll:0,turn:-.42,brake:0,air:0}
  let display=0
  function resize(){
    const w=innerWidth,h=innerHeight
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    const ratio=Math.min(devicePixelRatio,[1152,1520,2160][tier]*scale/w)
    if(Math.floor(w*ratio)!==canvas.width||Math.floor(h*ratio)!==canvas.height){
      renderer.setPixelRatio(ratio)
      renderer.setSize(w,h,false)
    }
  }
  addEventListener('resize',resize)
  function configure(cfg){
    const automatic=cfg.quality===3
    if(!automatic||!auto){
      tier=automatic?0:(cfg.quality??1)
      scale=automatic?1.08:1
      period=frames=stable=0
    }
    auto=automatic;dusk=cfg.dusk??0
    view=cfg.view||0
    setLivery(cfg.livery)
    strength=cfg.tilt??0
    renderer.shadowMap.enabled=tier>0
    resize()
    env.set(dusk)
  }
  function adapt(dt){
    if(!auto||dt>.115||dt<.002)return
    period+=dt;frames++
    if(period<2.4)return
    const fps=frames/period
    period=frames=0
    const previous=scale,quality=tier
    if(fps<43){
      stable=0
      if(tier){tier=0;scale=1.04}
      else scale=Math.max(.72,scale-.12)
    }else if(fps>56){
      if(++stable>=3){
        stable=0
        if(tier===0&&scale>=1.24){tier=1;scale=.94}
        else scale=Math.min(tier===1?1.06:1.25,scale+.085)
      }
    }else stable=0
    if(previous!==scale||quality!==tier){renderer.shadowMap.enabled=tier>0;resize()}
  }
  function shot(eye,aim,fov,roll=0){
    camera.fov=fov;camera.updateProjectionMatrix()
    camera.position.copy(eye)
    camera.up.set(0,1,0)
    camera.lookAt(aim);camera.rotateZ(roll)
  }
  function draw(state,t,dt,menu=false,back=false,guide=false,cinema=false){
    if(!menu)adapt(dt)
    camera.clearViewOffset()
    fixedCamera=false
    surge=menu?0:ease(surge,!cinema&&!back&&state.me.push>0?1:0,7,dt)
    let b=state.me
    cars.forEach((car,i)=>{
      const o=state.all[i]
      const distance=o?Math.abs(delta(o.s,b.s)):Infinity
      car.root.visible=!!o&&(i===0?menu||cinema||view!==1&&!back:!menu&&distance<230)
      if(i&&o&&!cinema&&!back&&view!==1&&delta(o.s,b.s)<-2.6&&Math.abs(o.d-b.d)<2.19)car.root.visible=false
      if(car.root.visible&&!menu)car.place(o,t,distance*(tier===0?3.12:1))
    })
    ghost.root.visible=false
    if(menu){
      previous=null;roll=0
      const showroom=menu==='garage',spin=Math.sin(t*.24)
      const angle=angles[showroom?display:0]
      hero.place(show,t)
      const ref=(x,y,z)=>locate(show.s+z,show.d+x,y)
      const yaw=angle.azimuth+spin*.098,dist=showroom?10.06:8.79
      const eye=ref(Math.sin(yaw)*dist,angle.height+.087*spin,Math.cos(yaw)*dist)
      const aim=ref(0,.81,.04)
      shot(eye,aim,Math.max(27.8,2*Math.atan(.438/camera.aspect)*180/Math.PI))
      camera.setViewOffset(innerWidth,innerHeight,-innerWidth*.192,0,innerWidth,innerHeight)
      env.update(hero.root.position,true)
    }else{
      const other=state.ghostState()
      if(other && Math.abs(delta(other.s,b.s))<150){
        // Keep the racing line and windscreen clear in a neck-and-neck run.
        const along=delta(other.s,b.s)*(back?-1:1)
        const across=Math.abs(other.d-b.d)
        const fade=smooth(Math.max((along-(back?2.5:1.55))/2.8,(across-.72)/1.1))
        ghost.root.visible=fade>.005
        if(ghost.root.visible)ghost.place(other,t,0,fade)
      }
      const p=frame(b.s),j=clamp(b.v/60,0,1)
      const current=cinema?4:back?3:view
      const jump=state.elapsed<lastTime||state.elapsed-lastTime>.25
      headLean=followLean(headLean,b.lean,dt,jump||previous!==state||angle!==current)
      angle=current;previous=state;lastTime=state.elapsed
      roll=cinema?0:cameraBank(headLean,p.bank,view,strength,back)
      const air=b.air||0
      const shock=(b.travel||0)*.56+(b.landing||0)*Math.sin(t*55)*.035
      const eye=locate(b.s-7.55-j*.73,b.d-b.side*.094-b.drift*1.5+smooth(air/1.91)*1.24,3.04+j*.56+air*.49+shock)
      const aim=locate(b.s+11+j*6,b.d*.69+b.side*.18,.39+air*.29)
      if(cinema==='finish'){
        const line=state.options.laps*LENGTH
        const remaining=Math.max(0,line-b.s)
        if(remaining>38)shot(eye,aim,54)
        else {
          fixedCamera=true
          const eye=locate(line+3.1,7.24,1.47)
          const target=locate(b.s,b.d,.84)
          const fov=clamp(2*Math.atan(3.22/eye.distanceTo(target))*180/Math.PI,13,53)
          shot(eye,target,fov)
        }
      }else if(cinema==='jump'){
        // Travelling low three-quarter angle with room below the wheels and
        // enough lead to see the landing. Keep the camera inside the tape.
        // Lock the side for the whole shot, including the run-out.
        const cameraSide=state.bestJump?.side??1
        const target=locate(b.s,b.d,.83+air*.88)
        const eye=jumpEye(b,cameraSide)
        const fov=clamp(2*Math.atan((2.36+.28*air)/eye.distanceTo(target))*180/Math.PI,23,50)
        shot(eye,target,fov,-b.lean*.2)
      }else if(cinema){
        const shotId=Math.floor(t/4.5)%4
        const offset=(t%4.5)/4.5
        const target=locate(b.s,b.d,.91+air)
        if(shotId===0){
          shot(locate(b.s+7.3,b.d*.51-4.3,.95+offset*1.72+air*.4),target,37,-b.lean*.22)
        }else if(shotId===1){
          const side=p.k>0?-1:1
          shot(locate(b.s+(offset-.5)*6,side*8.4,1.32+offset*.44),target,36)
        }else if(shotId===2){
          shot(locate(b.s-11,3.2,7.11+offset*2),target,45)
        }else{
          shot(locate(b.s-7,b.d*.54+3.6,1.03+air*.51),target,38)
        }
      }else if(back){
        shot(locate(b.s-2.16,b.d,1.51+air),locate(b.s-17,b.d*.49,.89+air*.65),69,roll)
      }else if(view===1){
        const eye=locate(b.s+.28,b.d-.32,1.289+air+shock)
        const aim=locate(b.s+16,b.d*.78+b.side*.25+b.drift*4.8,.97+air)
        const stance=carStance(b,p)
        aim.y=mix(aim.y,eye.y+16*(stance.pitch+stance.dive)-.33,.45)
        shot(eye,aim,63+j*7+surge*3,roll)
      }else if(view===2){
        shot(locate(b.s-10.49,b.d*.84-b.side*.14,4.82+air*.53),locate(b.s+11,b.d*.62,.21+air*.32),49+j*9+surge*4,roll)
      }else shot(eye,aim,48+j*9+surge*4,roll)
      if(cinema){
        // A camera in the pack can be inside a competing car. Cull the
        // foreground occluder only in the broadcast views.
        const dir=camera.position.clone().sub(hero.root.position).setY(0)
        const span=dir.length()
        dir.normalize()
        for(let i=1;i<state.all.length;i++){
          const rival=cars[i].root
          if(!rival.visible)continue
          const rel=rival.position.clone().sub(hero.root.position).setY(0)
          const along=dir.dot(rel)
          if(along>.18&&along<span+2.8&&rel.lengthSq()-along*along<3.95**2)rival.visible=false
        }
      }
      env.update(locate(b.s+12,b.d))
    }
    spray(state,camera,menu,tier===0)
    const trial=menu||back?null:state.trial
    if(trial&&!showGates)showGates=gateDisplay(land)
    showGates?.(trial,b.s)
    guidance(b,guide&&!back&&!menu,trial)
    trees(camera.position,tier)
    sampler.update(camera.position)
    for(const part of circuit.children){
      if(!part.isMesh)continue
      const sphere=part.geometry.boundingSphere
      part.visible=camera.position.distanceTo(sphere.center)<sphere.radius+(tier===0?360:530)
    }
    renderer.render(scene,camera)
    if(view===1&&!menu&&!back&&!cinema){
      dashboard.mirror(renderer,scene,state,t,tier)
      dashboard(renderer,b,camera.aspect,dusk,frame(b.s),scene.background)
    }
  }
  configure({quality:1,dusk:0})
  return {renderer,scene,draw,configure,camera,setLivery,get roll(){return roll},get fixedCamera(){return fixedCamera},
    setView:v=>{view=v},setPose:i=>{display=i}}
}
