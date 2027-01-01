import {Box3, Frustum, Matrix4, Vector3} from '../three.js'

// Cabinet and wire forms are baked in world coordinates. Keep the original
// triangle order (including the order of coplanar decorations), and only
// skip entire index ranges outside a camera. No per-frame buffer uploads.
function prepare(mesh) {
  const {geometry:g} = mesh, p = g.attributes.position
  const indices = g.index.array, point = new Vector3()
  const pages = []
  for (let start=0; start<indices.length;) {
    const end = Math.min(start+192*3,indices.length)
    const box = new Box3()
    for (let i=start; i<end; i++) box.expandByPoint(point.fromBufferAttribute(p,indices[i]))
    pages.push({start,end,box:box.expandByScalar(.02)})
    start = end
  }
  mesh.material = [mesh.material]
  return {mesh,pages,pool:pages.map(()=>({start:0,count:0,materialIndex:0}))}
}

export class Visibility {
  constructor(meshes) {
    this.parts = meshes.map(prepare)
    this.matrix = new Matrix4()
    this.frustum = new Frustum()
    this.enabled = true
  }

  // Called before THREE builds each render list, including the oblique
  // reflection pass and each of the six directions of a chrome close-up.
  update(camera) {
    const f = this.frustum.setFromProjectionMatrix(
      this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    )
    for (const {mesh,pages,pool} of this.parts) {
      if (!mesh.visible || !mesh.layers.test(camera.layers)) continue
      const groups = mesh.geometry.groups
      let prev = null, n = 0
      for (const {start,end,box} of pages) {
        if (this.enabled && !f.intersectsBox(box)) continue
        // Cover short gaps in a single draw. Submitting a few extra
        // triangles is cheaper than issuing dozens of tiny draw calls.
        if (!prev || start-prev.start-prev.count>=1152*3) {
          groups[n] = prev = pool[n]
          prev.start = start
          n++
        }
        prev.count = end-prev.start
      }
      groups.length = n
    }
  }
}
