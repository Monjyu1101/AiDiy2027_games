import {Mesh, PlaneGeometry, ShaderMaterial} from '../three.js'
import {RAD, TAU} from '../math.js'
import {SHOOTER, SIDES} from '../sim/table.js'
import {HZ} from '../sim/physics.js'
import {canvas, texture} from './assets.js'
import {Batch, black, blue, brass, bronze, dark, finish, light, steel} from './batch.js'
import {CYAN, GOLD} from './deck.js'
import {CHASE, DRAW, HYPER, LED, READY, THROTTLE} from './signals.js'

const X = SHOOTER, Y = 1, Z = 10.72
const facing = [Math.PI / 2,0,0]
const upright = [0,0,0]
const gunmetal = finish(0x243a62,.57,.8)
const trim = finish(0xffbd54,.39,.47)
const support = finish(0x0a142b,.28,.42)

// A continuous annular segment with bevelled edges. The opening is larger
// than the rolling ball even directly beneath the rotating cage.
function arc(b, start, end, radius, tube, z, coat, n) {
  const path = []
  for (let i = 0; i <= n; i++) {
    const a = (start + (end - start) * i / n) * RAD
    path.push([X + radius * Math.cos(a), Y + radius * Math.sin(a), z])
  }
  b.pipe(path,tube,coat,7)
}

// Bake the launch hardware into the static cabinet, including it in both
// reflection and ball-clearance passes.
export function gantry(b, glow) {
  // Three concentric trim profiles on the camera side of the bearing.
  arc(b,0,180,1.187,.148,Z-.19,support,32)
  arc(b,0,180,1.117,.052,Z-.066,steel,32)
  arc(b,0,180,1.286,.053,Z-.051,brass,32)
  arc(b,0,180,1.097,.037,Z+.127,light(0xd2faff,READY,1.13),32)
  for (const s of SIDES) {
    const x = X + s * 1.168
    const elbow = X + s * 1.022
    // Paired shoulder housings, radial braces and spool fasteners.
    b.box([x,1.05,Z],[.291,2.12,.59],gunmetal)
    b.box([x + s * .17,1.105,Z],[.188,2.218,.492],blue)
    b.beam([x,2.031,Z],[X + s * .744,2.564,Z],.34,.327,gunmetal)
    b.beam([x + s * .105,2.074,Z+.071],[X + s * .866,2.539,Z+.071],.105,.104,trim)
    b.box([x + s * .194,1.681,Z+.241],[.091,.703,.042],light(GOLD,HYPER,1.36))
    b.box([x,1.415,Z+.294],[.192,1.199,.043],black)
    for (let j = 0; j < 5; j++) {
      b.box([x,.911 + .185 * j,Z+.321],[.142,.117,.022],light(CYAN,DRAW + j,1.26))
    }
    b.disc([elbow,2.128,Z+.211],.226,.164,brass,10,.187,facing)
    b.disc([elbow,2.128,Z+.302],.162,.06,black,10,.143,facing)
    b.disc([elbow,2.128,Z+.331],.109,.065,light(GOLD,THROTTLE,1.27),10,.084,facing)
    glow.add([elbow,2.128,Z+.423],.66,GOLD,THROTTLE,.78)
    glow.add([elbow,2.128,Z+.41],1.16,0xffbe52,THROTTLE,.45,.071)
    b.box([x,1.889,Z+.332],[.149,.211,.065],steel)
    b.box([x,1.889,Z+.371],[.11,.046,.026],bronze)
    b.box([X + s * .728,2.434,Z-.074],[.367,.253,.256],dark)
    b.rod([X + s * .819,2.35,Z + .13],[X + s * .567,2.176,Z + .13],.077,brass,8)
    // Recessed raceway panels keep the walls readable at ball height.
    for (let i = 0; i < 10; i++) {
      const z = 13.343 - i * 2.49
      const wall = X + s * .882
      b.box([wall,.412,z],[.05,.474,2.39],i % 2 ? gunmetal : dark)
      b.box([wall - s * .03,.421,z],[.037,.325,2.29],support)
      b.box([wall - s * .054,.316,z],[.016,.028,2.19],light(CYAN,LED + i % 8,.94))
      b.box([wall - s * .054,.557,z],[.016,.017,2.19],trim)
      b.box([wall - s * .06,.435,z - .52],[.042,.068,.975],light(0x67dbff,DRAW + i,1.21))
      for (let k = 0; k < 4; k++) {
        b.box([wall - s * .064,.44,z + .324 + k * .175],[.037,.176,.084],
          k ? blue : light(CYAN,CHASE + i % 8,1.54),[-.45,0,0])
      }
      b.box([wall - s * .037,.539,z + 1.142],[.055,.56,.114],steel)
    }
  }
  for (const unit of [-1,1]) {
    for (let i = 0; i < 5; i++) {
      const a = 90 + unit * (i * 16 + 12)
      arc(b,a - 6,a + 6,1.29,.036,Z+.047,light(GOLD,DRAW + i + 5,1.12),3)
    }
  }
  b.box([X,2.592,Z+.02],[2.23,.491,.421],brass)
  b.box([X,2.581,Z+.068],[2.151,.421,.414],black)
  for (const s of SIDES) {
    b.box([X + s * .977,2.582,Z+.244],[.082,.411,.096],steel)
    b.box([X + s * .977,2.582,Z+.299],[.053,.264,.026],light(CYAN,READY,1.21))
    b.box([X + s * .82,2.864,Z],[.401,.152,.36],gunmetal)
  }
  b.box([X,2.838,Z+.053],[1.41,.066,.249],light(GOLD,HYPER,1.13))
}

export function bearing(material, parent) {
  const b = new Batch()
  b.ring([0,0,.068],1.172,.101,dark,48,upright,7)
  b.ring([0,0,.155],1.145,.024,steel,48,upright,6)
  for (let j = 0; j < 24; j++) {
    const a = j * TAU / 24
    const point = (r,z) => [Math.cos(a) * r,Math.sin(a) * r,z]
    const tilt = [0,0,a - .195]
    b.box(point(1.219,.122),[.19,.237,.154],j % 3 === 2 ? trim : gunmetal,tilt)
    b.box(point(1.224,.208),[.149,.192,.029],support,tilt)
    b.box(point(1.216,.224),[.089,.154,.023],j % 3 === 2 ?
      light(GOLD,THROTTLE,1.32) : light(0x4eefff,READY,1.2),tilt)
  }
  const part = b.build(material,parent)
  part.position.set(X,Y,Z)
  return part
}

function atlas() {
  const c = canvas(768,768)
  c.fillStyle = '#020a1c'
  c.fillRect(0,0,768,768)
  for (const [i,[word,color]] of [
    ['READY','#69f3ff'],['CHARGE','#98d9ff'],['SKILL','#53ffc2'],
    ['SPIRAL','#ffbd27'],['GO!','#ffdf4b'],['ORBIT','#53cdff']
  ].entries()) {
    c.save()
    c.translate(384,i * 128 + 64)
    c.fillStyle = color
    c.shadowColor = color
    c.shadowBlur = 17
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'italic 900 117px Bahnschrift, "Arial Black", sans-serif'
    c.letterSpacing = '9px'
    c.fillText(word,0,10,516)
    for (const s of SIDES) {
      c.scale(-1,1)
      for (let j = 0; j < 3; j++) {
        c.globalAlpha = .32 + j * .34
        c.beginPath()
        const x = -384 + j * 39
        c.moveTo(x + 4,-41)
        c.lineTo(x + 27,-41)
        c.lineTo(x + 49,0)
        c.lineTo(x + 27,41)
        c.lineTo(x + 4,41)
        c.lineTo(x + 27,0)
        c.fill()
      }
    }
    c.restore()
  }
  return texture(c)
}

export class LaunchSign {
  constructor({scene}) {
    const material = new ShaderMaterial({
      uniforms: {letters:{value:atlas()}, row:{value:0}},
      vertexShader:`
        uniform float row;
        varying vec2 uvSign;
        void main(){
          uvSign=vec2(uv.x,1.-(row+.996-.992*uv.y)/6.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D letters;
        varying vec2 uvSign;
        void main(){
          vec3 col=texture2D(letters,uvSign).rgb;
          vec2 pos=fract(uvSign*vec2(122.,120.));
          float dotmask=1.-smoothstep(.252,.558,length(pos-.5));
          float grid=1.-smoothstep(.14,.69,fwidth(uvSign.x)*122.);
          gl_FragColor=vec4(col*(1.14-grid*.434*(1.-dotmask)),1.);
        }`
    })
    this.mesh = new Mesh(new PlaneGeometry(1.856,.33),material)
    this.mesh.position.set(X,2.585,Z+.284)
    scene.add(this.mesh)
    this.row = material.uniforms.row
  }
  update(m, table, hints) {
    const launch = m.ball.inLane
    this.mesh.visible = !table && (launch || m.ball.z > Z)
    this.row.value = !launch ? 5 : !m.charging ? m.phase === 'live' ? 4 : 0 :
      m.power === 1 ? 3 : hints && m.aimed ? 2 : 1
  }
}

export function spin(part, m, softer) {
  const life = m.ball.life / HZ
  const launch = m.ball.inLane && m.phase === 'live'
  const charge = launch ? m.charge : m.power
  const coast = launch ? .371 * Math.min(1,life * 4) : 0
  part.rotation.z = (.16 - .265 * charge - coast - m.tick * .044 / HZ) * TAU * (softer ? .36 : 1)
}
