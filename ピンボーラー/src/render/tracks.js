import {Batch, black, brass, dark, finish, light, steel} from './batch.js'
import {RAILS, RETURN_JUMP} from '../sim/rails.js'
import {SIDES} from '../sim/table.js'
import {CHASE, HYPER, LED, LOOP, RUSH} from './signals.js'
import {smooth, TAU} from '../math.js'

function vector(f, x, y, z = 0) {
  return f.center.clone().addScaledVector(f.right, x).addScaledVector(f.up, y)
    .addScaledVector(f.forward, z).toArray()
}

function wires(b, rail, glow, pointsSwitch, far = false) {
  const lift = rail.index === 2
  const points = lift ? rail.frames.slice(0, rail.join + 1) :
    rail.frames.filter(f => f.d <= rail.length - RETURN_JUMP)
  // The two right entries share the track beyond the turnout. The short
  // removable section descends out of the way when the launcher takes over.
  const joint = rail.index === 1 ? rail.frames.length - (RAILS[2].frames.length - RAILS[2].join) : -1
  const change = joint - 36
  const part = i => i >= change && i < joint ? pointsSwitch : b
  const spread = f => lift ? 0 : .72 * smooth(2.6, 0, f.d)
  const segments = far ? 4 : 6
  const ch = lift ? HYPER : LOOP + rail.index
  const coat = finish(rail.color, .47, .68)
  const cuts = joint > 0 ? [0, change, joint, points.length - 1] : [0, points.length - 1]
  for (let i = 0; i < cuts.length - 1; i++) {
    const start = cuts[i], end = cuts[i + 1]
    if (far && start === change) continue
    const section = points.slice(start, end + 1).filter((_, j) => j % (far ? 6 : 3) === 0 || start + j === end)
    const mesh = part(start)
    for (const s of SIDES) {
      const strip = (x, h, r, material, n) => mesh.pipe(
        section.map(f => vector(f, s * (x + spread(f)), h)), r, material, far ? 5 : n)
      mesh.pipe(section.map(f => vector(f, s * .278, -.508 - (lift ? 0 : .087 * smooth(2.95, 1.9, f.d)))), .073, steel, far ? 4 : 7)
      strip(.678, -.115, .088, coat, 8)
      strip(.679, -.037, .041, light(rail.color, ch, 1.13), 6)
      strip(.695, .355, .056, steel, 6)
    }
  }
  for (let i = 0; i + 7 < points.length; i += 11) {
    const f = points[i], end = points[i + 7]
    const n = Math.round(i / 11), channel = CHASE + n % 8
    const w = .71 + spread(f), next = .711 + spread(end)
    const mesh = part(i)
    if (far && mesh !== b) continue
    if (!far || n % 2 === 0) {
      mesh.pipe([vector(f, -w, .35), vector(f, -w, -.29), vector(f, .25 - w, -.587),
        vector(f, w - .25, -.587), vector(f, w, -.29), vector(f, w, .35)], .053, dark, segments)
      mesh.rod(vector(f, -.359, -.556), vector(f, .359, -.556), .043, light(rail.color, channel), segments)
    }
    for (const s of SIDES) {
      mesh.rod(vector(f, s * w, .422), vector(end, s * next, .422), .048,
        light(rail.color, channel, 1.55), segments)
    }
    if (n % 5 === 2 && !lift && mesh === b && !far) {
      for (const s of SIDES) glow.add(vector(f, s * .739, .415), .92, rail.color, channel, .35)
    }
  }
  if (lift) return
  // Tapered caps at the launch lip of the return jump. Stop all lower
  // wires here so that a ball on the deck can pass under the jump safely.
  const lip = points.at(-1)
  for (const s of SIDES) {
    b.rod(vector(lip,s * .683,-.13,-.13),vector(lip,s * .758,.409,.054),.088,brass,10)
    b.rod(vector(lip,s * .706,.378,-.391),vector(lip,s * .78,.444,.226),
      .067,light(rail.color,ch,1.65),9)
    b.rod(vector(lip,s * .278,-.508),vector(lip,s * .317,-.52,.131),.074,steel,9)
  }
  b.rod(vector(lip,-.493,-.585),vector(lip,.493,-.585),.046,light(rail.color,ch,1.32),9)
  // Steel intake and illuminated arrowheads are deliberately open above for
  // visibility from both the table camera and the center of the ball.
  for (const s of SIDES) {
    const path = [vector(points[0], s * 1.43, -.17, -.48), vector(points[8], s * 1.37, -.19),
      vector(points[23], s * .79, -.22)]
    b.pipe(path, .127, brass, 10)
    b.pipe(path.map(p => [p[0], p[1] + .15, p[2]]), .092, light(rail.color, ch, 1.29), 9)
  }
  for (let j = 0; j < 3; j++) {
    const f = points[11 + j * 7]
    b.pipe([vector(f, -.449, -.591), vector(f, 0, -.611, .31), vector(f, .449, -.591)],
      .065, light(rail.color, CHASE + j, 1.6))
  }
  for (const dist of rail.index ? [4.1, 14.9, 26, 31, 41, 46, 55] : [4.1, 12, 21, 26, 31, 41, 46, 51, 62]) {
    const f = points[Math.round(dist / rail.length * rail.count)]
    const arch = []
    const steps = far ? 10 : 16
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI * i / steps
      arch.push(vector(f, 1.04 * Math.cos(a), 1.46 * Math.sin(a)))
    }
    b.pipe(arch, .113, dark, far ? 5 : 8)
    b.pipe(arch.map(p => p.map((x, i) => x - .095 * f.forward.getComponent(i))),
      .046, light(rail.color, LED + Math.floor(dist) % 8, 1.36), segments)
    for (const s of SIDES) {
      b.rod(vector(f, s * 1.047, -.05), vector(f, s * .698, -.14), .094, steel)
      b.rod(vector(f, s * 1.044, .15), vector(f, s * 1.044, -.11), .127, brass)
    }
    if (!far) glow.add(arch[8], 1.19, rail.color, ch, .25)
  }
}

// Supports live outside the playable area. The return wires cross *over*
// the side rails and terminate just uphill of the lower return guides.
function supports(b) {
  const paint = finish(0x334873, .57, .49)
  for (const rail of RAILS.slice(0, 2)) {
    const left = rail.index === 0, s = rail.side
    const center = left ? [-16.86, 7.2, -5] : [15.44, 5.72, -3.42]
    const radius = left ? 5.65 : 4.73
    const rot = left ? [0, Math.PI / 2, 0] : [0, 0, 0]
    b.ring(center, radius, .222, paint, 68, rot, 7)
    b.ring(center, radius + .18, .086, light(rail.color, LOOP + rail.index, 1.2), 68, rot)
    b.ring(center, radius - .23, .052, brass, 68, rot)
    const point = (a, r, off) => [center[0] + (left ? off : Math.cos(a) * r),
      center[1] + Math.sin(a) * r, center[2] + (left ? Math.cos(a) * r : off)]
    for (let i = 0; i < 32; i++) {
      const a = TAU * i / 32
      b.rod(point(a, radius + .19, .06), point(a, radius + .439, .06), .095, steel, 6)
      b.rod(point(a, radius, .218), point(a + .118, radius, .218), .052, light(rail.color, LED + i % 8))
    }
    const offset = s * (left ? 16.86 : 15.44)
    const foot = left ? -5 : -3.42
    b.disc([offset, -.6, foot], 1.27, 1.3, dark, 16, .97)
    b.disc([offset, .36, foot], .78, 1.37, steel, 16, .48)
    b.ring([offset, -.23, foot], 1.135, .12, light(rail.color, RUSH), 18)
    b.rod([offset, .256, foot], [offset, left ? 1.55 : .99, foot], .366, paint)
    for (const sign of SIDES) {
      const mount = [s * 10.51, -1.12, foot + sign * 6.63]
      b.beam([offset, -.83, foot], mount, .86, .84, paint)
      b.rod([offset, -.49, foot], [mount[0], -.741, mount[2]], .127, light(rail.color, LOOP + rail.index))
      b.disc([s * 11.98, -.8, foot + sign * 3.89], .61, .95, dark, 12)
    }
    for (const d of left ? [13.2, 18.3, 56.9] : [17.3, 20.1, 48.3]) {
      const f = rail.frames[Math.round(d / rail.length * rail.count)]
      const [x, y, z] = vector(f, 0, -1.115)
      b.disc([x, (y - 1) / 2, z], .167, y + 1, steel, 8)
      b.rod([x, -.89, z], [s * 10.5, -1.1, z + 1.24], .25, paint)
      b.disc([x, y - .278, z], .337, .56, black, 12, .426)
      b.rod([x, y - .09, z], vector(f, 0, -.598), .221, steel, 12, .268)
      b.ring([x, y - .321, z], .426, .062, light(rail.color, LOOP + rail.index), 12)
    }
  }
}

export class Tracks {
  constructor({scene, materials, glow}) {
    const b = new Batch(), switchRail = new Batch()
    supports(b)
    this.body = b.build(materials, scene)
    this.rails = RAILS.slice(0, 2).map(rail => {
      const near = new Batch(), far = new Batch()
      wires(near, rail, glow, switchRail)
      wires(far, rail, glow, switchRail, true)
      return {near: near.build(materials, scene), far: far.build(materials, scene), side: rail.side}
    })
    this.switchRail = switchRail.build(materials, scene)
    const lift = new Batch()
    wires(lift, RAILS[2], glow)
    this.lift = lift.build(materials, scene)
  }

  update(m, table = false, detail = 1) {
    this.lift.visible = m.power === 1 || m.balls.some(b => b.hyper || b.ride?.index === 2)
    this.switchRail.position.y = this.lift.visible ? -2.05 : 0
    for (const {near, far, side} of this.rails) {
      // The off-side wires project to only a few pixels. Keep round tubes
      // and every attachment when riding, entering or crossing under them.
      near.visible = detail >= 2 || (!table && m.ball.x * side > 1.6)
      far.visible = !near.visible
    }
  }
}
