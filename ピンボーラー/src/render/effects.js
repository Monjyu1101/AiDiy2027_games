import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DynamicDrawUsage, Float32BufferAttribute,
  Mesh, ShaderMaterial, Vector3
} from '../three.js'
import {randomStream, saturate, TAU} from '../math.js'
import {BUMPERS} from '../sim/table.js'
import {rgb} from './assets.js'

const TAIL = 24
const SPARKS = 256
const CYAN = 0x41e9ff, WARM = 0xff7a19

function quads(count, attributes, uniforms, vertexShader, fragmentShader, order) {
  const geom = new BufferGeometry()
  const index = [], uv = []
  for (let i = 0; i < count; i++) {
    const x = i * 4
    index.push(x, x + 1, x + 2, x, x + 2, x + 3)
    uv.push(-1, -1, 1, -1, 1, 1, -1, 1)
  }
  geom.setIndex(index)
  geom.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  for (const [key, size] of Object.entries(attributes)) {
    const attr = new BufferAttribute(new Float32Array(4 * count * size), size)
    attr.setUsage(DynamicDrawUsage)
    geom.setAttribute(key, attr)
  }
  const mesh = new Mesh(geom, new ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true,
    depthWrite: false, blending: AdditiveBlending
  }))
  mesh.frustumCulled = false
  mesh.renderOrder = order
  return mesh
}

const vertexSpark = `
  attribute vec3 velocity, tint;
  attribute vec4 life;
  varying vec3 colorOut;
  varying vec2 coord;
  uniform float time;
  uniform float softer;
  void main() {
    float t = time-life.x;
    float age = t / max(life.y,.001);
    coord = uv;
    if(t<0. || age>1. || life.y<.001){
      colorOut=vec3(0.);
      gl_Position=vec4(0.,0.,-3.,1.);
      return;
    }
    vec3 p = position + velocity*t;
    p.y = abs(p.y - 15.*t*t);
    vec4 eye = viewMatrix*vec4(p,1.);
    vec3 dir = mat3(viewMatrix)*(velocity - vec3(0.,30.*t,0.));
    vec2 tangent = normalize(dir.xy + .0001);
    vec2 bitangent = vec2(-tangent.y,tangent.x);
    float width=life.z*(1.-age*.48);
    eye.xy += (tangent*uv.x*life.w+bitangent*uv.y)*width;
    colorOut = tint*(1.-age*age)*smoothstep(.5,1.87,-eye.z)*(1.-.68*softer);
    gl_Position=projectionMatrix*eye;
  }
`
const fragSpark = `
  varying vec2 coord;
  varying vec3 colorOut;
  void main() {
    float d=max(0.,1.-abs(coord.y))*max(0.,1.-coord.x*coord.x);
    gl_FragColor=vec4(colorOut*d*1.62,1.);
  }
`

const vertexGlint = `
  attribute vec3 tint;
  attribute float gain;
  varying vec3 lamp;
  varying vec2 coord;
  void main() {
    vec4 eye=viewMatrix*vec4(position,1.);
    if (eye.z>=-.78) {
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    lamp=tint*gain*smoothstep(.78,2.9,-eye.z)*mix(.16,1.,smoothstep(4.,18.,-eye.z));
    coord=uv;
    eye.xy += (uv+vec2(-.14,.19))*1.48;
    eye.z+=.57;
    gl_Position=projectionMatrix*eye;
  }
`
const fragGlint = `
  varying vec3 lamp;
  varying vec2 coord;
  void main() {
    vec2 p=abs(coord);
    float t=max(0.,1.-length(p));
    float a=t*t*t;
    float rays=pow(max(0.,1.-p.y*36.),3.)+pow(max(0.,1.-p.x*40.),3.);
    gl_FragColor=vec4(lamp*(a*.8+t*t*rays*2.8),1.);
  }
`

function trailMesh() {
  const count = 3 * TAIL * 2
  const g = new BufferGeometry(), ix = []
  for (let i = 0; i < count - 2; i += 2) {
    if ((i + 2) % (TAIL * 2) === 0) continue
    ix.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
  }
  g.setIndex(ix)
  for (const [key, n] of [['position', 3], ['paint', 3], ['uv', 2]]) {
    const attr = new BufferAttribute(new Float32Array(count * n), n)
    attr.setUsage(DynamicDrawUsage)
    g.setAttribute(key, attr)
  }
  const mesh = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2,
    vertexShader: `
      attribute vec3 paint;
      varying vec3 tint;
      varying vec2 coord;
      void main(){
        tint=paint;
        coord=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying vec2 coord;
      void main(){
        float d=clamp(1.-abs(coord.x),0.,1.);
        float core=pow(d,5.);
        vec3 light=tint*(.66*d*d+core*1.18)+vec3(.24)*core;
        gl_FragColor=vec4(light*coord.y,1.);
      }`
  }))
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  return mesh
}

const side = new Vector3(), eye = new Vector3(), vel = new Vector3()

class Trail {
  constructor() {
    this.path = Array.from({length: TAIL}, () => new Vector3())
    this.n = 0
    this.cursor = 0
  }
  add(b) {
    this.cursor = (this.cursor + 1) % TAIL
    this.n = Math.min(TAIL, this.n + 1)
    this.path[this.cursor].set(b.x, b.y, b.z)
  }
  write(offset, attr, camera, color) {
    const [r, g, b] = rgb(color)
    let width = 0
    for (let k = 0; k < TAIL; k++) {
      const id = (this.cursor - Math.min(this.n - 1, k) + TAIL) % TAIL
      const a = this.path[id], next = this.path[(id + TAIL - 1) % TAIL]
      const f = 1 - k / (TAIL - 1)
      vel.subVectors(a, next)
      eye.subVectors(camera.position, a)
      side.crossVectors(vel, eye).normalize()
      if (!k) width = saturate(vel.length() * 8) * .529
      side.multiplyScalar(width * (.18 + .82 * f))
      for (let i = 0; i < 2; i++) {
        const j = offset + k * 2 + i
        const d = i ? 1 : -1
        attr.position.setXYZ(j, a.x + side.x * d, a.y + side.y * d, a.z + side.z * d)
        attr.paint.setXYZ(j, r, g, b)
        attr.uv.setXY(j, d, k >= this.n - 1 ? 0 : f * f)
      }
    }
  }
}

export class Effects {
  constructor({scene, uniforms}) {
    this.random = randomStream(3274)
    this.dust = quads(SPARKS, {position: 3, velocity: 3, tint: 3, life: 4}, uniforms, vertexSpark, fragSpark, 6)
    this.lights = quads(3, {position: 3, tint: 3, gain: 1}, {}, vertexGlint, fragGlint, 5)
    this.glow = trailMesh()
    this.paths = new Map()
    this.cursor = 0
    this.reset()
    scene.add(this.glow, this.dust, this.lights)
  }

  reset() {
    this.paths.clear()
    this.dust.geometry.attributes.life.array.fill(0)
    this.dirty = true
  }

  track(m) {
    if (m.tick % 2 !== 0) return
    for (const b of m.balls) {
      if (!this.paths.has(b.id)) this.paths.set(b.id, new Trail())
      this.paths.get(b.id).add(b)
    }
    for (const id of this.paths.keys()) {
      if (!m.balls.some(b => b.id === id)) this.paths.delete(id)
    }
  }

  burst(e, t, reduced) {
    const {type, id} = e
    const style = {
      strike: [28, 0xffa135], bumper: [35, BUMPERS[id]?.color],
      target: [18, GOLD], rail: [26, id ? GOLD : CYAN], boost: [40, CYAN],
      sling: [19, WARM], steel: [10, 0xfffedd], post: [8, GOLD],
      skill: [38, GOLD], jackpot: [96, GOLD], rush: [99, 0x71eeff],
      ring: id === 2 ? [93, GOLD] : [45, CYAN]
    }[type]
    if (!style) return
    const n = Math.ceil(style[0] * (reduced ? .36 : 1))
    const attr = this.dust.geometry.attributes
    const fireworks = n > 55
    for (let i = 0; i < n; i++) {
      const tint = rgb(i % 4 === 0 ? 0xfff8d8 : style[1])
      const a = this.random() * TAU
      const speed = (fireworks ? 9 : 3) + this.random() * 10
      const vx = Math.cos(a) * speed + e.nx * 3.5
      const vz = Math.sin(a) * speed + e.nz * 3.5
      const vy = (fireworks ? 10 : 2) + this.random() * 8
      const life = (.19 + this.random() * .42) * (fireworks ? 2 : 1)
      const w = .025 + this.random() * .067
      const stretch = 1 + this.random() ** 1.6 * 6
      for (let k = 0; k < 4; k++) {
        const j = 4 * this.cursor + k
        attr.position.setXYZ(j, e.x - .38 * e.nx, e.y, e.z - .38 * e.nz)
        attr.velocity.setXYZ(j, vx, vy, vz)
        attr.tint.setXYZ(j, ...tint)
        attr.life.setXYZW(j, t, life, w, stretch)
      }
      this.cursor = (this.cursor + 1) % SPARKS
    }
    this.dirty = true
  }

  update(m, director, time, softer) {
    if (this.dirty) {
      for (const field of Object.values(this.dust.geometry.attributes)) field.needsUpdate = true
      this.dirty = false
    }
    const shine = this.lights.geometry.attributes
    const trail = this.glow.geometry.attributes
    let streaks = 0, count = 0
    for (const b of m.balls) {
      if (!director.table && b.id === m.focus) continue
      const tint = b.id === m.focus ? 0x9dfaff : 0xffdf8e
      const power = (.83 + Math.cos(time * 9) * .18) * (softer ? .74 : 1)
      for (let i = 0; i < 4; i++) {
        const j = count * 4 + i
        shine.position.setXYZ(j, b.x, b.y, b.z)
        shine.tint.setXYZ(j, ...rgb(tint))
        shine.gain.setX(j, power)
      }
      count++
      const path = this.paths.get(b.id)
      if (path && path.n > 2) {
        path.write(streaks * TAIL * 2, trail, director.camera, b.id === m.focus ? CYAN : WARM)
        streaks++
      }
    }
    this.lights.visible = count > 0
    this.lights.geometry.setDrawRange(0, 6 * count)
    if (count) for (const a of Object.values(shine)) a.needsUpdate = true
    this.glow.visible = streaks > 0
    this.glow.geometry.setDrawRange(0, 6 * (TAIL - 1) * streaks)
    if (streaks) for (const a of Object.values(trail)) a.needsUpdate = true
  }
}
const GOLD = 0xffbd27
