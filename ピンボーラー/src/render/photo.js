import {Euler, PerspectiveCamera, Vector3} from '../three.js'
import {clamp, RAD, wrapAngle} from '../math.js'
import {Director} from './director.js'
import {clearPortrait} from './sight.js'

const local = new Euler(0,0,0,'YXZ')
const sky = new Vector3(0,1,0)
const offset = new Vector3()

function orbit(name, center, position, fov) {
  const off = position.clone().sub(center)
  return {
    name, center, fov, distance:off.length(), angle:Math.atan2(off.x,off.z),
    tilt:Math.atan2(off.y,Math.hypot(off.x,off.z)), yaw:0, pitch:0, zoom:1
  }
}

function portrait(ball, i, count) {
  const center = new Vector3(ball.x,ball.y,ball.z)
  // Place the silver ball in front of the approaching lane. Give the wire
  // loops a little more room, since their rails rise above the playfield.
  const angle = ball.inLane ? 0 : Math.atan2(-ball.vx,-ball.vz)
  const scale = ball.ride ? 1.37 : 1
  const position = new Vector3(3.26*Math.sin(angle),3.65,3.26*Math.cos(angle))
    .multiplyScalar(scale).add(center)
  const pose = orbit(count>1 ? '銀球　'+(i+1)+' / '+count : '銀球',center,position,49)
  pose.ball = i
  if (ball.ride && ball.y>1.42) {
    pose.minPitch = -Math.asin(Math.min(.995,(ball.y-.73)/pose.distance))
    const n = ball.ride.frame.up
    pose.open = {angle:Math.atan2(n.x,n.z),tilt:clamp(Math.asin(clamp(n.y,-1,1)),pose.minPitch,86*RAD)}
  }
  return pose
}

// A photo uses a separate camera. Never overwrite the live camera's
// smoothed heading or spring, and never advance the game to move the lens.
export class PhotoRig {
  constructor(view, match, motion, table) {
    const alternate = new Director()
    alternate.update(match,!table,0,view.aspect,motion)
    const board = table ? view.director.camera : alternate.camera
    const aboard = table ? alternate.camera : view.director.camera
    const target = board.getWorldDirection(new Vector3())
    target.multiplyScalar((2-board.position.y)/target.y).add(board.position)
    this.poses = [
      {name:'ボール視点',eye:aboard.clone(),fov:aboard.fov,yaw:0,pitch:0,zoom:1},
      orbit('台全体',target,board.position,board.fov)
    ]
    this.poses[1].minPitch = 12*RAD
    for (const [i,b] of match.balls.entries()) this.poses.push(portrait(b,i,match.balls.length))
    if (view.dragon?.eyes.visible) {
      const bone = view.dragon.rig.bones[0]
      const head = new Vector3(0,.3,.74).applyMatrix4(bone)
      const pos = new Vector3(6.6,2.76,15.4).applyMatrix4(bone)
      const pose = orbit('龍星ラッシュの龍',head,pos,37)
      pose.minPitch = -84*RAD
      this.poses.push(pose)
    }
    this.camera = new PerspectiveCamera(74,view.aspect,.047,470)
    this.view = view
    this.index = table ? 1 : 0
    this.hidden = false
    this.dirty = true
    this.update(view.aspect)
  }

  get table() { return this.index !== 0 }
  get current() { return this.poses[this.index] }

  turn(dx,dy) {
    const p = this.current
    p.yaw = wrapAngle(p.yaw+dx)
    const lo = p.eye ? -85*RAD : (p.minPitch ?? 5*RAD) - p.tilt
    const hi = p.eye ? 85*RAD : 88.5*RAD - p.tilt
    p.pitch = clamp(p.pitch-dy,lo,hi)
    this.dirty = true
  }

  zoom(ticks) {
    const p = this.current
    p.zoom = clamp(p.zoom*Math.exp(ticks*.116),.6,5)
    this.dirty = true
  }

  command(code) {
    const p = this.current
    if (code === 'KeyV') this.index = this.table ? 0 : 1
    else if (code === 'KeyC' || code === 'Tab') this.index =
      this.poses.length<=2 ? 1 : this.index<2 ? 2 : this.index+1===this.poses.length ? 1 : this.index+1
    else if (code === 'Home' || code === 'KeyR') {
      p.yaw = p.pitch = 0
      p.zoom = 1
    } else if (code === 'KeyH') this.hidden = !this.hidden
    else if (code === 'Equal' || code === 'NumpadAdd') this.zoom(1)
    else if (code === 'Minus' || code === 'NumpadSubtract') this.zoom(-1)
    else if (code === 'ArrowRight' || code === 'ArrowLeft') this.turn((code==='ArrowRight'?1:-1)*.057,0)
    else if (code === 'ArrowUp' || code === 'ArrowDown') this.turn(0,(code==='ArrowDown'?1:-1)*.045)
    this.dirty = true
  }

  update(aspect) {
    const c = this.camera, p = this.current
    c.aspect = aspect
    c.fov = clamp(Math.atan(Math.tan(p.fov*.5*RAD)/p.zoom)*2/RAD,7,122)
    if (p.eye) {
      c.position.copy(p.eye.position)
      c.quaternion.setFromEuler(local.set(p.pitch,-p.yaw,0)).premultiply(p.eye.quaternion)
    } else {
      if (p.ball!==undefined && !p.inspected && this.view.scene) {
        clearPortrait(this.view,p)
        p.inspected = true
      }
      const tilt = p.tilt+p.pitch, angle = p.angle+p.yaw
      offset.set(Math.cos(tilt)*Math.sin(angle),Math.sin(tilt),Math.cos(tilt)*Math.cos(angle))
      c.position.copy(p.center).addScaledVector(offset,p.distance)
      c.up.copy(sky)
      c.lookAt(p.center)
    }
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    this.dirty = false
  }
}
