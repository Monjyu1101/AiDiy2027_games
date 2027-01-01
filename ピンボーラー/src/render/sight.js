import {Ray, Vector3} from '../three.js'
import {RAD} from '../math.js'

// A frozen table can be searched once for a clean opening shot. Cull
// triangles outside the orbit before casting the centre and silhouette rays.
const a = new Vector3(), b = new Vector3(), c = new Vector3()
const right = new Vector3(), up = new Vector3(), face = new Vector3()
const ray = new Ray(), contact = new Vector3()
const testPoints = [[0,0],[-.36,0],[.36,0],[0,.36],[0,-.36],
  [-.249,.249],[.249,.249],[-.249,-.249],[.249,-.249]]

function nearby(view, pose) {
  const out = []
  const {x,y,z} = pose.center, r = pose.distance+.19
  view.scene.updateMatrixWorld()
  view.scene.traverseVisible(obj => {
    if (!obj.isMesh || (obj.material!==view.materials && obj.material?.[0]!==view.materials)) return
    const g = obj.geometry, p = g.attributes.position
    const ix = g.index?.array
    if (!ix) return
    const xyz = new Float32Array(p.count*3)
    const flags = new Uint8Array(p.count)
    for (let i=0;i<p.count;i++) {
      a.fromBufferAttribute(p,i).applyMatrix4(obj.matrixWorld)
      a.x-=x
      a.y-=y
      a.z-=z
      a.toArray(xyz,i*3)
      flags[i] = (a.x<-r?1:a.x>r?2:0)|(a.y<-r?4:a.y>r?8:0)|(a.z<-r?16:a.z>r?32:0)
    }
    for (let j=0;j<ix.length;j+=3) {
      const i0 = ix[j], i1 = ix[j+1], i2 = ix[j+2]
      if (flags[i0]&flags[i1]&flags[i2]) continue
      const i=i0*3, k=i1*3, l=i2*3
      out.push(xyz[i],xyz[i+1],xyz[i+2],xyz[k],xyz[k+1],xyz[k+2],xyz[l],xyz[l+1],xyz[l+2])
    }
  })
  return out
}

function blocked(tris,limit) {
  for (let i=0;i<tris.length;i+=9) {
    a.fromArray(tris,i)
    b.fromArray(tris,i+3)
    c.fromArray(tris,i+6)
    if (ray.intersectTriangle(a,b,c,false,contact) && contact.distanceToSquared(ray.origin)<limit) return true
  }
  return false
}

function exposure(tris,angle,tilt,dist,allow) {
  const co=Math.cos(tilt)
  face.set(Math.sin(angle)*co,Math.sin(tilt),Math.cos(angle)*co)
  right.set(Math.cos(angle),0,-Math.sin(angle))
  up.crossVectors(face,right)
  ray.origin.copy(face).multiplyScalar(dist)
  let score=0
  for (const [x,y] of testPoints) {
    ray.direction.copy(ray.origin).negate().addScaledVector(right,x).addScaledVector(up,y).normalize()
    if (blocked(tris,(dist-.29)**2)) {
      score += x===0 && y===0 ? 24 : 1
      if (score>=allow) break
    }
  }
  return score
}

export function clearPortrait(view, pose) {
  const tris = nearby(view,pose)
  const {angle,tilt,distance} = pose
  let best=Infinity
  const levels = [tilt,66*RAD,30*RAD,81*RAD,13*RAD]
  if (pose.open) {
    const {angle,tilt} = pose.open
    if (!exposure(tris,angle,tilt,distance,best)) {
      pose.angle = angle
      pose.tilt = tilt
      return 0
    }
    for (const value of [-.06,-.45,-.89,-1.33]) if (value>pose.minPitch) levels.push(value)
  }
  // Prefer looking along the line of travel. At the top of a corkscrew
  // it can be easier to see between the wire forms from the side.
  for (const yaw of [0,.53,-.53,1.09,-1.09,1.66,-1.66,2.22,-2.22,2.69,-2.69,Math.PI]) {
    for (const elevation of levels) {
      const cost = exposure(tris,angle+yaw,elevation,distance,best)
      if (cost<best) {
        best = cost
        pose.angle = angle+yaw
        pose.tilt = elevation
      }
      if (!best) return 0
    }
  }
  return best
}
