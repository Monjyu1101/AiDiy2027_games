import {AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial} from '../three.js'
import {HZ} from '../sim/physics.js'
import {SHOOTER, START} from '../sim/table.js'
import {SKY_START} from '../sim/rails.js'
import {randomStream, smooth, TAU} from '../math.js'

// Broken arcs in world space. The player flies through their centres.
// The same geometry seen from above follows the actual shot line.
const vertex = `
  uniform float distanceRun, clockTime, radius, launch, strength;
  attribute vec2 edge;
  attribute float type;
  varying vec3 lightOut;
  void main() {
    float a = position.x;
    float z = position.y;
    float noise = position.z;
    float hot = 1.;
    float r;
    if (type < .5) {
      z = (z*3.43+3.68)*mix(1.,.723,launch);
      float past = distanceRun-z;
      float drift = smoothstep(-3.,3.,past);
      r = radius*(.934+drift*.27+.087*edge.x);
      a += .27*sin(noise*6.28 + clockTime*3.1);
      a += edge.x*.047;
      hot = smoothstep(-12.,-4.,past)*(1.-smoothstep(-.12,3.87,past));
      hot *= .33 + .492*smoothstep(-6.8,-1.3,past);
    } else {
      r = radius*(.76+noise*.47+.019*edge.x);
      z = fract(z-clockTime*(.49+.59*noise))*20. + .4;
      z += edge.y*(.41+1.35*noise)*radius;
      hot = smoothstep(-9.,-2.,distanceRun-z)*(1.-smoothstep(.36,3.4,distanceRun-z));
      hot *= mix(.28,.84,noise);
    }
    vec3 here = vec3(cos(a)*r,sin(a)*r,-z);
    vec4 eye = modelViewMatrix*vec4(here,1.);
    hot *= smoothstep(.29,1.03,-eye.z);
    lightOut = vec3(edge,hot*strength);
    gl_Position = projectionMatrix*eye;
  }
`

const fragment = `
  uniform float warm;
  varying vec3 lightOut;
  void main() {
    float beam = max(0.,1.-abs(lightOut.x));
    float tip = 1.-smoothstep(.46,1.,abs(lightOut.y));
    vec3 color = mix(vec3(.07,.68,1.),vec3(1.,.49,.09),warm);
    vec3 core = mix(vec3(.82,1.,1.),vec3(1.,.97,.58),warm);
    vec3 halo = color * (.35*beam+beam*beam) + core*pow(beam,5.);
    gl_FragColor=vec4(halo*tip*lightOut.z,1.);
  }
`

function wakeGeometry() {
  const g = new BufferGeometry()
  const pos = [], edges = [], type = [], ix = []
  function segment(a,z,f,u,streak,joined) {
    const k = type.length
    for (const sign of [-1,1]) {
      pos.push(a,z,f)
      edges.push(sign,u)
      type.push(streak)
    }
    if (joined) ix.push(k-2,k-1,k,k,k-1,k+1)
  }
  const random = randomStream(571)
  for (let i=0;i<5;i++) {
    for (let j=0;j<7;j++) {
      const f = random(), half = j%3 ? .34 : .264
      const angle = j*TAU/7 + i*.146
      for (let s=0;s<=10;s++) {
        const u = s*.2-1
        segment(angle+half*u,i,f,u,0,s)
      }
    }
  }
  for (let i=0;i<56;i++) {
    const a = i*TAU/56, z=random(), f=random()
    for (const u of [-1,0,1]) segment(a,z,f,u,1,u>-1)
  }
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('edge',new Float32BufferAttribute(edges,2))
  g.setAttribute('type',new Float32BufferAttribute(type,1))
  g.setIndex(ix)
  return g
}

export class Wake {
  constructor({scene}) {
    this.u = {
      strength:{value:0},distanceRun:{value:0},clockTime:{value:0},
      radius:{value:1},launch:{value:0},warm:{value:0}
    }
    const material = new ShaderMaterial({
      uniforms:this.u, vertexShader:vertex, fragmentShader:fragment, transparent:true,
      depthWrite:false,blending:AdditiveBlending,side:DoubleSide
    })
    material.forceSinglePass = true
    this.mesh = new Mesh(wakeGeometry(),material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3
    this.mesh.visible = false
    scene.add(this.mesh)
  }

  update(m, table, softer, motion, prime) {
    const {mesh,u} = this
    mesh.visible = prime
    u.strength.value = 0
    if (!m.ball || softer || !motion || !m.balls.length) return
    const b = m.ball, charging = m.charging
    const lane = charging || b.inLane || b.ride?.index === 2
    const shot = b.boostLine
    if (!lane && !shot) return
    const age = lane ? b.life/HZ : (m.tick-shot.tick)/HZ
    if (age>.69 || (m.phase==='ready' && m.power<.747)) return
    let dist, strength
    if (lane) {
      dist = b.ride ? START-SKY_START+b.ride.d : START-b.z
      const power = charging ? m.power : m.charge
      strength = charging ? .59*smooth(.747,1,power) : (.56+.51*power)*smooth(15,9.7,dist)
      mesh.position.set(SHOOTER,1.04,START)
      mesh.rotation.y = 0
      u.warm.value = smooth(.71,1,power)
    } else {
      dist = (b.x-shot.x)*shot.dx + (b.z-shot.z)*shot.dz
      strength = smooth(0,.094,age)*smooth(.616,.407,age)*smooth(21,16,dist)
      mesh.position.set(shot.x,.89,shot.z)
      mesh.rotation.y = Math.atan2(-shot.dx,-shot.dz)
      u.warm.value = 0
    }
    if (!(strength>.01)) return
    mesh.visible = true
    u.distanceRun.value = dist
    u.clockTime.value = m.tick/HZ
    u.radius.value = lane ? .892 : 1.59
    u.launch.value = lane ? 1 : 0
    u.strength.value = strength*(table ? 1.05 : motion===2 ? 1.27 : .92)
  }
}
