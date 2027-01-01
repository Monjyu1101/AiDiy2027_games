import {digits, smooth} from '../math.js'
import {CORES, FROST, INK, NUM, PEACH, WHITE, outlined, pip, poly} from './draw.js'

// In multiball two hits on a single bumper can be just milliseconds apart.
// Total them only in the overhead view. The ball camera remembers the real
// contact direction and the score of each separate impact.
export function addImpact(list,e,side) {
  const item = {age:0,e,side,total:e.points}
  if (e.type === 'bumper' || e.type === 'target' || e.type === 'lane') {
    for (let i = list.length-1; i >= 0; i--) {
      const prior = list[i]
      if (prior.age > .36) break
      if (prior.e.type === e.type && prior.e.id === e.id && prior.total) {
        item.total += prior.total
        prior.total = 0
        break
      }
    }
  }
  list.push(item)
  if (list.length > 9) list.shift()
}

// Give the most recent contact its original location and stack older
// numbers above it, leaving room for the score banner and tracked balls.
export function tableScores(points, project, markers, ceiling) {
  const placed = []
  for (let i = points.length-1; i >= 0; i--) {
    const {e, total, age} = points[i]
    if (!total || age >= .82) continue
    const {x,y,z} = project(e.x,e.y+.41,e.z)
    if (z > 1 || z < -1) continue
    const text = '+' + digits(total)
    const half = Math.min(56,6 + text.length*5.31)
    let top = y - 17 - age*47
    // A label may have to move beyond multiple neighbours in a tight bank.
    for (;;) {
      const other = placed.find(p => Math.abs(x-p.x) < half+p.half && Math.abs(top-p.y) < 22)
      if (!other) break
      top = other.y - 23
    }
    if (top < ceiling) continue
    let visibility = 1
    for (const b of markers) {
      const dx = Math.max(0,Math.abs(b.x-x)-half), dy = Math.max(0,Math.abs(b.y-top)-10)
      visibility = Math.min(visibility,.17 + .83*smooth(0,b.r+3,Math.hypot(dx,dy)))
    }
    placed.push({x,y:top,half,text,age,e,visibility})
  }
  return placed
}

// At a rebound the contact point is about to disappear behind the camera.
// Remember its side in the *incoming* view before the director turns around.
export function impactSide(e, director) {
  if (e.type !== 'bumper' && e.type !== 'sling' && e.type !== 'target') return 0
  const {yaw} = director
  const right = -e.nx * Math.cos(yaw) - e.nz * Math.sin(yaw)
  if (Math.abs(right) >= .052) return Math.sign(right)
  // A dead-on strike has no preferred direction. Use the contact's side
  // of the playfield in this view to keep the same bumper on the same edge.
  return Math.sign(e.x * Math.cos(yaw)) || 1
}

function slash(c, side, w, y, col, power) {
  c.save()
  c.globalAlpha = power
  c.translate(side > 0 ? w : 0,y)
  if (side > 0) c.scale(-1,1)
  poly(c, [0,-145, 15,-40, 11,-22, 37,0, 12,23, 8,70, 0,103], col)
  poly(c, [0,-56, 6,-9, 19,1, 6,14, 0,75], WHITE)
  poly(c, [20,-57, 23,-34, 58,-5, 27,-21], col)
  poly(c, [26,44, 37,20, 65,3, 31,36], col)
  c.restore()
}

function flash(c, item, w, h, softer, lift) {
  const {age, side, e} = item
  const col = e.type === 'bumper' ? CORES[e.id] : e.x < 0 ? FROST : PEACH
  const edge = side < 0 ? 0 : w
  const start = smooth(0,.079,age), fade = smooth(.676,.379,age)
  const x = edge - side * (126 - (softer ? 0 : 38 * (1-start)))
  const y = h * .504 - age * 38 - lift * 41
  if (!softer && age < .193 && !lift) {
    slash(c,side,w,y,col,.82 * smooth(.193,0,age))
  }
  c.save()
  c.globalAlpha = fade * (softer ? .91 : .44 + .56 * start) * (1 - lift * .41)
  c.translate(x,y)
  if (!softer) {
    const k = .894 + .106 * start + .13 * smooth(0,.053,age) * smooth(.177,.055,age)
    c.scale(k,k)
  }
  const r = 63
  c.globalAlpha *= .84
  poly(c, [-r-3,16, -r+7,-17, r+9,-17, r-2,16], INK)
  c.globalAlpha /= .84
  poly(c, [-r-6,18, -r-5,13, r+4,13, r,15], col)
  poly(c, [-r-9,12, -r,-17, -r+4,-17, -r-5,12], col)
  pip(c,-42,-1,8.3,col,true,1.82)
  outlined(c,'+' + digits(e.points),12,-1,26,col,85,NUM)
  c.restore()
}

// Limit the display to the last two contacts per side of the followed ball.
// A new hit smoothly moves the older label out of its way.
export function impacts(c, points, m, w, h, softer) {
  if (!m.balls.length) return
  let left = null, right = null, l = 0, r = 0
  for (let i = points.length-1; i >= 0; i--) {
    const item = points[i], {e, side, age} = item
    if (!side || age >= .676 || e.ball !== m.focus) continue
    if (side < 0) {
      if (l++ === 0) left = item
      else if (l === 2) flash(c,item,w,h,softer,smooth(0,.066,left.age))
    } else {
      if (r++ === 0) right = item
      else if (r === 2) flash(c,item,w,h,softer,smooth(0,.066,right.age))
    }
  }
  if (left) flash(c,left,w,h,softer,0)
  if (right) flash(c,right,w,h,softer,0)
}
