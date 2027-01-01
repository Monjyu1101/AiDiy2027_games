import * as T from '../three.js'
import {make} from './forge.js'

// Artist colors are specified as display RGB. Paint is shaded once in a
// soft wrap light, with a warm key, lilac bounce, and pearl rim. Gloss and
// self illumination can vary across a single mesh.
const vertexShader=`
attribute vec3 ink;
attribute vec2 glaze;
uniform float liftDepth;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vPos;
varying vec2 vMat;
void main() {
  vec4 p=vec4(position,1.);
  vec3 n=normal;
  vec3 c=ink;
#ifdef USE_INSTANCING
  mat3 m=mat3(instanceMatrix);
  n = m*(n/max(vec3(0.000001),vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
  p=instanceMatrix*p;
#endif
#ifdef USE_INSTANCING_COLOR
  c=mix(c,vec3(1.,.96,.88),instanceColor.r);
  c=mix(c,vec3(1.,.33,.28),instanceColor.g);
  c+=instanceColor.b*vec3(.11,.13,.16);
#endif
  vColor=c;
  vNormal=normalize(mat3(modelMatrix)*n);
  vMat=glaze;
  vec4 world=modelMatrix*p;
  vPos=world.xyz;
  vec4 camera=viewMatrix*world;
  gl_Position=projectionMatrix*camera;
#ifdef USE_INSTANCING
  // One-way platforms can overlap the travel plane. Give the moving cast
  // and spell/coin batches their own depth range without moving a pixel.
  camera.z+=min(liftDepth,-camera.z*.39);
  vec4 closer=projectionMatrix*camera;
  gl_Position.z=gl_Position.w*closer.z/closer.w;
#endif
}
`
const fragmentShader=`
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vPos;
varying vec2 vMat;
uniform vec3 haze;
uniform vec3 torch;
uniform vec3 sky;
void main(){
  vec3 n=normalize(vNormal);
  vec3 view=normalize(cameraPosition-vPos);
  const vec3 sun=vec3(-.421,.815,.397);
  const vec3 rim=vec3(.472,.484,-.738);
  float diffuse=dot(n,sun);
  float glow=max(vMat.x,0.);
  float gloss=vMat.y;
  float key=smoothstep(-.15,.63,diffuse);
  float hemi=.5+.5*n.y;
  vec3 shade=mix(vec3(.51,.45,.65),vec3(.76,.83,1.),hemi);
  shade+=vec3(.37,.30,.16)*key;
  shade+=vec3(.045,.065,.085)*max(n.x,0.);
  vec3 paint=vColor*shade + vec3(.014,.008,.055)*(1.-key);
  vec3 halfSun=normalize(view+sun);
  float spot=max(dot(halfSun,n),0.);
  float edge=pow(1.-clamp(dot(view,n),0.,1.),3.);
  paint+=vec3(1.,.96,.84)*gloss*pow(spot,33.);
  paint+=vec3(.78,.92,1.)*max(dot(n,rim),0.)*.16;
  paint+=mix(vec3(.13,.1,.17),vec3(.25,.36,.41),hemi)*edge*(1.-.72*abs(n.y));
  if(vMat.x<-.1) {
    float waves=sin(vPos.x*1.46+sin(vPos.z*6.7-vPos.x*3.12));
    float k=sin(vPos.x*2.87+vPos.z*7.+waves*3.7)*cos(vPos.x*5.12-vPos.z*3.14);
    float mint=smoothstep(-.81,.16,vPos.z);
    paint*=.77+.15*mint+.033*k+.028*waves;
    paint+=.045*vec3(1.,.8,.43)*smoothstep(.11,.72,vPos.z);
  }
  paint=mix(paint,vColor*1.14,glow);
  vec3 ray=torch-vPos;
  float nearTorch=max(0.,1.-dot(ray,ray)*.36);
  paint+=vec3(.19,.10,.032)*nearTorch*max(0.,dot(n,normalize(ray))+.3);
  float depth=max(0.,-vPos.z);
  float fog=smoothstep(1.35,21.,depth);
  paint=mix(paint,sky, .28*fog);
  paint=mix(paint,haze,clamp(.8*smoothstep(1.4,23.,depth)+.24*smoothstep(2.,4.,-vPos.y),0.,.86));
  vec3 shoulder=max(paint-vec3(.887),0.);
  paint=paint-shoulder+shoulder/(1.+6.2*shoulder);
  gl_FragColor=vec4(paint,1.);
}
`
export function pigment() {
  return new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,uniforms:{
    haze:{value:new T.Vector3(.75,.86,.95)},sky:{value:new T.Vector3(.62,.83,.87)},
    torch:{value:new T.Vector3(0,-18,0)},liftDepth:{value:0}
  }})
}

const angles=new T.Euler(0,0,0,'YXZ'),mat=new T.Matrix4(),scale=new T.Vector3()
function matrix(out,x,y,z,rx,ry,rz,sx,sy,sz) {
  out.makeRotationFromEuler(angles.set(rx,ry,rz,'YXZ'))
  out.scale(scale.set(sx,sy,sz))
  return out.setPosition(x,y,z)
}
const color=new T.Color()
class Batch {
  constructor(owner,geo,limit) {
    this.owner=owner
    this.geo=geo
    this.capacity=0
    this.n=0
    this.reserve(limit)
  }
  reserve(limit) {
    const m=new T.InstancedMesh(this.geo,this.owner.paint,limit)
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.setColorAt(0,color)
    m.instanceColor.setUsage(T.DynamicDrawUsage)
    m.frustumCulled=false
    m.count=0
    this.capacity=limit
    if (this.mesh) {
      m.instanceMatrix.array.set(this.mesh.instanceMatrix.array)
      m.instanceColor.array.set(this.mesh.instanceColor.array)
      this.owner.scene.remove(this.mesh)
      this.mesh.dispose()
    }
    this.mesh=m
    this.owner.scene.add(m)
  }
  stamp(m,flash,warm,glow) {
    if(this.n===this.capacity) this.reserve(this.capacity*2)
    this.mesh.setMatrixAt(this.n,m)
    this.mesh.setColorAt(this.n++,color.setRGB(flash,warm,glow))
  }
  flush() {
    const m=this.mesh
    m.count=this.n
    m.visible=!!this.n
    if(this.n) {
      m.instanceMatrix.needsUpdate=true
      m.instanceColor.needsUpdate=true
    }
    this.n=0
  }
  dispose() {
    this.owner.scene.remove(this.mesh)
    this.mesh.dispose()
    this.geo.dispose()
  }
}

export class Studio {
  constructor(scene) {
    this.scene=scene
    this.paint=pigment()
    this.cast=pigment()
    this.cast.uniforms={...this.paint.uniforms,liftDepth:{value:1.46}}
    this.actors=false
    this.library=new Map()
    this.stack=Array.from({length:24},()=>new T.Matrix4())
    this.top=0
    this.flare=this.red=this.bright=0
  }
  piece(key,fn,count=8) {
    if(this.library.has(key)) return
    this.library.set(key,new Batch(this,make(fn),count))
  }
  push(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx) {
    const parent=this.stack[this.top], next=this.stack[++this.top]
    matrix(next,x,y,z,rx,ry,rz,sx,sy,sz).premultiply(parent)
  }
  pop(){this.top--}
  light(flare=0,red=0,bright=0) {
    this.flare=flare;this.red=red;this.bright=bright
  }
  add(key,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx) {
    const batch=this.library.get(key)
    if(!batch) throw Error('Missing sculpture '+key)
    matrix(mat,x,y,z,rx,ry,rz,sx,sy,sz)
    if(this.top) mat.premultiply(this.stack[this.top])
    batch.stamp(mat,this.flare,this.red,this.bright)
    batch.mesh.material=this.actors?this.cast:this.paint
  }
  flush() {
    if(this.top!==0) throw Error('Actor transform stack imbalance')
    for(const batch of this.library.values()) batch.flush()
    this.light()
    this.actors=false
  }
  dispose() {
    for(const batch of this.library.values()) batch.dispose()
    this.library.clear()
    this.paint.dispose()
    this.cast.dispose()
  }
}
