import assert from 'node:assert/strict'
import {Box3, Scene, Matrix4, Vector3} from '../../src/three.js'
import {dragonForm, LINKS, SPINE} from '../../src/render/dragon-form.js'
import {Flight, PERIOD} from '../../src/render/dragon.js'
import {Director} from '../../src/render/director.js'
import {Match} from '../../src/sim/match.js'
import {RAILS} from '../../src/sim/rails.js'

// CPU counterpart of the vertex shader. Check the actual claws, whiskers and
// horns at both extremes of the jaw animation, not just the path of the neck.
const flight = new Flight()
const scene = new Scene()
const form = dragonForm(null,scene).geometry
const {position,link} = form.attributes
const p = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3()
const dir = new Director()
dir.update(new Match(),true,0,16/9)
const clip = new Matrix4().multiplyMatrices(dir.camera.projectionMatrix,dir.camera.matrixWorldInverse)
const rate = Number(process.argv[2] || 30)
assert.ok(Number.isFinite(rate) && rate >= 1 && rate <= 240)

let railMin = Infinity, tableMin = Infinity, rayMin = Infinity
let minWidth = Infinity, maxWidth = -Infinity, worst, poses = 0, count = 0
const rails = []
for (const rail of RAILS) {
  for (let i = 0; i < rail.frames.length; i += 74) {
    const centers = rail.frames.slice(i,i + 74).map(f => f.center)
    const box = new Box3().setFromPoints(centers)
    rails.push({box,centers})
  }
}
for (let k = 0; k < Math.ceil(PERIOD * rate); k++) {
  const t = k / rate
  for (const roar of [0,1]) {
    const bones = flight.update(t, roar)
    poses++
    for (let i = 0; i < link.count; i++) {
      const id = link.getX(i), j = Math.floor(id)
      p.fromBufferAttribute(position,i)
      b.copy(p).applyMatrix4(bones[j + 1])
      a.copy(p).applyMatrix4(bones[j]).lerp(b,id - j)
      const {x,y,z} = a
      const dx = Math.max(0,-10.5-x,x-12.5)
      const dy = Math.max(0,-2.43-y,y-3.15)
      const dz = Math.max(0,-19.3-z,z-18.01)
      const d2 = dx*dx + dy*dy + dz*dz
      if (d2 < tableMin) {
        tableMin = d2
        worst = {x,y,z,t,j}
      }
      if (x > -22 && x < 25 && y >= -7 && z >= -19 && z < 18) {
        for (const {box,centers} of rails) {
          box.clampPoint(a,c)
          if (a.distanceToSquared(c) >= railMin) continue
          for (const v of centers) railMin = Math.min(railMin,a.distanceToSquared(v))
        }
      }
      if (id < 2) {
        c.copy(a).applyMatrix4(clip)
        maxWidth = Math.max(maxWidth,c.x*.5+.5)
        minWidth = Math.min(minWidth,c.x*.5+.5)
      }
      // Does a line of sight from the table camera hit the dragon before
      // it reaches the playfield plane? Use a margin for the outside walls.
      if (y > 0 && y < 30) {
        const alpha = 30.75/(30.75-y)
        const px = .84+(x-.84)*alpha, pz = 24.15+(z-24.15)*alpha
        const gap = Math.max(-9.65-px,px-11.82,-18.3-pz,pz-17.3)
        if (gap < rayMin) rayMin = gap
      }
      count++
    }
  }
}
const tidy = n => +n.toFixed(3)
console.log({poses,vertices:count,table:tidy(Math.sqrt(tableMin)),rail:tidy(Math.sqrt(railMin)),
  sightGap:tidy(rayMin),leftmost:tidy(minWidth),rightmost:tidy(maxWidth)})
if (tableMin < 1) console.log(worst)
assert.ok(tableMin > 1, 'Dragon reaches cabinet')
assert.ok(railMin > 2.25, 'Dragon reaches wireforms')
assert.ok(rayMin > 2, 'Dragon occludes table')
assert.ok(minWidth >= 0 && maxWidth <= 1, 'Dragon head cropped at sides in widescreen')
assert.equal(flight.bones.length,SPINE+LINKS+1)
