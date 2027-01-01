import {
  BoxGeometry, BufferGeometry, CylinderGeometry, Euler, ExtrudeGeometry, Float32BufferAttribute,
  Matrix3, Matrix4, Mesh, Quaternion, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3
} from '../three.js'
import {TAU} from '../math.js'
import {rgb} from './assets.js'

export const finish = (color, metal = .1, gloss = .2, emission = 0, channel = 0) =>
  ({ink: rgb(color), surface: [metal, gloss, emission, channel]})
export const light = (color, channel = 0, amount = 1) => finish(color, .1, .34, amount, channel)
export const steel = finish(0xc2d9ee, .91, .88)
export const dark = finish(0x18294c, .53, .64)
export const brass = finish(0xffad38, .78, .72)
export const black = finish(0x080d1c, .11, .19)
export const ivory = finish(0xfff9df, .09, .65)
export const blue = finish(0x1951b8, .4, .57)
export const bronze = finish(0x633623, .66, .55)

const block = new BoxGeometry()
const axis = new Vector3(0, 1, 0)
const identity = new Quaternion()
const unit = new Vector3(1, 1, 1)
const cache = new Map()
function geometry(key, create) {
  if (!cache.has(key)) cache.set(key, create())
  return cache.get(key)
}
const qrot = a => !a ? identity : a.isQuaternion ? a : new Quaternion().setFromEuler(new Euler(...a))

// Bake independent solids into a single indexed buffer. A lamp channel can
// animate thousands of lights without splitting the mesh into small materials.
export class Batch {
  constructor() {
    this.pos = []
    this.normal = []
    this.ink = []
    this.surface = []
    this.index = []
  }

  vertex(p, n, coat) {
    this.pos.push(p.x, p.y, p.z)
    this.normal.push(n.x, n.y, n.z)
    this.ink.push(...coat.ink)
    this.surface.push(...coat.surface)
  }

  add(g, coat, at = [0, 0, 0], rotation, size = unit) {
    const start = this.pos.length / 3
    const m = new Matrix4().compose(new Vector3(...at), qrot(rotation), size.isVector3 ? size : new Vector3(...size))
    const nm = new Matrix3().getNormalMatrix(m)
    const p = new Vector3(), n = new Vector3()
    const {position, normal} = g.attributes
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(m)
      n.fromBufferAttribute(normal, i).applyNormalMatrix(nm)
      this.vertex(p, n, coat)
    }
    if (g.index) for (const i of g.index.array) this.index.push(start + i)
    else for (let i = 0; i < position.count; i++) this.index.push(start + i)
  }

  box(at, size, coat, rotation) {
    this.add(block, coat, at, rotation, size)
  }

  sphere(at, size, coat, seg = 16) {
    const g = geometry('sph' + seg, () => new SphereGeometry(1, seg, Math.ceil(seg / 2)))
    this.add(g, coat, at, null, typeof size === 'number' ? [size, size, size] : size)
  }

  disc(at, r, h, coat, seg = 24, top = r, rotation) {
    const ratio = +(top / r).toFixed(4)
    const g = geometry('disc' + seg + '/' + ratio, () => new CylinderGeometry(ratio, 1, 1, seg))
    this.add(g, coat, at, rotation, [r, h, r])
  }

  ring(at, r, tube, coat, seg = 32, rot = [-Math.PI / 2, 0, 0], sides = 7) {
    const g = geometry(['ring', r, tube, seg, sides].join(':'), () => new TorusGeometry(r, tube, sides, seg))
    this.add(g, coat, at, rot)
  }

  rod(a, b, r, coat, seg = 8, top = r) {
    const p = new Vector3(...a), q = new Vector3(...b)
    const len = p.distanceTo(q)
    if (len < 1e-5) return
    const rotation = new Quaternion().setFromUnitVectors(axis, q.clone().sub(p).normalize())
    this.disc(p.lerp(q, .5).toArray(), r, len, coat, seg, top, rotation)
  }

  beam(a, b, w, h, coat) {
    const p = new Vector3(...a), q = new Vector3(...b)
    const len = p.distanceTo(q)
    const rot = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), q.clone().sub(p).normalize())
    this.box(p.lerp(q, .5).toArray(), [w, h, len], coat, rot)
  }

  slab(points, y0, y1, coat, bevel = 0) {
    const shape = new Shape(points.map(([x, z]) => new Vector2(x, -z)))
    const g = new ExtrudeGeometry(shape, {
      depth: y1 - y0 - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel,
      bevelSize: bevel, bevelSegments: 2, curveSegments: 1
    })
    this.add(g, coat, [0, y0 + bevel, 0], [-Math.PI / 2, 0, 0])
  }

  // Circle strips along a polyline. Transport the previous normal to avoid
  // discontinuities on steep or upside-down sections of the rollercoaster.
  pipe(points, r, coat, sides = 7) {
    const a = points.map(p => p.isVector3 ? p : new Vector3(...p))
    const f = new Vector3(), u = new Vector3(), v = new Vector3()
    const p = new Vector3(), n = new Vector3()
    let start = this.pos.length / 3
    for (let i = 0; i < a.length; i++) {
      f.subVectors(a[Math.min(a.length - 1, i + 1)], a[Math.max(0, i - 1)]).normalize()
      if (!i) u.set(0, 1, 0)
      if (Math.abs(u.dot(f)) > .999) u.set(1, 0, 0)
      v.crossVectors(f, u).normalize()
      u.crossVectors(v, f).normalize()
      for (let j = 0; j < sides; j++) {
        const t = TAU * j / sides
        n.copy(u).multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t))
        p.copy(a[i]).addScaledVector(n, r)
        this.vertex(p, n, coat)
        if (i) {
          const x = start + j, y = start + (j + 1) % sides
          this.index.push(x - sides, y - sides, x, x, y - sides, y)
        }
      }
      start += sides
    }
  }

  screw(x, y, z, r = .092) {
    this.disc([x, y, z], r * 1.25, r * .25, black, 10)
    this.disc([x, y + r * .25, z], r, r * .47, steel, 6, r * .9)
    this.box([x, y + r * .49, z], [r * 1.28, .007, r * .28], black, [0, x + z, 0])
  }

  build(material, parent) {
    const g = new BufferGeometry()
    for (const [key, list, width] of [
      ['position', this.pos, 3], ['normal', this.normal, 3],
      ['ink', this.ink, 3], ['surface', this.surface, 4]
    ]) g.setAttribute(key, new Float32BufferAttribute(list, width))
    g.setIndex(this.index)
    g.computeBoundingSphere()
    const mesh = new Mesh(g, material)
    parent.add(mesh)
    return mesh
  }
}
