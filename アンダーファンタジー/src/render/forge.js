import * as T from '../three.js'
import {TAU, mix, clamp} from '../math.js'

// A modeller for the small painted solids in the cave. Vertex pigment and
// glaze travel with each surface. A rigid part is baked into a single mesh.
export const GOLD=0xffb42e, PEARL=0xfff1bd, INK=0x382749, CREAM=0xfffaee
export const rgb = c=>[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255]
export function tint(a,b,t) {
  return (Math.round(mix(a>>16&255,b>>16&255,t))<<16) |
    (Math.round(mix(a>>8&255,b>>8&255,t))<<8) | Math.round(mix(a&255,b&255,t))
}
const up = new T.Vector3(0,1,0)
const zero = new T.Vector3()
const dir = new T.Vector3()
const axisX = new T.Vector3()
const axisZ = new T.Vector3()
const tmp = new T.Vector3()
const basis = new T.Quaternion()
const circles=[]
function circle(n) {
  if (!circles[n]) circles[n]=Array.from({length:n},(_,i)=>[Math.sin(i*TAU/n),Math.cos(i*TAU/n)])
  return circles[n]
}

export class Forge {
  constructor() {
    this.xyz=[]
    this.tris=[]
    this.ink=[]
    this.mat=[]
    this.light=0
    this.shine=.08
  }
  finish(light=0,shine=.08) {
    this.light=light
    this.shine=shine
    return this
  }
  get count() {return this.xyz.length/3}
  pt(c,x,y,z) {
    this.xyz.push(x,y,z)
    this.ink.push(c>>16&255,c>>8&255,c&255)
    this.mat.push(this.light,this.shine)
    return this.count-1
  }
  tri(c,a,b,d) {
    this.tris.push(this.pt(c,...a),this.pt(c,...b),this.pt(c,...d))
  }
  quad(c,a,b,d,e) {
    const i=this.pt(c,...a)
    this.pt(c,...b);this.pt(c,...d);this.pt(c,...e)
    this.tris.push(i,i+1,i+2,i,i+2,i+3)
  }
  link(start,n,next=start+n) {
    for(let j=0;j<n;j++) {
      const k=(j+1)%n
      this.tris.push(start+j,start+k,next+j,start+k,next+k,next+j)
    }
  }
  // Horizontal sections from bottom to top. [height, radiusX, radiusZ, x, z, color].
  hull(c,sections,n=12,turn=0,flat=false) {
    const cs=circle(n)
    const co=Math.cos(turn),sn=Math.sin(turn)
    const start=this.count
    for (const [y,w,d=w,x=0,z=0,color=c] of sections) {
      for(const [s,r] of cs) this.pt(color,x+w*(co*s+sn*r),y,z+d*(co*r-sn*s))
    }
    for(let j=1;j<sections.length;j++) this.link(start+(j-1)*n,n)
    if(flat) this.split(start)
    return this
  }
  // Split the last shape into facets. The unused smooth vertices aren't
  // emitted in the index stream.
  split(start) {
    const startIndex=this.tris.findLastIndex(i=>i<start)+1
    const old=this.count
    const ref=new Set()
    for(let i=startIndex;i<this.tris.length;i++) {
      const k=this.tris[i]
      if(k<start || k>=old) continue
      if(!ref.has(k)) {ref.add(k);continue}
      this.tris[i]=this.count
      this.xyz.push(this.xyz[3*k],this.xyz[3*k+1],this.xyz[3*k+2])
      this.ink.push(this.ink[3*k],this.ink[3*k+1],this.ink[3*k+2])
      this.mat.push(this.mat[k*2],this.mat[k*2+1])
    }
  }
  ball(c,x,y,z,w,h=w,d=w,rot=0,n=12) {
    const v=Math.max(4,Math.round(n*.6)), start=this.count, cs=circle(n)
    const a=Math.cos(rot),b=Math.sin(rot)
    for(let j=0;j<=v;j++) {
      const t=Math.PI*(j/v-.5)
      const r=Math.max(.0001,Math.cos(t)),uy=h*Math.sin(t)
      for(const [s,q] of cs) {
        const ux=w*s*r
        this.pt(c,x+a*ux-b*uy,y+ux*b+uy*a,z+q*d*r)
      }
    }
    for(let j=0;j<v;j++) this.link(start+j*n,n)
    return this
  }
  box(c,x,y,z,w,h,d,angle=0) {
    const co=Math.cos(angle),s=Math.sin(angle)
    const p=(a,b,q)=>[x+(w*a*co-h*b*s)*.5,y+(w*a*s+h*b*co)*.5,z+q*d*.5]
    for(const t of [-1,1]) {
      this.quad(c,p(-t,-1,t),p(t,-1,t),p(t,1,t),p(-t,1,t))
      this.quad(c,p(t,-1,t),p(t,-1,-t),p(t,1,-t),p(t,1,t))
      this.quad(c,p(-1,t,t),p(1,t,t),p(1,t,-t),p(-1,t,-t))
    }
    return this
  }
  bar(c,a,b,r=.05,end=r,n=8) {
    dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
    basis.setFromUnitVectors(up,dir)
    axisX.set(1,0,0).applyQuaternion(basis)
    axisZ.set(0,0,1).applyQuaternion(basis)
    const start=this.count
    for(let j=0;j<2;j++) {
      const o=j?b:a,w=j?end:r
      for(const [s,q] of circle(n)) {
        tmp.fromArray(o).addScaledVector(axisX,w*s).addScaledVector(axisZ,w*q)
        this.pt(c,tmp.x,tmp.y,tmp.z)
      }
    }
    this.link(start,n)
    return this
  }
  // Sweep a circular tube along a polyline. Project the previous section
  // onto the next normal plane to avoid a jump in the highlight at a joint.
  tube(c,points,size=.04,n=7,closed=false) {
    const start=this.count,l=points.length
    for(let j=0;j<l;j++) {
      const p=points[j]
      const a=points[j-1]||(closed?points[l-1]:p), b=points[j+1]||(closed?points[0]:p)
      dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
      if(!j || Math.abs(axisX.dot(dir))>.99) {
        if(Math.abs(dir.z)<.9) axisX.set(0,0,1)
        else axisX.set(1,0,0)
      }
      axisZ.crossVectors(axisX,dir).normalize()
      axisX.crossVectors(dir,axisZ).normalize()
      const w=p[3]??size
      for(const [s,q] of circle(n)) {
        tmp.fromArray(p).addScaledVector(axisX,w*s).addScaledVector(axisZ,w*q)
        this.pt(c,tmp.x,tmp.y,tmp.z)
      }
    }
    for(let j=1;j<l;j++) this.link(start+(j-1)*n,n)
    if(closed) this.link(start+(l-1)*n,n,start)
    return this
  }
  ring(c,x,y,z,w,h,r=.03,plane='xy',n=20,q=6) {
    const curve=circle(n).map(([a,b])=>plane==='xz'?[x+w*a,y,z+h*b]:plane==='yz'?[x,y+w*a,z+h*b]:[x+w*a,y+h*b,z])
    return this.tube(c,curve,r,q,true)
  }
  star(c,x,y,z,r,d=.05,tips=5,ratio=.51,angle=0) {
    const points=[]
    for(let j=0;j<tips*2;j++) {
      const a=j*Math.PI/tips+angle,w=r*(j%2?ratio:1)
      points.push([x+w*Math.sin(a),y+w*Math.cos(a),z])
    }
    for (let j=0;j<points.length;j++) {
      const a=points[j],b=points[(j+1)%points.length]
      this.tri(c,[x,y,z+d],b,a)
      this.tri(c,[x,y,z-d],a,b)
    }
    return this
  }
  gem(c,x,y,z,w,h,d=w,tilt=0,sides=6) {
    return this.hull(c,[[y,.001,.001,x,z],[y+h*.18,w,d,x+tilt*.18,z],
      [y+h*.74,w*.88,d*.88,x+tilt*.74,z,tint(c,0xffffff,.25)],
      [y+h,.001,.001,x+tilt,z,tint(c,0xffffff,.67)]],sides,.33,true)
  }
  leaf(c,x,y,z,dx,dy,dz,width) {
    const a=[x,y,z], b=[x+dx,y+dy,z+dz]
    const l=Math.max(.001,Math.hypot(dx,dy))
    const u=x+dx*.52,v=y+dy*.52,q=z+dz*.58
    const m=[u,v,q+width*.55], left=[u-width*dy/l,v+width*dx/l,q],
      right=[u+width*dy/l,v-width*dx/l,q]
    this.quad(c,a,m,b,left)
    this.quad(tint(c,0xffffbc,.22),a,right,b,m)
  }
  transform(start,x,y,z,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx) {
    basis.setFromEuler(new T.Euler(rx,ry,rz,'YXZ'))
    for(let i=start*3;i<this.xyz.length;i+=3) {
      tmp.fromArray(this.xyz,i)
      tmp.x*=sx;tmp.y*=sy;tmp.z*=sz
      tmp.applyQuaternion(basis)
      this.xyz[i]=tmp.x+x;this.xyz[i+1]=tmp.y+y;this.xyz[i+2]=tmp.z+z
    }
  }
  bake() {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('ink',new T.Uint8BufferAttribute(this.ink,3,true))
    geo.setAttribute('glaze',new T.Float32BufferAttribute(this.mat,2))
    geo.setIndex(this.tris)
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    return geo
  }
}
export function make(fn) {
  const b=new Forge()
  fn(b)
  return b.bake()
}
