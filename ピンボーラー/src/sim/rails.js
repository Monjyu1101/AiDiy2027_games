import {CatmullRomCurve3, Vector3} from '../three.js'
import {clamp, mix, smooth, TAU} from '../math.js'
import {R, RAMPS, SHOOTER} from './table.js'

export const SKY_START = 4.5
// The final span is a jump from the open wire end to the inlane.
export const RETURN_JUMP = 3.84

// Each wire form is a real 3D path. Distances are tabulated once so the
// simulation can advance in world units, independent of curve parameter.
function path(index) {
  const {x, z, side} = RAMPS[index]
  const line = [[x, R, z], [x, R + .11, -4.1], [side * 5.71, 1.48, -6.85],
    [side * 6.48, 2.85, -9.33]]
  if (index === 0) {
    line.push([-8.65, 4.1, -11.52], [-11.9, 4.35, -12.03], [-14.65, 3.61, -10.32],
      [-15.8, 2.92, -7.4])
    // A climbing vertical loop. The exit is one track-width inside the entry.
    for (let i = 0; i <= 24; i++) {
      const a = TAU * i / 24
      line.push([-15.68 + 3.1 * i / 24, 2.7 + 4.5 * (1 - Math.cos(a)), -5 + 4.5 * Math.sin(a)])
    }
    line.push([-12.21, 2.67, -1.95], [-11.12, 2.93, .55], [-9.19, 2.76, 3.62])
  } else {
    // A rolling helix with the same return speed but a different sight line.
    line.push([8.81, 4.11, -11.76], [12.3, 4.46, -13.17], [15.84, 3.86, -12.71],
      [17.32, 2.96, -10.66])
    for (let i = 0; i <= 24; i++) {
      const a = TAU * i / 24
      line.push([15.44 - 3.2 * Math.sin(a), 2.52 + 3.2 * (1 - Math.cos(a)), -8.8 + 10.8 * i / 24])
    }
    line.push([12.72, 2.74, 3.08], [9.65, 2.64, 4.02])
  }
  line.push([side * 7.81, 1.89, 5.42], [side * 7.15, .81, 7.26], [side * 7.13, R, 8.7])
  return new CatmullRomCurve3(line.map(p => new Vector3(...p)))
}

function bake(index) {
  const curve = path(index)
  curve.arcLengthDivisions = 1536
  const length = curve.getLength()
  const count = Math.ceil(length * 10)
  const points = curve.getSpacedPoints(count)
  const worldUp = new Vector3(0, 1, 0)
  const up = worldUp.clone()
  const frames = points.map((center, i) => {
    const forward = points[Math.min(count, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize()
    // Parallel transport keeps the frame continuous at vertical tangents.
    up.addScaledVector(forward, -up.dot(forward)).normalize()
    return {center, forward, up: up.clone(), right: new Vector3(), d: i * length / count}
  })
  const end = frames[count]
  const correction = Math.atan2(end.forward.dot(up.clone().cross(worldUp)), up.dot(worldUp))
  for (const {center, up, right, forward, d} of frames) {
    // Bank into the first turn and close the small twist left at the exit.
    const bank = RAMPS[index].side * .46 * smooth(3, 10, d) * smooth(24, 15, d)
    up.applyAxisAngle(forward, bank + correction * smooth(length - 15, length - 2, d))
    if (index === 1 && d > 21 && d < 47) {
      // Tilt the wire bed toward the axis of the corkscrew.
      const inward = new Vector3(15.44 - center.x, 5.72 - center.y, 0)
      inward.addScaledVector(forward, -inward.dot(forward)).normalize()
      const weight = smooth(21, 24, d)
      up.lerp(inward, weight).normalize()
    }
    if (index === 1 && d > 45.14) {
      // Once the full turn is complete, bank just into the return bend.
      // Blending back to the parallel-transport normal at this point would
      // roll a further quarter turn sideways and immediately unwind it.
      const level = worldUp.clone().addScaledVector(forward,-forward.y).normalize()
      const tilt = .308 * smooth(45.1,49.55,d) * smooth(54.1,49.85,d)
      level.applyAxisAngle(forward,tilt)
      up.lerp(level,smooth(45.14,46.92,d)).normalize()
    }
    right.crossVectors(forward, up).normalize()
  }
  return {index, frames, length, count, ...RAMPS[index]}
}

export const RAILS = RAMPS.map((_, i) => bake(i))

// A fully drawn plunger powers a temporary magnetic lift. The lift has its
// own approach, then uses the *same* helix as the shot through the right gate.
function launchRail() {
  const target = RAILS[1], p = new Vector3(12.3, 4.46, -13.17)
  const joint = target.frames.reduce((nearest, f) =>
    p.distanceToSquared(f.center) < p.distanceToSquared(nearest.center) ? f : nearest)
  const join = target.frames.indexOf(joint)
  const curve = new CatmullRomCurve3([
    new Vector3(SHOOTER, R, SKY_START), new Vector3(SHOOTER, R + .06, 2.5),
    new Vector3(SHOOTER, 1.54, -2), new Vector3(SHOOTER, 3.1, -7.66),
    new Vector3(10.62, 4.14, -11.79), joint.center, target.frames[join + 22].center
  ])
  curve.arcLengthDivisions = 600
  const dist = curve.getLengths()[500], count = Math.round(dist * target.count / target.length)
  const frames = []
  for (let i = 0; i < count; i++) {
    const u = i * dist / (count * curve.getLength())
    const forward = curve.getTangentAt(u)
    const up = new Vector3(0, 1, 0).lerp(joint.up, smooth(.55, 1, i / count))
    const right = new Vector3().crossVectors(forward, up).normalize()
    up.crossVectors(right, forward)
    frames.push({center: curve.getPointAt(u), forward, up, right, d: dist * i / count})
  }
  for (const f of target.frames.slice(join)) frames.push({...f, d: dist + f.d - joint.d})
  return {
    frames, length: frames.at(-1).d, count: frames.length - 1, join: count,
    side: 1, x: SHOOTER, z: SKY_START, index: 2, color: 0xffce4a
  }
}
RAILS.push(launchRail())

// Keep the drive curve (and hence shot timing and saved input playback)
// independent of changes to the height of a bridge. The entry boosts the
// ball over the cross lane. The high return clears incoming traffic below
// the launch lip and drops into the wire-free section of the inlane.
function liftBridges(rail) {
  const {frames, count, length} = rail
  const heights = new Float64Array(frames.length)
  const raised = new Float64Array(frames.length)
  for (let i = 0; i <= count; i++) {
    const {center,d} = frames[i], left = length - d
    heights[i] = center.y
    const climb = rail.index === 2 ? 0 : 1.15 * smooth(.12, 3.03, d) * smooth(8.42, 2.41, d)
    raised[i] = climb + .764 * smooth(7.53, 3.36, left) * smooth(.458, 3.25, left)
  }
  for (let i = 0; i <= count; i++) {
    if (!raised[i]) continue
    const f = frames[i]
    // The two right entrances used to share the last frames by reference.
    // Allocate only the changed portion of each path.
    const center = f.center.clone()
    center.y += raised[i]
    const forward = f.forward.clone()
    forward.y += (raised[i+1] - raised[i-1]) * .5 * count / length
    forward.normalize()
    const right = new Vector3().crossVectors(forward, f.up).normalize()
    const up = new Vector3().crossVectors(right, forward).normalize()
    frames[i] = {center, forward, right, up, d:f.d}
  }
  rail.heights = heights
}
RAILS.forEach(liftBridges)

// Ease the lift turnout and first hairpin with cubic spans whose tangents
// match both neighbouring curves. Preserve drive distance and brake timing.
function easeSpan({frames},from,to) {
  const a = frames[from], b = frames[to]
  const length = b.d-a.d
  const p = a.center, q = b.center
  const u = p.clone().addScaledVector(a.forward,length/3)
  const v = q.clone().addScaledVector(b.forward,-length/3)
  for (let i = from+1; i<to; i++) {
    const d = frames[i].d, t = (d-a.d)/length, s = 1-t
    const center = p.clone().multiplyScalar(s*s*s).addScaledVector(u,3*s*s*t)
      .addScaledVector(v,3*s*t*t).addScaledVector(q,t*t*t)
    const forward = p.clone().multiplyScalar(-s*s).addScaledVector(u,s*s-2*s*t)
      .addScaledVector(v,2*s*t-t*t).addScaledVector(q,t*t).normalize()
    const up = a.up.clone().lerp(b.up,smooth(0,1,t))
    const right = new Vector3().crossVectors(forward,up).normalize()
    up.crossVectors(right,forward)
    frames[i] = {center,forward,right,up,d}
  }
}
const lift = RAILS[2], spiral = RAILS[1]
easeSpan(lift,lift.join-32,lift.join)
const turnStart = Math.round(18.6*spiral.count/spiral.length)
const turnEnd = Math.round(23.4*spiral.count/spiral.length)
const extra = lift.frames.length-spiral.frames.length
easeSpan(spiral,turnStart,turnEnd)
easeSpan(lift,turnStart+extra,turnEnd+extra)

export function driveHeight(rail, d) {
  const u = clamp(d * rail.count / rail.length, 0, rail.count)
  const i = Math.min(rail.count - 1, Math.floor(u)), h = rail.heights
  return h[i] + (h[i+1] - h[i]) * (u-i)
}

export function makeFrame() {
  return {center: new Vector3(), forward: new Vector3(), up: new Vector3(), right: new Vector3()}
}

export function sampleRail(rail, d, out) {
  const u = clamp(d * rail.count / rail.length, 0, rail.count)
  const i = Math.min(rail.count - 1, Math.floor(u)), t = u - i
  const a = rail.frames[i], b = rail.frames[i + 1]
  out.center.lerpVectors(a.center, b.center, t)
  out.forward.lerpVectors(a.forward, b.forward, t).normalize()
  out.up.lerpVectors(a.up, b.up, t).normalize()
  out.right.crossVectors(out.forward, out.up).normalize()
  out.up.crossVectors(out.right, out.forward)
  return out
}

export function boardRail(ball, index) {
  const rail = RAILS[index]
  ball.inLane = false
  ball.hyper = false
  const speed = clamp(Math.hypot(ball.vx, ball.vz) * .52 + 17, 29, 38)
  ball.ride = {
    index, speed, d: 0, offset: ball.x - rail.x, frame: makeFrame(),
    chime:false, prize:0, prizeAt:-1, bonus:0
  }
  advanceRail(ball, 0)
}

export function advanceRail(ball, dt) {
  const ride = ball.ride
  const rail = RAILS[ride.index]
  const {center, forward} = sampleRail(rail, ride.d, ride.frame)
  // The accelerator at the entrance supplies enough energy for a full loop.
  // Gravity trades speed for height. Exit brakes send the ball into the return.
  const v = Math.sqrt(Math.max(11 * 11, ride.speed ** 2 - 64 * (driveHeight(rail,ride.d) - R)))
  const speed = mix(v, 13.2, smooth(rail.length - 7, rail.length, ride.d))
  ride.d = Math.min(rail.length, ride.d + speed * dt)
  sampleRail(rail, ride.d, ride.frame)
  ball.x = center.x + ride.offset * smooth(2.6, 0, ride.d)
  ball.y = center.y
  ball.z = center.z
  ball.vx = speed * forward.x
  ball.vy = speed * forward.y
  ball.vz = speed * forward.z
  if (ride.d < rail.length) return false
  ball.ride = null
  ball.y = R
  ball.vy = 0
  return true
}

const remaining = b => RAILS[b.ride.index].length - b.ride.d
const separation = (a,b) => (a.x-b.x)**2 + (a.y-b.y)**2 + (a.z-b.z)**2

// The wire bed permits motion only along its centreline. Two riders must
// not pass each other. Transfer the excess speed of the following ball
// without knocking either one off the helix or changing the gate flags.
export function wireContact(a,b,game) {
  const aFirst = remaining(a) < remaining(b) ||
    (remaining(a) === remaining(b) && a.id < b.id)
  const lead = aFirst ? a : b, rear = aFirst ? b : a
  const front = lead.ride, back = rear.ride
  const gain = back.speed - front.speed
  if (gain > 0) {
    const impulse = gain*.96
    front.speed += impulse
    back.speed -= impulse
    if (gain > 2.5) {
      const v = front.frame.forward
      game.hit('steel',lead,rear.id,gain,v.x,v.z)
    }
  }
  // Arc distance alone is not the distance between centres on bends or
  // where the two offset feeds converge. Solve the short chord in 3D.
  const start = front.d, end = back.d, room = Math.max(0,remaining(lead)-.00001)
  const separate = amount => {
    const push = Math.max(0,amount-end,Math.min(room,amount*.5))
    front.d = start + push
    back.d = end - amount + push
    advanceRail(lead,0)
    advanceRail(rear,0)
  }
  let lo = 0, hi = 1.65
  for (let i = 0; i < 12; i++) {
    const step = (lo+hi)*.5
    separate(step)
    if (separation(a,b) < (2*R+.001)**2) lo = step
    else hi = step
  }
  separate(hi)
}
