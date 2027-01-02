import {Matrix4, PerspectiveCamera, Quaternion, Vector3} from '../three.js'
import {clamp, damp, RAD, smooth, wrapAngle} from '../math.js'
import {makeFrame, RAILS, sampleRail} from '../sim/rails.js'
import {GATES} from '../sim/rings.js'
import {BAT, R} from '../sim/table.js'
import {DT} from '../sim/physics.js'

const Y = new Vector3(0, 1, 0), ZERO = new Vector3()
const forward = new Vector3(), up = new Vector3(), right = new Vector3()
const look = new Matrix4(), q = new Quaternion(), nextFrame = makeFrame()

// Keep the eye on the ball but aim slightly ahead of it. Filtering in arc
// length, rather than screen time, gives the same banking at 30 and 144 Hz.
// This also avoids 1-frame twists at the junction of the two right entries.
function sightLine(rail) {
  const step = rail.count / rail.length
  const frames = rail.frames.map((source, i) => {
    const f = new Vector3(), u = new Vector3()
    for (let j = -14; j <= 14; j++) {
      const offset = j * .2
      const weight = Math.exp(-offset * offset * .39)
      const at = d => rail.frames[clamp(i + Math.round(d * step), 0, rail.count)]
      f.addScaledVector(at(offset + .81).forward, weight)
      u.addScaledVector(at(offset * 1.12).up, weight)
    }
    return {center: source.center, forward: f.normalize(), up: u.normalize()}
  })
  return {...rail, frames}
}

const sights = RAILS.map(sightLine)

// Project the resting centres so lifting a bat cannot change the controls.
// A banked or off-centre view can put them in the opposite order to the yaw.
const batX = BAT.x - Math.cos(BAT.rest) * BAT.length / 2
const batZ = BAT.z + Math.sin(BAT.rest) * BAT.length / 2
const leftBat = new Vector3(), rightBat = new Vector3()
const onScreen = p => Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) <= 1

function reversedView(camera, previous) {
  leftBat.set(-batX, R, batZ).project(camera)
  rightBat.set(batX, R, batZ).project(camera)
  if (onScreen(leftBat) && onScreen(rightBat)) {
    const gap = rightBat.x - leftBat.x
    return Math.abs(gap) < .04 ? previous : gap < 0
  }
  // With the bats out of view, follow the rendered camera, not the ball's
  // instantaneous velocity. Keep the previous order while nearly side-on.
  const rightX = camera.matrixWorld.elements[0]
  return Math.abs(rightX) < .12 ? previous : rightX < 0
}

// Heading belongs to the trajectory, never to the rotating skin of the ball.
export class Director {
  constructor() {
    this.camera = new PerspectiveCamera(78, 16 / 9, .047, 470)
    this.key = ''
    this.reset()
  }

  reset() {
    this.key = ''
    this.reversed = false
    this.yaw = this.roll = this.kick = this.danger = 0
    this.lastRide = -1
    this.change = 0
  }

  hit(event) {
    if (event.type === 'bumper' || event.type === 'strike') this.kick = .66
    if (event.type === 'launch' || event.type === 'boost') this.kick = 1
    if (event.type === 'ring') this.kick = event.id === 2 ? 1 : .65
  }

  update(m, table, dt, aspect, motion = 1, controls = false) {
    const b = m.ball, c = this.camera
    const key = table ? 'table' : b.id
    const snap = key !== this.key
    if (this.key !== '' && snap) this.change = dt ? 1 : 0
    this.key = key
    this.change = Math.max(0, this.change - dt * 6.5)
    this.kick = damp(this.kick, 0, 10, dt)
    c.aspect = aspect
    this.table = table
    if (table) {
      this.overhead(aspect,controls)
      const rebound = m.time-m.nudgeAt
      if (motion && rebound>=0 && rebound<.32) {
        const kick = Math.sin(45*rebound)*Math.exp(-14*rebound)*(motion===2 ? .42 : .33)
        c.position.x += m.nudgeSide*kick
        c.position.z += m.nudgeSide ? 0 : -kick
      }
    } else {
      this.aboard(m, b, dt, snap, motion, controls)
    }
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    this.reversed = !table && !b.inLane && reversedView(c, !snap && this.reversed)
  }

  overhead(aspect,controls = false) {
    const c = this.camera
    c.up.copy(Y)
    c.position.set(.84, 30.75, 24.15)
    // Keep the drain visible above the bottom seek bar in replays.
    const near = Math.atan2(c.position.y, c.position.z - 17.22) + (controls ? 5*RAD : 0)
    const far = Math.atan2(c.position.y - 8.93, c.position.z + 20.94)
    const pitch = (near + far) / 2
    c.fov = Math.max((near - far) / RAD + 2.06, Math.atan(.608 / aspect) * 2 / RAD)
    c.rotation.set(-pitch, 0, 0, 'YXZ')
    this.danger = 0
  }

  aboard(m, b, dt, snap, motion, controls) {
    const c = this.camera
    const speed = Math.hypot(b.vx, b.vy, b.vz)
    const fast = smooth(8, 43, speed)
    const calm = motion === 0
    const level = calm ? 0 : motion === 2 ? 1.35 : 1
    const fov = (calm ? 74 : 78) + fast * 9 * level + this.kick * 5.3 * level -
      m.power * (calm ? 0 : motion === 2 ? 12 : 8.3)
    if (snap) {
      this.yaw = speed > .25 ? Math.atan2(b.vx, -b.vz) : 0
      this.danger = this.roll = 0
      this.lastRide = -1
    }
    if (b.ride) {
      const {index, frame, d} = b.ride
      const lead = sampleRail(sights[index], d + (calm ? .18 : 0), nextFrame)
      forward.copy(lead.forward)
      up.copy(lead.up)
      if (motion === 2) {
        forward.lerp(frame.forward, .21).normalize()
        up.lerp(frame.up, .32).normalize()
      }
      if (calm && index !== 0) up.copy(Y)
      c.position.set(b.x, b.y, b.z).addScaledVector(up, .232)
      if (d < 2.6) forward.x -= b.ride.offset * .32 * smooth(2.6, 0, d)
      const gate = GATES[index].d-d
      const aim = m.rings && !calm ? .231*smooth(12.2,7,gate)*smooth(1,4.7,gate) : 0
      forward.addScaledVector(up, -.102+aim).normalize()
      this.roll = 0
      this.danger = 0
      this.yaw = Math.atan2(forward.x, -forward.z)
      this.lastRide = index
    } else {
      const approach = b.inLane ? 0 : smooth(6, 13.2, b.z) * smooth(16.6, 14.5, b.z)
      const down = smooth(-5, 1.4, b.vz) * smooth(8.35, 6.75, Math.abs(b.x))
      const target = approach * down
      const falling = b.inLane ? 0 : smooth(15.58, 17.23, b.z)
      this.danger = snap ? target : damp(this.danger, target, 22, dt)
      const h = this.danger
      let goal = this.yaw
      if (b.inLane) goal = 0
      else if (speed > 1.25) goal = Math.atan2(b.vx, -b.vz)
      if (h > .01 && down > 0) {
        // Near a flipper the contact lies below the ball. Aim down into the
        // approaching shot, keeping the left and right tips in the frame.
        const focus = Math.atan2(-b.x * .58, Math.min(-.35, b.z - 15.3))
        goal += wrapAngle(focus - goal) * .58 * h
      }
      if (falling) goal += wrapAngle(Math.PI - goal) * falling
      const turn = wrapAngle(goal - this.yaw)
      // Specular rebounds can reverse the velocity in a single physics tick.
      // Limit angular speed before damping small errors to avoid an abrupt
      // half-turn while still settling on the new line of travel promptly.
      const rate = calm ? 18 : motion === 2 ? 46 : 32
      const max = (calm ? 12.2 : motion === 2 ? 38 : 23.4) * dt
      const step = clamp(turn * (1 - Math.exp(-rate * dt)), -max, max)
      this.yaw = wrapAngle(this.yaw + (snap ? turn : step))
      this.roll = damp(this.roll, clamp(turn * -.145, -.144, .144) * level, 14, dt)
      const height = (b.inLane ? 1.04 : R + .281) + h * 2.19 + falling * 1.041
      // Keep the point of contact above the seek bar in a replay.
      const pitch = (b.inLane ? .039 : .095) + h * (controls ? 1.109 : .974) + falling * .584
      c.position.set(b.x, b.y + height - R, b.z)
      forward.set(Math.sin(this.yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(this.yaw) * Math.cos(pitch))
      const age = m.time-m.nudgeAt
      const bump = motion && age<.31 ? Math.sin(42*age)*Math.exp(-13*age)*.057*m.nudgeSide*level : 0
      up.copy(Y).applyAxisAngle(forward, this.roll+bump)
      this.lastRide = -1
    }
    if (!m.balls.length) {
      const elapsed = (m.saved || m.mode !== 'arcade' ? .95 : 1.45) - (m.autoAt - m.tick) * DT
      const drop = smooth(0, calm ? .59 : .37, elapsed)
      const outside = Math.abs(b.x) > 6
      const x = outside ? Math.sign(b.x) * 8.718 : clamp(b.x, -1.21, 1.21)
      forward.set(outside ? 0 : -.16 * x, -.76 - drop * .24, .93).normalize()
      up.copy(Y)
      c.position.set(x, 1.84 - drop * .43, 16.635 + drop * .43 - (outside ? .55 : 0))
    }
    right.crossVectors(forward, up).normalize()
    up.crossVectors(right, forward).normalize()
    look.lookAt(ZERO, forward, up)
    q.setFromRotationMatrix(look)
    // A high-speed return can change pitch, roll and heading together. Cap
    // the resulting angular motion too, including on high-refresh displays.
    if (snap) c.quaternion.copy(q)
    else if (dt>0) c.quaternion.rotateTowards(q, (calm ? 14 : motion === 2 ? 39 : 24) * dt)
    c.fov = snap ? fov : damp(c.fov, fov, 9, dt)
    if (c.aspect < 1.4) c.fov = Math.max(c.fov, 2 * Math.atan(1.18 / c.aspect) / RAD)
  }
}
