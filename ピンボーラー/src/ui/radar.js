import {BAT, BUMPERS, RAMPS, WALLS, SHOOTER, LANES} from '../sim/table.js'
import {RAILS} from '../sim/rails.js'
import {CORES, FROST, GOLD, PEACH, WHITE, disk, pip, poly} from './draw.js'
import {TAU} from '../math.js'
import {aimLine} from './aim.js'

export const MAP_SCALE = 5.26
const S = MAP_SCALE
const path = (c, xy, color, width) => {
  c.beginPath()
  for (const [x, z] of xy) c.lineTo(x, z)
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

function print() {
  const target = document.createElement('canvas')
  target.width = 472
  target.height = 448
  const c = target.getContext('2d')
  c.translate(target.width / 2, target.height / 2)
  c.scale(2 * S, 2 * S)
  c.lineCap = c.lineJoin = 'round'
  c.fillStyle = 'rgba(1,8,31,.83)'
  c.beginPath()
  c.roundRect(-10.1, -18.7, 22.45, 36.82, [7, 7, 1.48, 1.48])
  c.fill()
  for (const wall of WALLS) {
    const light = wall.side < 0 ? FROST : PEACH
    if (['plunger', 'flap', 'ramp'].includes(wall.kind)) continue
    if (wall.kind === 'sling') {
      const pts = wall.pts
      const [x, z] = pts[0], [a, d] = pts[1]
      poly(c, [x, z, a, d, a, z], wall.side < 0 ? '#2865bf' : '#ac441a')
    }
    const main = ['rim', 'divide', 'sling'].includes(wall.kind)
    path(c, wall.pts, main ? '#acdfff' : wall.kind === 'target' ? light : '#5981b0', main ? .35 : .22)
  }
  path(c, [[SHOOTER, -9], [SHOOTER, 14.72]], '#275597', .215)
  for (const rail of RAILS.slice(0, 2)) {
    const pts = rail.frames.filter((_, i) => i % 10 === 0).map(({center}) => [center.x, center.z - center.y * .48])
    path(c, pts, '#030c20', .818)
    path(c, pts, rail.index ? '#f38343' : '#35dbff', .197)
  }
  for (const gate of RAMPS) {
    const {x, z} = gate
    const color = x > 0 ? PEACH : FROST
    poly(c, [x - .97, z + 1.6, x, z + .32, x + .97, z + 1.6], color, .39)
  }
  return target
}

export class Radar {
  constructor() {
    this.print = print()
  }

  paint(c, x, y, scale, m, director, t, aim = null, guide = null) {
    c.save()
    c.translate(x, y)
    c.scale(scale, scale)
    c.drawImage(this.print, -118, -112, 236, 224)
    c.scale(S, S)
    c.lineCap = 'round'
    for (let i = 0; i < 3; i++) {
      const p = BUMPERS[i]
      pip(c, p.x, p.z, p.r, CORES[i], !!(m.lamps & (1 << i)), .248)
      const lane = LANES[i]
      if (m.lanes & (1 << i)) disk(c, lane.x, lane.z, .48, CORES[i])
      if (m.skill === i && (m.phase === 'ready' || m.skillArmed)) {
        disk(c, lane.x, lane.z, .49 + Math.sin(t * 9) * .135, GOLD, .23)
      }
    }
    aimLine(c,aim,null,t)
    // The ball carrying the camera can still be on a loop when a second
    // one needs saving. Mark that ball and the bat to use on the same map.
    const cues = m.balls.length>1 && guide?.sides
    for (const f of m.bats) {
      const tip = [f.x + f.dx * BAT.length, f.z + f.dz * BAT.length]
      const cue = cues?.[Number(f.side>0)]
      if (cue?.now && cue.target!==m.focus) path(c,[[f.x,f.z],tip],GOLD,1.92)
      path(c, [[f.x, f.z], tip], f.side < 0 ? '#30bfff' : '#ff6537', 1.07)
      path(c, [[f.x, f.z], tip], WHITE, f.held ? .812 : .34)
    }
    for (const b of m.balls) {
      const isMain = b.id === m.focus, z = b.z - (b.y - .5) * .48
      if (isMain) {
        c.save()
        c.translate(b.x, z)
        c.rotate(director.yaw)
        c.fillStyle = '#c7fcff58'
        c.beginPath()
        c.moveTo(0, 0)
        c.arc(0, 0, 3.46, -TAU * .362, -TAU * .138)
        c.closePath()
        c.fill()
        poly(c, [-.587, -1.33, 0, -2.64, .587, -1.33], WHITE)
        c.restore()
      } else if (cues) {
        let pull = 0, now = false
        for (const mark of cues) {
          if (mark.target === b.id) {
            pull = Math.max(pull,mark.urgency)
            now ||= mark.now
          }
        }
        if (pull>.19) {
          c.save()
          c.globalAlpha = pull
          disk(c,b.x,z,2.94-.93*pull,now ? WHITE : GOLD,.28)
          if (now) poly(c,[b.x-1.45,z-3.77,b.x,z-2.54,b.x+1.45,z-3.77],GOLD,.56)
          c.restore()
        }
      }
      disk(c, b.x, z, isMain ? 1.04 : .87, '#020614')
      disk(c, b.x, z, isMain ? .825 : .646, isMain ? WHITE : GOLD)
      disk(c, b.x, z, 1.15 + .26 * Math.sin(t * 7.2), isMain ? FROST : GOLD, .174)
    }
    c.restore()
  }
}
