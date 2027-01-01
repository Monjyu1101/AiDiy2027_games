import {Scene, MeshBasicMaterial, Vector3, Triangle} from '../../src/three.js'
import {Cabinet} from '../../src/render/cabinet.js'
import {Tracks} from '../../src/render/tracks.js'
import {Gates} from '../../src/render/gates.js'
import {Flares} from '../../src/render/materials.js'
import {Signals} from '../../src/render/signals.js'
import {Match} from '../../src/sim/match.js'
import {R} from '../../src/sim/table.js'

// Sphere-to-triangle distance at each rail sample. Include ornamental arches,
// screws and supports as well as the wire forms. Each cell stores all triangle
// faces close enough to touch a ball anywhere in the cell.
const key = (x, y, z) => (y * 128 + z) * 128 + x
export function spatialIndex() {
  const grid = new Map()
  function add(mesh, name) {
    const g = mesh.geometry, points = [], {position} = g.attributes
    const a = g.index.array
    mesh.updateMatrixWorld(true)
    for (let i = 0; i < position.count; i++) {
      points.push(new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld))
    }
    for (let i = 0; i < a.length; i += 3) {
      const tri = new Triangle(points[a[i]], points[a[i + 1]], points[a[i + 2]])
      const row = {tri, name, index: i / 3}
      const bounds = comp => {
        const p = tri.a[comp], q = tri.b[comp], r = tri.c[comp]
        return [Math.floor(Math.min(p, q, r) - R), Math.floor(Math.max(p, q, r) + R)]
      }
      const [x0, x1] = bounds('x'), [y0, y1] = bounds('y'), [z0, z1] = bounds('z')
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const k = key(x,y,z)
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k).push(row)
      }
    }
  }

  const vec = new Vector3()
  function nearest(p, lift) {
    const arr = grid.get(key(Math.floor(p.x),Math.floor(p.y),Math.floor(p.z)))
    let best = R * R, item = null
    for (const shape of arr || []) {
      if (!lift && (shape.name === 'hyper' || shape.name === 'lowered')) continue
      if (lift && shape.name === 'right') continue
      shape.tri.closestPointToPoint(p, vec)
      const d = vec.distanceToSquared(p)
      if (d < best) {
        item = shape
        best = d
      }
    }
    return {d: Math.sqrt(best), item}
  }

  return {add,nearest}
}

export function geometry() {
  const fixed = spatialIndex(), {add} = fixed
  const ctx = {scene: new Scene(), materials: new MeshBasicMaterial(), glow: new Flares()}
  const m = new Match(), signals = new Signals()
  signals.update(m, 0, 0)
  const cabinet = new Cabinet(ctx)
  cabinet.update(m, signals)
  const tracks = new Tracks(ctx)
  const gates = new Gates(ctx)
  for (const {group,wings,index} of gates.sites) {
    group.updateMatrixWorld(true)
    add(group.children[0], 'gateFrame' + index)
    for (const [i,wing] of wings.entries()) for (const angle of [0,.271]) {
      const s = i === 0 ? -1 : 1
      wing.position.set(1.38*s,0,-.49)
      wing.rotation.z = angle*s
      wing.scale.set(s,1,1)
      add(wing, 'wing' + index)
    }
  }
  add(cabinet.body, 'cabinet')
  add(cabinet.bearing, 'turbine')
  cabinet.caps.forEach((obj,i) => add(obj, 'bumper' + i))
  add(tracks.body, 'supports')
  for (const {near} of tracks.rails) add(near, 'rails')
  add(tracks.lift, 'hyper')
  add(tracks.switchRail, 'right')
  tracks.switchRail.position.y = -2.05
  add(tracks.switchRail, 'lowered')
  // Moving parts are easier to test in their local space than by rebuilding
  // the whole spatial index each tick. Flippers share the same contour.
  const local = mesh => {
    const g = spatialIndex()
    const copy = mesh.clone()
    copy.position.set(0, 0, 0)
    copy.quaternion.identity()
    g.add(copy, 'local')
    return g
  }
  const bats = local(cabinet.bats[0])
  const gate = local(cabinet.gate)
  return {fixed, cabinet, tracks, signals, bats, gate}
}
