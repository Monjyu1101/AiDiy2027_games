import * as T from '../three.js'
import {beneath} from '../sim/motion.js'
import {clamp} from '../math.js'

const matrix=new T.Matrix4(), tint=new T.Color(),scale=new T.Vector3()

export class Shadows {
  constructor(scene) {
    const geo=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`
        varying vec2 vUv;
        varying float weight;
        void main(){
          vUv=uv*2.-1.;
          weight=instanceColor.r;
          gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 vUv;
        varying float weight;
        void main(){
          float f=max(0.,1.-dot(vUv,vUv));
          gl_FragColor=vec4(.144,.079,.34,weight*f*f);
        }`
    })
    const mesh=this.mesh=new T.InstancedMesh(geo,material,200)
    mesh.frustumCulled=false
    mesh.renderOrder=-5
    scene.add(mesh)
  }
  stamp(x,y,z,w,d,k) {
    if (this.count>=200) return
    matrix.makeScale(w,1,d).setPosition(x,y+.017,z)
    this.mesh.setMatrixAt(this.count,matrix)
    this.mesh.setColorAt(this.count++,tint.setRGB(k,0,0))
  }
  follow(g,x,y,w,k=.49) {
    const t=beneath(g,x,y,.02)
    if(!t)return
    const air=Math.max(y-t.y,0), d=1+air*.12
    const r=Math.min(w*d,Math.min(t.b-x,x-t.a)+.18)
    if(r>.04) this.stamp(x,t.y,0,r,Math.min(w*.62,.67),k/(1+air*.5))
  }
  draw(g,center,range) {
    this.count=0
    const p=g.h
    this.follow(g,p.x,p.y,.848,.68)
    this.follow(g,p.x,p.y,.485,.49)
    for(const f of g.foes) if(!f.dead && Math.abs(center-f.x)<range) this.follow(g,f.x,f.y,f.w*1.65)
    for(const [i,t] of g.map.chests.entries()) if(Math.abs(center-t.x)<range) this.stamp(t.x,t.y,0,.91,.51,.55)
    for(const c of g.lines) if(!c.taken && Math.abs(center-c.x)<range) this.follow(g,c.x,c.y,.3,.34)
    for(const c of g.data.run.loot) if(Math.abs(center-c.x)<range) this.follow(g,c.x,c.y,.29,.35)
    for(const t of g.map.lamps) this.stamp(t.x,t.y,-.24,.58,.56,.5)
    this.mesh.count=this.count
    this.mesh.instanceMatrix.needsUpdate=true
    if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true
  }
}
