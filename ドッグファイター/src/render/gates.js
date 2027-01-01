import * as T from '../three.js'
import {TAU} from '../math.js'
import {MeshBuilder} from './mesh.js'
import {uniform} from './light.js'

function hoop() {
  const b=new MeshBuilder()
  const pt=(a,r,z)=>[Math.sin(a)*r,Math.cos(a)*r,z]
  for(let j=0;j<72;j++) {
    const a=TAU*j/72,t=TAU*(j+1)/72
    const c=j%6===0?0xf8ffff:0x59eee6
    b.face([pt(a,.965,0),pt(a,1.021,0),pt(t,1.021,0),pt(t,.965,0)],c)
    b.face([pt(a,.965,0),pt(a,.965,-.039),pt(t,.965,-.039),pt(t,.965,0)],0x227f9e)
    b.face([pt(a,1.021,0),pt(a,1.021,-.039),pt(t,1.021,-.039),pt(t,1.021,0)],0x196e97)
    if (j%9===0) b.face([pt(a-.056,.925,0),pt(a,.834,0),pt(a+.056,.925,0)],0xffffff,1)
  }
  return b.build()
}
const Z=new T.Vector3(0,0,1)
export class Gates {
  constructor(scene,light) {
    const g=hoop()
    this.list=Array.from({length:4},(_,i)=>{
      const material=new T.ShaderMaterial({
        side:T.DoubleSide,transparent:i>0,forceSinglePass:true,depthWrite:i===0,
        uniforms:{uTime:light.u.uTime,uIndex:uniform(i)},
        vertexShader:`
          attribute vec4 paint;
          varying vec4 vColor;
          uniform float uIndex,uTime;
          void main(){
            vec3 p=position;
            if(paint.w>.5)p.xy*=.971+.035*sin(uTime*6.);
            vec3 color=mix(paint.rgb,vec3(1.,.76,.24),float(uIndex<.5&&paint.w>.5));
            vColor=vec4(color,1.-.21*uIndex);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          }`,
        fragmentShader:`
          varying vec4 vColor;
          void main(){gl_FragColor=vColor;}`
      })
      const mesh=new T.Mesh(g,material)
      mesh.visible=false
      scene.add(mesh)
      return mesh
    })
  }
  update(sim) {
    this.list.forEach((mesh,i)=>{
      const g=sim.gates[sim.gateIndex+i]
      mesh.visible=!!g
      if(!g)return
      mesh.position.copy(g.pos)
      mesh.scale.setScalar(g.r)
      mesh.quaternion.setFromUnitVectors(Z,g.dir)
    })
  }
}
