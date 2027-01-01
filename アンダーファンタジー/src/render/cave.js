import * as T from '../three.js'
import {make,PEARL,CREAM,GOLD,tint,rgb} from './forge.js'
import {capstone,garden,fungus,vine,grass} from './stone.js'
import {stream,TAU} from '../math.js'
import {COLORS} from './palette.js'

// Long columns at two parallax depths, moss, hanging vines, crystal clusters
// and gaps into the much more distant painted village.
function knoll(b,c,x,y,z,w,rand,ceiling=false) {
  const n=ceiling?-1:1
  const color=tint(c.middle,c.rock,rand()*.7)
  const start=ceiling?y+8:-12
  b.hull(color,[[start,w*1.3,w*1.16,x,z,c.middle],[y-2.4*n,w,w,x,z],
    [y-.63*n,w*.8,w*.78,x,z,c.rock],[y-.27*n,w*.88,w*.82,x,z,c.rim],
    [y-.02*n,w*.78,w*.78,x,z,c.grass],[y,w*.007,.01,x,z,c.light]],10,.45,true)
  if(!ceiling) {
    for(let k=0;k<8;k++){
      const a=k*TAU/8
      b.ball(k%2?c.grass:c.rim,x+.71*w*Math.cos(a),y-.15,z+.61*w*Math.sin(a),.41*w,.41,.5*w,0,7)
    }
    for(let j=-1;j<=1;j++){
      if(rand()>.45) fungus(b,c,x+j*w*.52,y-.22,z,rand()*1.3+.5,rand)
      else b.gem(c.gem,x+j*w*.55,y-.32,z,.26,w*(.8+rand()),.41,j*.4)
    }
    vine(b,c,x+w*.4,y-.13,z+w,2+rand()*2,rand)
  } else {
    for(let k=-2;k<3;k++) {
      const h=1.45*rand()+.69
      b.gem(rand()>.5?c.rock:c.gem,x+k*.415,y+.35,z,.355,-h,.359,-.125)
    }
    vine(b,c,x+w*.58,y-.03,z+.26,.7+rand()*2,rand)
  }
}
function middle(b,c,i,rand) {
  const x=i*9
  if(i%2===0) knoll(b,c,x-2.3,-2.8+rand()*3.25,-6.7-rand()*4,1.45+rand()*1.2,rand)
  if(rand()<.75) {
    const k=x-3.7+rand()*6.5
    for(let j=-1;j<=1;j++) {
      const w=.245+rand()*.44,h=-1.91+rand()*1.62+(j===0?.78:0)
      const col=tint(c.middle,c.gem,rand()*.52)
      const u=k+j*.71
      b.hull(col,[[-10,w*1.24,w,u-j*.51,-13],
        [h-1,w*.81,w*.91,u+j*.26,-13.41],
        [h-.63,w*.79,w*.86,u+j*.32,-13.52,tint(col,c.haze,.38)],
        [h,.01,.01,u+j*.47,-13.54,tint(c.haze,CREAM,.69)]],7,rand(),true)
    }
  }
  if(i%3!==1) knoll(b,c,x+3,7.35+rand()*1.92,-7.4,1+rand()*1.63,rand,true)
}

// A piece is small enough to transfer or rebuild independently. Use only
// its own seed so a synchronous fallback produces the exact same vertices.
export function describeCave(map) {
  const pieces=[]
  const {zone,index}=map
  for(const t of map.platforms) {
    if(t.kind==='lift') continue
    pieces.push({a:t.a,b:t.b,depth:1,zone,t,seed:index*13937+t.id*781725+41})
  }
  for(let i=-2;i<map.width/9+3;i++) {
    pieces.push({a:i*9-4,b:i*9+7,depth:1.89,zone,i,seed:index*14321+i*13511})
  }
  return pieces
}
export function carve(piece){
  const {t,zone,seed,i}=piece,rand=stream(seed),c=COLORS[zone]
  return make(b=>{
    if(!t)return middle(b,c,i,rand)
    capstone(b,c,t.a,t.b,t.y,t.kind==='bank',rand)
    garden(b,c,t,rand)
  })
}

export class Cave {
  constructor(studio,map,pieces=describeCave(map)) {
    this.studio=studio
    this.map=map
    this.pieces=pieces
    const c=this.colors=COLORS[map.zone]
    const u=studio.paint.uniforms
    u.haze.value.fromArray(rgb(c.haze))
    u.sky.value.fromArray(rgb(c.sky))
  }
  show(x,half) {
    for(const t of this.pieces) {
      const visible=t.a<x+half*t.depth+2&&t.b>x-half*t.depth-2
      if(visible&&!t.mesh) {
        t.mesh=new T.Mesh(t.geometry||carve(t),this.studio.paint)
        this.studio.scene.add(t.mesh)
      }
      if(t.mesh)t.mesh.visible=visible
    }
  }
  dispose() {
    for(const {mesh} of this.pieces) {
      if(!mesh)continue
      this.studio.scene.remove(mesh)
      mesh.geometry.dispose()
    }
  }
}
