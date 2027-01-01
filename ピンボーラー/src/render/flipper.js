import {RAD, TAU} from '../math.js'
import {BAT, SIDES} from '../sim/table.js'
import {FLIP} from './signals.js'
import {Batch, black, brass, dark, finish, light, steel} from './batch.js'

const ceramic = finish(0xe2f1fa,.088,.54)
const ink = finish(0x0b1a36,.26,.34)
const gold = finish(0xffbe41,.61,.66)
const pivot = finish(0x29334f,.62,.54)

// Two round ends with the same common tangent as the collision shape.
// Each bevel shares normals between the straight sides and curved nose.
const outline = []
const taper = Math.asin((BAT.base-BAT.tip)/BAT.length)
for (const [x,r,start,end,count] of [
  [0,BAT.base,Math.PI/2-taper,Math.PI*1.5+taper,22],
  [BAT.length,BAT.tip,-Math.PI/2+taper,Math.PI/2-taper,17]
]) {
  for (let i=0;i<=count;i++) {
    const a = start + (end-start)*i/count
    outline.push([x,r,Math.cos(a),Math.sin(a)])
  }
}

function cap(b,y,inset,coat,upper) {
  const start = b.pos.length/3
  const n = {x:0,y:upper ? 1 : -1,z:0}
  for (const [x,r,nx,nz] of outline) b.vertex({x:x+(r-inset)*nx,y,z:(r-inset)*nz},n,coat)
  for (let i=2;i<outline.length;i++) {
    if (upper) b.index.push(start,start+i,start+i-1)
    else b.index.push(start,start+i-1,start+i)
  }
}

function mould(b,wall,trim,lamp) {
  // Height, inset, angle of the surface normal and material above this
  // section. The rubber contacts a ball precisely at the nominal radius.
  const rows = [
    [.105,.13,-63,steel], [.131,.076,-29,steel], [.174,.058,0,steel],
    [.219,.058,0,black], [.24,.059,-59,wall], [.256,.024,-36,wall],
    [.296,.002,-8,wall], [.359,0,0,wall], [.384,.012,0,trim],
    [.404,.007,-13,trim], [.419,0,0,lamp], [.483,0,0,trim],
    [.499,.008,0,trim], [.513,.01,0,wall], [.53,0,0,wall],
    [.638,0,0,wall], [.679,.012,36,wall], [.706,.049,66,dark],
    [.739,.073,0,gold], [.766,.073,0,ceramic], [.858,.073,0,ceramic],
    [.911,.086,29,ceramic], [.949,.119,61,ceramic], [.972,.164,86,ink],
    [.975,.193,89,gold], [.976,.207,90,ceramic]
  ]
  cap(b,.105,.13,black,false)
  for (let i=1;i<rows.length;i++) {
    const first = b.pos.length/3
    const coat = rows[i-1][3]
    for (const [y,inset,angle] of [rows[i-1],rows[i]]) {
      const vy = Math.sin(angle*RAD), vh = Math.cos(angle*RAD)
      for (const [x,r,nx,nz] of outline) {
        const v = r-inset
        b.vertex({x:x+v*nx,y,z:v*nz},{x:vh*nx,y:vy,z:vh*nz},coat)
      }
    }
    const n = outline.length
    for (let j=0;j<n;j++) {
      const a = first+j, d = first+(j+1)%n
      b.index.push(a,a+n,d,d,a+n,d+n)
    }
  }
  cap(b,.976,.207,ceramic,true)
}

function bearing(b,lamp) {
  b.disc([0,.988,0],.36,.045,ink,32,.341)
  b.disc([0,1.015,0],.327,.034,steel,32,.305)
  b.disc([0,1.037,0],.299,.027,black,32)
  b.ring([0,1.054,0],.277,.018,lamp,32,undefined,5)
  for (let k=0;k<12;k++) {
    const a = TAU*k/12
    b.box([Math.sin(a)*.231,1.058,Math.cos(a)*.231],[.036,.014,.042],k%3 ? steel : gold,[0,a,0])
  }
  b.disc([0,1.062,0],.204,.037,pivot,24,.187)
  b.disc([0,1.094,0],.166,.062,brass,6,.146)
  b.disc([0,1.117,0],.117,.021,steel,12,.097)
  b.disc([0,1.129,0],.069,.013,black,6)
}

function inlay(b,wall,lamp) {
  // A lacquered arrow with a pair of fine gold lines on the porcelain.
  for (const s of SIDES) {
    const mirror = pts => pts.map(([x,z])=>[x,s*z])
    b.slab(mirror([[.389,.254],[.728,.191],[1.373,.187],[1.126,.224],[.76,.22]]),.975, .991,gold)
    b.slab(mirror([[.413,.275],[.802,.246],[.597,.298]]),.977,.986,wall)
    b.slab(mirror([[2.42,.143],[2.81,.091],[3.382,.114],[2.819,.13]]),.975,.99,wall)
    for (let k=0;k<3;k++) {
      const x = .534 + k*.082
      b.slab(mirror([[x,.081],[x+.056,.128],[x+.091,.128],[x+.037,.081]]),.976,.986,ink)
    }
  }
  b.slab([[.345,0],[1.126,-.091],[1.266,0],[1.126,.091]],.975,1,wall,.006)
  for (let i=0;i<3;i++) {
    const x = 1.061+i*.432
    b.slab([[x,-.191],[x+.395,0],[x,.191],[x+.148,0]],.977,1.007,ink)
    b.slab([[x+.052,-.149],[x+.34,0],[x+.052,.149],[x+.178,0]],1.005,1.031,lamp)
  }
  b.slab([[2.339,-.147],[3.376,0],[2.339,.147],[2.528,0]],.977,1.004,wall,.005)
  b.slab([[2.515,-.057],[3.089,0],[2.515,.057],[2.642,0]],1.002,1.014,lamp)
  const x = BAT.length-.008
  b.disc([x,.985,0],.183,.026,ink,24)
  b.disc([x,1.006,0],.161,.027,gold,24,.146)
  b.disc([x,1.02,0],.128,.016,black,24)
  const star = []
  for (let i=0;i<10;i++) {
    const a = i*TAU/10, r = i%2 ? .055 : .12
    star.push([x+Math.cos(a)*r, Math.sin(a)*r])
  }
  b.slab(star,1.026,1.041,lamp)
}

export function flipper(side, mat, root) {
  const b = new Batch()
  const signal = FLIP + Number(side>0)
  const wall = finish(side<0 ? 0x135bc3 : 0xf23b20,.054,.33)
  const trim = finish(side<0 ? 0x0f356d : 0x74130f,.065,.39)
  const lamp = light(side<0 ? 0x29dbff : 0xff6823,signal,1.46)
  mould(b,wall,trim,lamp)
  bearing(b,lamp)
  inlay(b,wall,lamp)
  const mesh = b.build(mat,root)
  mesh.position.set(side*BAT.x,0,BAT.z)
  return mesh
}
