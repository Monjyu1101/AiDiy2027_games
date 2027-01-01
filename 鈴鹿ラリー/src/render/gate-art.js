import * as T from '../three.js'
import {frame,locate,clamp} from '../sim/track.js'
import {centerFraction} from '../sim/gates.js'
import {group,texture,basic,plane,Batch} from './art.js'

// Only the current and following gantry are drawn. Both reuse their geometry and labels.
function gantry(parent,preview){
  const root=group(parent)
  const navy='#071325',lime=preview?'#8abed5':'#c5fb34',ice=preview?'#b1dce8':'#67f7ff'
  const beam=new Batch()
  const opacity=preview?.63:1
  const frameMat=basic(null,{vertexColors:true,transparent:true,opacity})
  for(const side of [-1,1]){
    beam.box(navy,side*2.43,1.61,0,.26,3.22,.21)
    beam.box(lime,side*2.37,1.57,.12,.12,3.14,.026)
    beam.box(ice,side*2.43,.15,0,.37,.26,.5)
    for(let i=0;i<3;i++){
      beam.box(lime,side*2.64,1.03+.46*i,0,.22,.33,.11,[0,0,-side*.41])
    }
    beam.box(lime,side*1.79,3.18,0,1.52,.12,.14)
    beam.box(navy,side*1.79,3.29,0,1.52,.11,.15)
  }
  beam.build(root,frameMat,false,false)
  const ground=texture(512,128,c=>{
    c.fillStyle=navy;c.fillRect(0,8,512,34)
    c.fillStyle=lime;c.fillRect(0,12,512,24)
    const g=c.createLinearGradient(0,36,0,124)
    g.addColorStop(0,'#65edffb9');g.addColorStop(1,'#65edff00')
    c.fillStyle=g;c.fillRect(174,36,164,88)
    c.fillStyle=ice;c.fillRect(174,8,164,34)
    c.fillStyle='#fff';c.fillRect(174,8,6,66);c.fillRect(332,8,6,66)
    c.beginPath();c.moveTo(228,66);c.lineTo(256,28);c.lineTo(284,66);c.lineTo(256,52);c.fill()
  },{alpha:true})
  const floorMat=basic(ground,{transparent:true,depthWrite:false,opacity,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  plane(root,floorMat,0,.072,1,4.6,3,[-Math.PI/2,0,0])
  // At driver eye height a flat strip nearly disappears. A translucent pair of
  // arrows spans the scoring zone, fading before the player reaches it.
  let aimMat
  if(!preview){
    const aim=texture(256,256,c=>{
      const glow=c.createLinearGradient(0,0,0,256)
      glow.addColorStop(0,'#55f7ff00');glow.addColorStop(.74,'#55f7ff42');glow.addColorStop(1,'#55f7ffd4')
      c.fillStyle=glow;c.fillRect(0,0,256,256)
      c.fillStyle='#cbffff';c.fillRect(0,236,256,20)
      for(const y of [14,103]){
        c.beginPath()
        c.moveTo(8,y);c.lineTo(128,y+48);c.lineTo(248,y)
        c.lineTo(248,y+43);c.lineTo(128,y+95);c.lineTo(8,y+43);c.closePath()
        c.lineWidth=14;c.strokeStyle=navy;c.stroke()
        c.fillStyle=ice;c.fill()
      }
    },{alpha:true})
    aimMat=basic(aim,{transparent:true,depthWrite:false,side:T.FrontSide})
    plane(root,aimMat,0,.77,.04,4.6*centerFraction,1.46)
  }
  let context
  const sign=texture(512,164,c=>{context=c},{alpha:true})
  const signMat=basic(sign,{transparent:true,opacity})
  plane(root,signMat,0,3.23,.12,2.4,.77)
  let last=''
  const label=(number,finish)=>{
    const text=finish?'FINISH':String(number).padStart(2,'0')
    if(last===text)return
    last=text
    const c=context
    c.clearRect(0,0,512,164)
    c.save()
    c.transform(1,0,-.16,1,27,0)
    c.fillStyle=navy;c.fillRect(0,0,483,164)
    c.fillStyle=lime;c.fillRect(6,6,471,152)
    for(let i=0;i<3;i++)for(let j=0;j<6;j++){
      if((i+j)%2)continue
      c.fillStyle=navy
      for(const side of [0,1])c.fillRect(6+side*396+i*25,6+j*25,25,25)
    }
    c.font=finish?'92px Impact, Arial Black':'142px Impact, Arial Black'
    c.textBaseline='middle';c.textAlign='center';c.fillStyle=navy
    c.fillText(text,241,92,296)
    c.restore()
    sign.needsUpdate=true
  }
  return (gate,index,total,s)=>{
    const distance=gate?gate.s-s:Infinity
    root.visible=distance<255&&distance>0
    if(!root.visible)return
    if(root.userData.gate!==gate){
      root.userData.gate=gate
      const p=frame(gate.s)
      root.position.copy(locate(gate.s,gate.d))
      root.rotation.set(Math.atan(p.grade),p.yaw,Math.atan(p.bank),'YXZ')
      root.scale.x=gate.radius/2.3
      label(index+1,index===total-1)
    }
    const alpha=opacity*clamp((255-distance)/65,0,1)*clamp(distance/2,0,1)
    frameMat.opacity=floorMat.opacity=signMat.opacity=alpha
    if(aimMat)aimMat.opacity=alpha*clamp((distance-3)/9,0,1)
  }
}
export function gateDisplay(scene){
  const root=new T.Group()
  const current=gantry(root,false),next=gantry(root,true)
  scene.add(root)
  return (trial,s)=>{
    root.visible=!!trial
    if(!trial)return
    const {index,gates}=trial
    current(gates[index],index,gates.length,s)
    next(gates[index+1],index+1,gates.length,s)
  }
}
