import * as T from '../three.js'
import {frame,locate,delta,road,clamp,mix,ease,smooth,LENGTH} from '../sim/track.js'
import {V,group} from './art.js'
import {makeBike} from './bike.js'
import {paintwork} from './paintwork.js'
import {cameraBank,followLean} from './camera.js'
import {stances} from './posture.js'
import {ground,roads} from './course.js'
import {environment,makePetals} from './sky.js'
import {paint} from '../sim/race.js'
import {cockpit} from './cockpit.js'
import {garden} from './garden.js'
import {stadium} from './stadium.js'
import {racingLine} from './guide.js'
import {gateDisplay} from './gate-art.js'
import {landmarks} from './scenery.js'

export function createWorld(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene()
  const dashboard=cockpit()
  const camera=new T.PerspectiveCamera(50,1,.075,3600)
  const env=environment(scene,renderer)
  const land=group(scene),sampler=ground(land)
  const circuit=group(land)
  roads(circuit)
  for(const part of circuit.children)if(part.isMesh)part.geometry.computeBoundingSphere()
  const trees=garden(land,sampler)
  const architecture=stadium(land)
  const landmarksTick=landmarks(land,sampler)
  const guidance=racingLine(land)
  let showGates
  const petals=makePetals(scene)
  const bikes=paint.map((c,i)=>makeBike(scene,i,c))
  const ghost=makeBike(scene,0,paint[0],true)
  const hero=bikes[0]
  const bodyColor=paintwork(hero.root)
  function setLivery(index=0){bodyColor(index);dashboard.setLivery(index)}
  let tier=1,scale=1,dusk=0,view=0,auto=false
  let period=0,frames=0,stable=0,surge=0
  let strength=0,headLean=0,previous=null,angle=-1,roll=0,lastTime=0
  const show={...stances[0],s:-238,d:-2.3,roll:0}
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
    surge=menu?0:ease(surge,!cinema&&!back&&state.me.push>0?1:0,7,dt)
    let b=state.me
    bikes.forEach((bike,i)=>{
      const o=state.all[i]
      const distance=o?Math.abs(delta(o.s,b.s)):Infinity
      bike.root.visible=!!o&&(i===0?menu||cinema||view!==1&&!back:!menu&&distance<290)
      if(i&&o&&!cinema&&!back&&view===0&&delta(o.s,b.s)<-2.25&&Math.abs(o.d-b.d)<1.45)bike.root.visible=false
      if(bike.root.visible&&!menu)bike.place(o,t,distance*(tier===0?1.77:1))
    })
    ghost.root.visible=false
    if(menu){
      previous=null;roll=0
      const showroom=menu==='garage',spin=Math.sin(t*.24)
      const stance=stances[showroom?display:0]
      for(const key of ['v','brake','lean','yaw']){
        show[key]=showroom?ease(show[key],stance[key],6,dt):stance[key]
      }
      hero.place(show,t)
      const ref=(x,y,z)=>locate(show.s+z,show.d+x,y)
      const turn=Math.abs(show.lean)
      const yaw=show.yaw+spin*.084,dist=4.23-turn*.66+show.brake*.33
      const side=.67*Math.sin(show.lean)
      const eye=showroom?ref(side+Math.sin(yaw)*dist,.77-turn*.31,Math.cos(yaw)*dist):ref(-3.21+spin*.1,.64,2.71)
      const aim=showroom?ref(side,.85-turn*.267+show.brake*.046,.04):ref(0,.811,.04)
      shot(eye,aim,30)
      camera.setViewOffset(innerWidth,innerHeight,-innerWidth*.183,0,innerWidth,innerHeight)
      env.update(hero.root.position,true)
    }else{
      const other=state.ghostState()
      if(other && Math.abs(delta(other.s,b.s))<150){
        // Keep the racing line and handlebars clear in a neck-and-neck run.
        const along=delta(other.s,b.s)*(back?-1:1)
        const across=Math.abs(other.d-b.d)
        const fade=smooth(Math.max((along-(back?2.5:1.55))/2.8,(across-.72)/1.1))
        ghost.root.visible=fade>.005
        if(ghost.root.visible)ghost.place(other,t,0,fade)
      }
      const p=frame(b.s),j=clamp(b.v/82,0,1)
      const current=cinema?4:back?3:view
      const jump=state.elapsed<lastTime||state.elapsed-lastTime>.25
      headLean=followLean(headLean,b.lean,dt,jump||previous!==state||angle!==current)
      angle=current;previous=state;lastTime=state.elapsed
      roll=cinema?0:cameraBank(headLean,p.bank,view,strength,back)
      const eye=locate(b.s-4.92-j*.35,b.d-b.side*.06,1.84+j*.31)
      const aim=locate(b.s+8+j*6,b.d*.82+b.side*.14,.77)
      if(cinema==='finish'){
        const line=state.options.laps*LENGTH
        const remaining=Math.max(0,line-b.s)
        if(remaining>30)shot(eye,aim,54)
        else {
          const eye=locate(line+2.2,10.4,2.52)
          const target=locate(b.s,b.d*.54,.84)
          const fov=clamp(2*Math.atan(3.54/eye.distanceTo(target))*180/Math.PI,15,53)
          shot(eye,target,fov)
        }
      }else if(cinema){
        const shotId=Math.floor(t/4.5)%4
        const offset=(t%4.5)/4.5
        if(shotId===0){
          shot(locate(b.s+5.7,b.d*.5-3.8,.73+offset*1.33),locate(b.s,b.d,.91),35,-b.lean*.071)
        }else if(shotId===1){
          const side=p.k>0?-1:1
          shot(locate(b.s+(offset-.5)*5,side*10.2,1.08+offset*.44),locate(b.s+.3,b.d,.94),28)
        }else if(shotId===2){
          shot(locate(b.s-10,3.2,7.11+offset*2),locate(b.s+1,b.d,.59),46)
        }else{
          shot(locate(b.s-4.6,b.d*.54+2.54,.79),locate(b.s+1,b.d,.88),43)
        }
      }else if(back){
        shot(locate(b.s-1.3,b.d,1.56),locate(b.s-16,b.d*.49,.96),67,roll)
      }else if(view===1){
        const pose=hero.pose.update(b,t,false)
        const sn=Math.sin(headLean),cs=Math.cos(headLean)
        const weight=[.49,.35,.22,.1][strength]
        // Follow the helmet through a tuck and hang-off, softening vertical
        // changes so the rider can read the racing line past the windscreen.
        const offset=mix(sn*1.04,pose.head.x*cs+pose.head.y*sn,weight)
        const height=mix(1.525-.77*(1-cs),pose.head.y*cs-pose.head.x*sn+.115,weight)
        shot(locate(b.s+.25+.091*pose.tuck,b.d+offset,height),
          locate(b.s+10+j*9,b.d*.77+b.side*.31+.21*pose.hang,.64),66+j*6+surge*3,roll)
      }else if(view===2){
        shot(locate(b.s-7.65,b.d*.84-b.side*.14,3.31),locate(b.s+11,b.d*.62,.03),50+j*12+surge*4,roll)
      }else shot(eye,aim,53+j*13+surge*4,roll)
      env.update(locate(b.s+12,b.d))
    }
    const blossoms=menu||b.s%5821>4930||b.s%5821<405||b.s%5821>848&&b.s%5821<1075||b.s%5821>1510&&b.s%5821<1850||b.s%5821>2480&&b.s%5821<2980
    petals(camera.position,t,menu?190:blossoms?153:8)
    const trial=menu||back?null:state.trial
    if(trial&&!showGates)showGates=gateDisplay(land)
    showGates?.(trial,b.s)
    guidance(b,guide&&!back&&!menu,trial)
    trees(camera.position,tier)
    architecture(t,camera.position)
    landmarksTick(t,camera.position)
    sampler.update(camera.position)
    for(const part of circuit.children){
      if(!part.isMesh)continue
      const sphere=part.geometry.boundingSphere
      part.visible=camera.position.distanceTo(sphere.center)<sphere.radius+(tier===0?360:530)
    }
    renderer.render(scene,camera)
    if(view===1&&!menu&&!back&&!cinema)dashboard(renderer,b,state.displayTime??state.lapTime,camera.aspect,t,dusk,strength,hero.pose)
  }
  configure({quality:1,dusk:0})
  return {renderer,scene,draw,configure,camera,setLivery,get roll(){return roll},setView:v=>{view=v},setPose:i=>{display=i}}
}
