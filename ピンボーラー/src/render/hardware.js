import {Shape, ShapeGeometry, Vector2} from '../three.js'
import {TAU} from '../math.js'
import {BANK, CORE, LED} from './signals.js'
import {black, brass, dark, finish, ivory, light, steel} from './batch.js'

// A lightning emblem stamped in each stand-up target. Local +Z points
// towards the playfield on either side, so the glyph always reads upright.
const bolt = new ShapeGeometry(new Shape([
  [-.03,.339], [.206,.339], [.029,.068], [.219,.068], [-.152,-.348], [-.04,-.053], [-.208,-.053]
].map(([x,y]) => new Vector2(x,y))))
const ring = finish(0x10132b,.23,.4)
const recess = finish(0x080b16,.45,.6)

export function target(b, glow, w, paint) {
  const {x,z,side:s,pts:[a,e]} = w
  const angle = Math.atan2(e[0]-a[0],e[1]-a[1])-s*Math.PI/2
  const nx = Math.sin(angle), nz = Math.cos(angle)
  const point = (u,v,d) => [x+nx*d+nz*u, v, z+nz*d-nx*u]
  const rot = [0,angle,0]
  const ch = BANK + w.id, color = light(paint,ch,1.02)
  const box = (u,v,d,width,height,depth,coat,spin = 0) =>
    b.box(point(u,v,d),[width,height,depth],coat,[0,angle,spin,'YXZ'])
  // The board's front, including the metal fasteners, meets the same plane
  // as the collision rubber. The lenses in the glass are recessed.
  box(0,.659,-.016,1.746,1.312,.298,steel)
  box(0,.684,.125,1.676,1.206,.058,black)
  box(0,.696,.152,1.415,.973,.023,color)
  box(0,.696,.164,1.351,.899,.015,ring)
  box(0,.711,.173,.586,.586,.013,brass,Math.PI*.25)
  box(0,.711,.181,.524,.524,.011,recess,Math.PI*.25)
  b.add(bolt, light(0xffdb62,ch,1.49), point(0,.711,.192), rot)
  for (const side of [-1,1]) {
    for (let i = 0; i < 2; i++) {
      box(side*.52,.704+i*.298-.149,.174,.075,.366,.018,color,side*(i ? .43 : -.43))
    }
    for (const y of [.24,1.143]) {
      const u = side*.761
      b.rod(point(u,y,.153),point(u,y,.193),.051,brass,8,.042)
      box(u,y,.194,.065,.013,.005,black,-.53)
    }
    box(side*.612,1.306,0,.187,.091,.366,dark)
  }
  box(0,1.336,0,1.141,.088,.343,black)
  for (let k = 0; k < 3; k++) box(.344*(k-1),1.387,0,.311,.059,.257,color)
  const pos = point(0,.012,.739)
  b.disc(pos,.309,.022,steel,20)
  b.disc([pos[0],.026,pos[2]],.243,.015,color,12)
  glow.add(point(0,.714,.298),1.29,paint,ch,.27)
}

// Shallow, concentric insert. Even the centre lens is only 0.04 diameters
// above the printing. The rolling ball no longer appears buried in a dome.
export function insert(b,x,z,r,paint,ch,base = brass) {
  b.disc([x,.006,z],r,.012,base,28)
  b.disc([x,.014,z],r*.887,.008,black,28)
  b.ring([x,.023,z],r*.748,.016,light(paint,ch,1.35),28,undefined,5)
  b.disc([x,.023,z],r*.683,.009,steel,20,r*.623)
  b.disc([x,.032,z],r*.607,.012,light(paint,ch,1.18),16,r*.56)
}

export function bumperTrim(body, cap, p, i, lamp) {
  const {x,z,r,color} = p
  const active = light(color,CORE+i,1.25)
  const ridge = finish(0xffc45f,.56,.43)
  const sections = 12
  for (let j = 0; j < sections; j++) {
    const a = TAU * j / sections
    const pos = (d,h,s=0) => [Math.sin(a+s)*d,h,Math.cos(a+s)*d]
    const at = (d,h) => [x+Math.sin(a)*d,h,z+Math.cos(a)*d]
    body.box(at(r-.23,.394),[.151,.134,.036],dark,[0,a,0])
    body.box(at(r-.201,.389),[.056,.096,.026],light(color,LED + j%8),[0,a,0])
    // Two swept ribs run down the moving skirt to its gold contact ring.
    // Separate short strokes form arrowheads when seen from the ball.
    for (const side of [-1,1]) {
      const y0 = .836, y1 = 1.046
      cap.rod(pos(r-.198,y0),pos(r+.021,y1,side*.112),.032,j%2 ? lamp : ridge,6)
      cap.rod(pos(r+.108,1.123,side*.067),pos(r+.108,1.318,side*.094),.029,ring,6)
    }
    cap.box(pos(r+.11,1.208),[.104,.125,.046],ring,[0,a,0])
    cap.box(pos(r+.137,1.208),[.058,.058,.015],j%3 ? active : ivory,[0,a,Math.PI/4,'YXZ'])
  }
}
