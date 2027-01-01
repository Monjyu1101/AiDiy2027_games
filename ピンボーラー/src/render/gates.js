import {ExtrudeGeometry, Group, Matrix4, Shape, Vector2} from '../three.js'
import {smooth, TAU} from '../math.js'
import {GATES, GOOD, crossing} from '../sim/rings.js'
import {RAILS} from '../sim/rails.js'
import {Batch, black, brass, bronze, dark, finish, ivory, light, steel} from './batch.js'
import {PORTAL} from './signals.js'

const gold = finish(0xffb327,.51,.59)
const copper = finish(0xb44a15,.61,.56)
const white = finish(0xfff8d8,.34,.73)
const gem = finish(0x009af7,.68,.74)
const upright = [0,0,0]
function plate(b, contour, depth, z, mat) {
  const shape = new Shape(contour.map(([x,y]) => new Vector2(x,y)))
  const g = new ExtrudeGeometry(shape,{depth, bevelThickness:.012, bevelSize:.013,
    steps:1, bevelSegments:1, curveSegments:1})
  b.add(g,mat,[0,0,z])
}

function jewel(b,x,y,r,z,ch,accent) {
  const point = dz => [x,y,z+dz]
  b.rod(point(-.079),point(.042),r,bronze,8,r*1.14)
  b.rod(point(.042),point(.109),r*1.14,gold,8,r*.91)
  b.rod(point(.109),point(.144),r*.88,black,8,r*.85)
  b.rod(point(.145),point(.178),r*.77,gem,8,r*.6)
  b.rod(point(.178),point(.239),r*.647,light(accent,ch,1.39),8,r*.28)
  b.rod(point(.24),point(.258),r*.238,ivory,8,r*.097)
}

function portal(b, ch, color) {
  const yellow = light(0xffba23,ch,1.59)
  b.ring([0,0,0],1.341,.163,bronze,56,upright,9)
  b.ring([0,0,.032],1.317,.138,dark,56,upright,9)
  b.ring([0,0,.121],1.427,.061,gold,56,upright,7)
  b.ring([0,0,.131],1.217,.055,white,56,upright,7)
  b.ring([0,0,.136],1.129,.056,yellow,56,upright,7)
  b.ring([0,0,.068],1.089,.033,light(color,ch,1.24),56,upright,6)
  for (let i = 0; i < 32; i++) {
    const a = TAU*i/32
    const xy = (r,z) => [Math.cos(a)*r,Math.sin(a)*r,z]
    b.box(xy(1.315,.174),[.127,.098,.072],i%4 ? yellow : white,[0,0,a+Math.PI*.25])
    if (!(i % 4)) b.box(xy(1.523,.066),[.132,.143,.18],brass,[0,0,a+Math.PI*.25])
  }
  for (const s of [-1,1]) {
    b.rod([s*.704,-.267,0],[s*1.03,-.937,0],.082,steel,8,.104)
    b.rod([s*.739,-.337,.072],[s*1.023,-.892,.087],.034,yellow,7)
    const crest = [[.048,1.428],[.283,1.492],[.91,1.874],[.697,1.466],
      [.886,1.451],[.488,1.286],[.348,1.304]].map(([x,y]) => [s*x,y])
    plate(b,crest,.071,.028,copper)
    b.rod([s*.114,1.415,.126],[s*.897,1.873,.134],.123,gold,7,.003)
    b.rod([s*.088,1.381,.173],[s*.637,1.642,.179],.044,white,6,.005)
    jewel(b,s*1.358,0,.258,.113,ch,color)
  }
  plate(b,[[0,2.133],[.251,1.57],[.089,1.443],[0,1.31],[-.251,1.57]],.15,0,gold)
  plate(b,[[0,2.016],[.127,1.631],[-.127,1.631]],.042,.151,yellow)
  jewel(b,0,1.469,.332,.19,ch,color)
}

function wing(b, ch, color) {
  // Five layered flight feathers and two raised gold coverts. Each inset
  // has its own bevel so the lit vane catches the light at an angle.
  const tips = [[2.09,1.912],[2.28,1.271],[2.176,.597],[1.927,-.012],[1.507,-.583]]
  for (const [i,[x,y]] of tips.entries()) {
    const dy = .524-i*.164, z = (4-i)*.057
    const shape = [[.064,.057],[.297,dy+.224],[x*.579,y*.49+.088],[x,y],
      [x*.844,y*.716-.083],[x*.623,y*.518-.253],[.337,dy-.331]]
    plate(b,shape,.073,z,i%2 ? copper : gold)
    plate(b,[[.325,dy+.126],[x*.623,y*.534+.004],[x*.921,y*.895],
      [x*.704,y*.566-.104],[x*.568,y*.487-.143],[.41,dy-.207]],.026,z+.085,
      i%2 === 0 ? white : light(color,ch,1.11))
    b.rod([.373,dy-.052,z+.14],[x*.934,y*.871,z+.149],.035,
      i%2 ? gold : light(0xffbe43,ch,1.16),6,.004)
  }
  plate(b,[[-.062,.132],[.213,.517],[1.042,1.014],[.787,.529],[1.047,.46],
    [.681,.041],[.781,-.13],[.233,-.323],[.052,-.302]],.129,.331,bronze)
  plate(b,[[.029,.038],[.273,.446],[.84,.832],[.542,.382],[.842,.382],
    [.536,.073],[.639,-.081],[.24,-.224]],.052,.46,gold)
  plate(b,[[.092,.032],[.298,.334],[.551,.506],[.386,.238],[.587,.251],[.324,-.064]],.029,.522,
    light(color,ch,1.18))
}

export class Gates {
  constructor({scene,materials,glow}) {
    this.sites = [0,1].map(index => {
      const ch = PORTAL+index, f = GATES[index], color = RAILS[index].color
      const group = new Group()
      scene.add(group)
      group.position.copy(f.center)
      group.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(f.right,f.up,f.forward.clone().negate()))
      const hoop = new Batch(), feathers = new Batch()
      portal(hoop,ch,color)
      wing(feathers,ch,color)
      hoop.build(materials,group)
      const right = feathers.build(materials,group)
      const left = right.clone()
      group.add(left)
      for (const [x,y] of [[-1.27,.01],[1.27,.01],[0,1.45]]) {
        const p = f.center.clone().addScaledVector(f.right,x).addScaledVector(f.up,y)
        glow.add(p.toArray(),1.9,0xffce51,ch,.37)
      }
      return {group,ch,wings:[left,right],index}
    })
  }

  update(m, signals, softer) {
    for (const {group,ch,wings,index} of this.sites) {
      const match = b => b?.ride && Math.min(1,b.ride.index) === index
      const ball = match(m.ball) ? m.ball : m.balls.find(match)
      const ride = m.rings && ball?.ride
      group.visible = m.rings
      const offset = ride ? crossing(ride) : 10
      const span = smooth(-1.1,-.32,offset) * smooth(.689,.392,offset)
      const shine = smooth(-GOOD-.121,-GOOD,offset)*smooth(GOOD+.157,GOOD,offset)
      const win = ride?.prize ? smooth(.498,.048,m.time-ride.prizeAt) : 0
      signals.values[ch] = m.rings ? .084 + .51*span + (softer ? .14 : .51)*shine + (softer ? .25 : 1.19)*win : 0
      for (const [i,w] of wings.entries()) {
        const side = i===0 ? -1 : 1
        w.visible = span > .012
        w.position.set(1.38*side,0,-.49)
        w.scale.set(side*span,.26+.74*span,1)
        w.rotation.z = side * ((1-span)*.35 + (softer ? 0 : win * .271))
      }
    }
  }
}
