import {AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial} from '../three.js'
import {smooth, TAU} from '../math.js'
import {GATES} from '../sim/rings.js'
import {RAILS} from '../sim/rails.js'

// A pulse runs down the actual wire form. Each strip samples the transported
// cross-section of the coil. In ball view we see it overtake the camera,
// from the table it winds around the track and disperses at the return lip.
const vs = `
  attribute vec3 railUp,railRight,phase;
  uniform float progress,age,turn,gain;
  varying vec3 flame;
  void main(){
    float d = phase.x - progress;
    float theta = phase.y + turn*(phase.x*.495 - age*4.8);
    float f = sin(phase.y*3.4+1.7);
    float front = min(16., age*56.) + f*1.85;
    float tail = max(-4.,front - 18.);
    float strength = smoothstep(tail,tail+3.,d)*(1.-smoothstep(front-3.,front,d));
    float radius = 1.38 + .115*f + .13*sin(theta+age*4.);
    float a = theta + phase.z * (.09+.043*f) * (.38+.62*strength);
    vec3 p = position + radius * (cos(a)*railRight + sin(a)*railUp);
    vec4 eye = viewMatrix*vec4(p,1.);
    float viewFade = smoothstep(.62,1.6,-eye.z);
    flame = vec3(phase.z,phase.x*3.6-age*35.+phase.y*4.,gain*strength*viewFade);
    gl_Position = projectionMatrix * eye;
  }
`
const fs = `
  varying vec3 flame;
  uniform float golden;
  void main(){
    float edge = max(0.,1.-abs(flame.x));
    float beam = edge*edge;
    float glint = .74+.26*smoothstep(.18,1.,sin(flame.y));
    vec3 rim = mix(vec3(.035,.49,1.),vec3(1.,.361,.025),golden);
    vec3 core = mix(vec3(.76,1.,1.),vec3(1.,.964,.417),golden);
    vec3 c = rim * (.27*edge+.75*beam) + core * pow(beam,3.) * glint;
    gl_FragColor = vec4(c*flame.z,1.);
  }
`

function strips(index,scene) {
  const rail = RAILS[index], g = new BufferGeometry()
  const fields = {position:[],railUp:[],railRight:[],phase:[]}, indices = []
  const frames = rail.frames.filter((f,i) => i%2===0 && f.d >= GATES[index].d-10 && f.d < rail.length-2.72)
  for (let i = 0; i < 5; i++) {
    for (const [j,f] of frames.entries()) {
      const k = fields.position.length/3
      for (const u of [-1,1]) {
        fields.position.push(...f.center.toArray())
        fields.railUp.push(...f.up.toArray())
        fields.railRight.push(...f.right.toArray())
        fields.phase.push(f.d-GATES[index].d,i*TAU/5,u)
      }
      if (j) indices.push(k-2,k-1,k,k,k-1,k+1)
    }
  }
  for (const [name,values] of Object.entries(fields)) g.setAttribute(name,new Float32BufferAttribute(values,3))
  g.setIndex(indices)
  const material = new ShaderMaterial({
    uniforms:{progress:{value:0},age:{value:0},gain:{value:0},turn:{value:rail.side},golden:{value:1}},
    vertexShader:vs,fragmentShader:fs,transparent:true,blending:AdditiveBlending,depthWrite:false,side:DoubleSide
  })
  material.forceSinglePass = true
  const mesh = new Mesh(g,material)
  mesh.visible = false
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  scene.add(mesh)
  return mesh
}

export class Ribbons {
  constructor({scene}) {
    this.items = [0,1].map(i => strips(i,scene))
  }

  update(m,table,softer,motion,prime) {
    for (const mesh of this.items) {
      mesh.visible = prime
      mesh.material.uniforms.gain.value = 0
    }
    if (!m.rings || softer || motion === 0) return
    for (const b of m.balls) {
      const r = b.ride
      if (!r?.prize) continue
      const age = m.time - r.prizeAt
      if (age < 0 || age > .74) continue
      const mesh = this.items[Math.min(1,r.index)]
      const u = mesh.material.uniforms
      if (mesh.visible && b.id !== m.focus) continue
      mesh.visible = true
      u.progress.value = r.d - GATES[r.index].d
      u.age.value = age
      u.golden.value = r.prize===2 ? 1 : 0
      u.gain.value = smooth(0,.062,age) * smooth(.74,.43,age) * (table ? 1.1 : .827)
    }
  }
}
