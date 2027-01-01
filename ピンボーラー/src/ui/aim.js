import {FROST, PEACH, GOLD, WHITE, INK, disk, poly} from './draw.js'

// Use the same forecast in the map and on the projected playfield. Stop at
// the first obstacle. A small open sight marks a clear line into a ramp.
export function aimLine(c,aim,project,t) {
  if (!aim || aim.count < 3) return
  const table = !!project
  const color = aim.side < 0 ? FROST : PEACH
  const scale = table ? 1 : .122
  let x, y
  c.save()
  c.beginPath()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (let i = 0; i < aim.count; i++) {
    const p = aim.path[i]
    const v = table ? project(p.x,p.y,p.z) : p
    x = v.x
    y = table ? v.y : v.z
    if (!i) c.moveTo(x,y)
    else c.lineTo(x,y)
  }
  c.strokeStyle = INK
  c.globalAlpha = .68
  c.lineWidth = 6.12*scale
  c.stroke()
  c.globalAlpha = .95
  c.strokeStyle = color
  c.setLineDash([8.2*scale,7.4*scale])
  c.lineDashOffset = -t*49*scale
  c.lineWidth = 3.1*scale
  c.stroke()
  c.setLineDash([])
  c.translate(x,y)
  c.scale(scale,scale)
  if (aim.rail >= 0) {
    disk(c,0,0,11,INK,5.1)
    disk(c,0,0,11,color,2.8)
    poly(c,[-5.5,2,0,-4,5.5,2],GOLD,3.4)
  } else {
    disk(c,0,0,5.2,INK)
    disk(c,0,0,3.2,WHITE)
  }
  c.restore()
}
