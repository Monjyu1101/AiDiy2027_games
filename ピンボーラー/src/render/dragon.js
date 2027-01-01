import {CatmullRomCurve3, Matrix4, ShaderMaterial, Vector3} from '../three.js'
import {clamp, smooth} from '../math.js'
import {dragonForm, PITCH, SPINE, LINKS} from './dragon-form.js'
import {Flares} from './materials.js'
import {RUSH} from './signals.js'

const up = new Vector3(0,1,0)
const x = new Vector3(), y = new Vector3(), z = new Vector3(), point = new Vector3()
const a = new Vector3(), b = new Vector3(), lean = new Vector3()
const turn = new Matrix4(), offset = new Matrix4()
const count = SPINE + LINKS + 1

// A closed curve outside the rails. The two crossings pass BELOW the cabinet
// and behind the backglass. The course need not change when the player hits V.
const course = new CatmullRomCurve3([
  [24,3,-26],[32,1,-20],[35,-3.1,-12],[30,-2.3,-4],[25.29,-.02,2.9],[21.15,-.39,9.02],
  [18.9,-4.5,13.1],[13,-11.4,14.8],[4,-14.3,9.2],[-9,-11,3.5],[-18.1,-9.5,5.6],
  [-20.21,-3.25,8.91],[-20.06,1.33,6.8],[-23.46,2.32,.56],[-30.25,-2.31,-8.5],[-33,.2,-16.8],
  [-29,6.5,-22.7],[-18,13.3,-28],[-5,17.2,-33],[8,14.6,-33.3]
].map(p => new Vector3(...p)), true)
course.arcLengthDivisions = 1536
const distance = course.getLength()
const samples = course.getSpacedPoints(2048)
const speed = 8.24
export const PERIOD = distance / speed
function orbit(d, p) {
  const t = (d / distance - Math.floor(d / distance)) * (samples.length - 1)
  // A tiny negative distance can round to exactly 1 after wrapping.
  const j = Math.min(samples.length - 2, Math.floor(t))
  return p.lerpVectors(samples[j],samples[j + 1],t - j)
}

function center(t, d, p) {
  // A small rising and falling wave runs aft without chaining Euler angles.
  orbit(t * speed + 8.26 - d,p)
  const wave = Math.sin(t * 2.42 - d * .214)
  p.x += wave * (.43 + .42 * d / 52)
  p.y += Math.sin(t * 2 - d * .28) * .84
  p.z += Math.cos(t * 1.31 - d * .169) * .44
  return p
}

function pose(m, t, i, look = 0) {
  const d = i * PITCH
  const radius = look ? 3.16 : 1.84
  center(t,d,point)
  center(t,d - radius,a)
  center(t,d + radius,b)
  z.subVectors(a,b).normalize()
  if (look) {
    // Look into the turn from the neck, with a lifted chin during the roar.
    lean.set(-point.x,5 - point.y,-point.z * .72).normalize()
    z.lerp(lean,.284 + .126 * Math.cos(t * 1.23) + look * .115)
    z.y += .132 + look * .237
    z.normalize()
  }
  const roll = .17 * Math.sin(t * 1.66 - d * .123) - .31 * z.x
  x.crossVectors(up,z).normalize().applyAxisAngle(z,roll)
  y.crossVectors(z,x)
  m.makeBasis(x,y,z)
  m.setPosition(point.addScaledVector(z,d))
}

export class Flight {
  constructor() {
    this.bones = Array.from({length:count}, () => new Matrix4())
  }
  update(t, roar) {
    const bones = this.bones
    for (let i = 0; i <= LINKS; i++) pose(bones[i + SPINE],t,i)
    pose(bones[0],t,0,.01 + roar)
    bones[0].scale(a.setScalar(1.19))
    // Rotate the lower jaw about the hinge behind the cheek, not its centre.
    const open = .146 + .067 * Math.sin(t * 3.263) + roar * .328
    turn.makeRotationX(open)
    a.set(0,-.594,.16)
    b.copy(a).applyMatrix4(turn)
    turn.setPosition(a.sub(b))
    bones[1].multiplyMatrices(bones[0],turn)
    for (let i = 2; i < SPINE; i++) {
      const side = i % 2 === 0 ? -1 : 1
      const j = i < 4 ? 6 : 18
      const joint = bones[i].copy(bones[SPINE + j])
      joint.multiply(offset.makeTranslation(0,0,-j * PITCH))
      joint.multiply(turn.makeRotationZ(side * (.094 * Math.sin(t * 3 + i) + .144 * roar)))
      joint.multiply(turn.makeRotationX(.223 * Math.sin(t * 2.62 + i * Math.PI * .72)))
      joint.scale(a.setScalar(i >= 4 ? .94 : 1.13))
    }
    return bones
  }
}

function finishDragon(room, bones) {
  return new ShaderMaterial({
    uniforms: {room, joints:{value:bones}, age:{value:0}, eclipse:{value:0}, flare:{value:0},
      wave:{value:-3}, level:{value:1}},
    vertexShader:`
      attribute float link;
      attribute vec3 ink;
      attribute vec4 surface;
      uniform mat4 joints[${count}];
      varying vec3 vN;
      varying vec3 vPos;
      varying vec3 vInk;
      varying vec3 style;
      varying float tail;
      void main() {
        int i=int(link);
        mat4 rig=joints[i]*(1.-fract(link))+joints[i+1]*fract(link);
        vec4 p=rig*vec4(position,1.);
        vPos=p.xyz;
        vN=mat3(rig)*normal;
        vInk=ink;
        style=surface.xyz;
        tail = link<2. ? -.018*position.z :
          link<4. ? .166 : link<6. ? .5 : (link-${SPINE}.)/${LINKS}.;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform samplerCube room;
      uniform float age;
      uniform float eclipse;
      uniform float flare;
      uniform float wave;
      uniform float level;
      varying vec3 vN;
      varying vec3 vPos;
      varying vec3 vInk;
      varying vec3 style;
      varying float tail;
      void main() {
        float appear = smoothstep(-.24,.13,age*1.54-tail-.32)*eclipse;
        if (appear < .997) {
          // Dissolve into stardust from the tip of the tail.
          float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          if(appear<=grain) discard;
        }
        vec3 n=normalize(vN);
        vec3 v=normalize(cameraPosition-vPos);
        float diffuse = max(dot(n,vec3(-.485,.728,.485)),0.);
        float edge = 1.-max(dot(n,v),0.);
        float rim = edge*edge;
        vec3 reflectance=textureCube(room,reflect(-v,n)).rgb;
        vec3 fill=vec3(.272,.317,.54)+diffuse*vec3(.89,.89,.754)+.114*n.y;
        vec3 color = vInk*mix(fill,.26+reflectance*1.12,style.x*.65);
        color += max(vec3(0.),reflectance-.46)*style.y*.52;
        color += vInk*style.z + max(style.z-.83,0.)*vec3(.63,.32,.051);
        color += vec3(.063,.49,1.)*rim*(.48+.44*max(0.,n.y));
        float trail = 1.-smoothstep(.01,.27,abs(tail-wave));
        float spark = max(flare*.42,trail);
        vec3 light = mix(vec3(.094,.513,1.),vec3(1.,.537,.089),spark);
        color = color*level + light*(.076*rim + spark*(.18+rim*.44) + (1.-appear)*.66);
        gl_FragColor=vec4(color,1.);
      }`
  })
}

export class Dragon {
  constructor({scene,uniforms}) {
    this.rig = new Flight()
    const mat = finishDragon(uniforms.room,this.rig.bones)
    this.uniforms = mat.uniforms
    this.mesh = dragonForm(mat,scene)
    const eyes = new Flares()
    for (const s of [-1,1]) {
      const center = [s * 1.31,.445,1.65]
      eyes.add(center,1.2,0xff4d03,RUSH,.78,.91)
      eyes.add(center,1.97,0xffaa1f,RUSH,.62,.073)
    }
    this.eyes = eyes.build(uniforms,scene)
    this.eyes.matrixAutoUpdate = false
    this.eyes.frustumCulled = false
    this.warm = false
  }
  update(m, table, softer, active) {
    const f = this.uniforms
    const elapsed = m.time - m.rushSince
    const opacity = m.rush ? 1 : smooth(.77,0,m.time - m.calmSince)
    const visible = active && opacity > 0 && m.stats.rushes > 0
    this.eyes.visible = visible && elapsed > .23 && opacity > .45
    // Prime the shader behind the boot screen. Avoid a compilation stall on
    // the exact frame the third bumper is hit.
    this.mesh.visible = visible || !this.warm
    this.warm = true
    if (!this.mesh.visible) return
    const hit = m.time - m.jackpotAt
    const flare = smooth(1.27,.034,hit) * smooth(-.08,.13,hit)
    const roar = Math.max(smooth(2.11,.37,elapsed),flare)
    f.age.value = elapsed
    f.eclipse.value = visible ? opacity : 0
    f.flare.value = softer ? 0 : flare
    f.wave.value = softer ? -3 : hit * 1.23
    f.level.value = (table ? .852 : .94) * (softer ? .78 : 1)
    this.rig.update(elapsed,roar)
    if (this.eyes.visible) {
      this.eyes.matrix.copy(this.rig.bones[0])
      this.eyes.matrixWorldNeedsUpdate = true
    }
  }
}
