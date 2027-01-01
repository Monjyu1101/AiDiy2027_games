import {Vector3} from '../../src/three.js'
import {geometry} from './surfaces.mjs'
import {RAILS} from '../../src/sim/rails.js'
import {SHOOTER, START, R} from '../../src/sim/table.js'
import {smooth} from '../../src/math.js'

const {fixed: {nearest}} = geometry()
let failed = 0
const fmt = v => +v.toFixed(3)
function inspect(name, list, lift) {
  let last = null
  const errors = []
  let min = 100
  for (const {center, up, d} of list) {
    const p = center.clone().addScaledVector(up,.232)
    const ball = nearest(center, lift), eye = nearest(p, lift)
    min = Math.min(min, ball.d)
    // Allow two hundredths of a diameter for the contact patch at the seams.
    const which = eye.d < .22 ? eye : ball.d < R - .02 ? ball : null
    if (!which) {last = null;continue}
    if (!last || last.mesh !== which.item.name) {
      last = {mesh: which.item.name, from: fmt(d), min: 10}
      errors.push(last)
    }
    last.to = fmt(d)
    if (which.d < last.min) Object.assign(last, {min: fmt(which.d), at: center.toArray().map(fmt),
      face: which.item.index, camera: fmt(eye.d)})
  }
  console.log(name, list.length, 'samples, clearance', fmt(min), JSON.stringify(errors))
  failed += errors.length
}

for (const rail of RAILS) {
  inspect('rail ' + rail.index, rail.frames, rail.index === 2)
  if (rail.index === 2) continue
  for (const offset of [-.69, -.48, -.21, .23, .38, .64, .785].map(x => x * rail.side)) {
    const entry = rail.frames.slice(0, 30).map(f => {
      const center = f.center.clone()
      center.x += offset * smooth(2.6, 0, f.d)
      return {...f, center}
    })
    inspect('entry ' + rail.index + '/' + offset, entry, false)
  }
}
const up = new Vector3(0,1,0)
inspect('launch', Array.from({length: 251}, (_, i) => ({
  center: new Vector3(SHOOTER, R, START - i * .1), up, d: i * .1
})), false)
// Seed 19 with nudges: a ball can bank off the outlane under a raised
// flipper. Both the camera and the ball must clear the apron here.
for (const side of [-1,1]) {
  const positions = [[2.67,15.05],[5.75,16.35],[5.87,16.37],[6.47,14.55],[6.88,13.36]]
  const samples = []
  for (let i=1;i<positions.length;i++) {
    const [x,z] = positions[i-1], [u,v] = positions[i]
    for (let j=0;j<60;j++) {
      const f=j/60
      samples.push({center:new Vector3(side*(x+(u-x)*f),R,z+(v-z)*f),up,d:i-1+f})
    }
  }
  inspect('apron '+side,samples,false)
}
if (failed) process.exitCode = 1
