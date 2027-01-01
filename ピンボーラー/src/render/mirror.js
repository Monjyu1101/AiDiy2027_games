import {LinearFilter, PerspectiveCamera, Plane, Vector3, Vector4, WebGLRenderTarget} from '../three.js'

// Reflect the camera across the plane of the printed glass. We only render
// solids tagged for the extra pass; widgets and background never enter it.
export class Mirror {
  constructor() {
    this.camera = new PerspectiveCamera()
    this.camera.layers.set(1)
    this.target = new WebGLRenderTarget(512, 288, {minFilter: LinearFilter, magFilter: LinearFilter})
    this.aim = new Vector3()
    this.clipping = new Plane()
    this.plane = new Vector4()
    this.corner = new Vector4()
  }

  draw(view, amount, source = view.director.camera) {
    const {deck, scene, renderer} = view
    const camera = this.camera
    const u = deck.uniforms
    u.gloss.value = amount
    if (!amount) return
    camera.position.copy(source.position)
    camera.position.y *= -1
    camera.up.set(0, 1, 0).applyQuaternion(source.quaternion)
    camera.up.y *= -1
    source.getWorldDirection(this.aim)
    this.aim.y *= -1
    camera.lookAt(this.aim.add(camera.position))
    camera.projectionMatrix.copy(source.projectionMatrix)
    camera.updateMatrixWorld()
    // Move the reflected camera's near plane to the glass, removing the
    // underside before rasterization. This keeps early depth rejection on
    // for the normal camera too, without a fragment shader discard.
    const clip = this.clipping
    clip.setComponents(0, 1, 0, -.019).applyMatrix4(camera.matrixWorldInverse)
    const v = this.plane.set(...clip.normal, clip.constant)
    const corner = this.corner.set(Math.sign(v.x), Math.sign(v.y), 1, 1)
      .applyMatrix4(source.projectionMatrixInverse)
    const dot = v.dot(corner)
    if (dot <= .0001) {
      u.gloss.value = 0
      return
    }
    v.multiplyScalar(2 / dot)
    const p = camera.projectionMatrix.elements
    p[2] = v.x
    p[6] = v.y
    p[10] = v.z + 1
    p[14] = v.w
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    u.mirrorMatrix.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    renderer.setRenderTarget(this.target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    u.reflected.value = this.target.texture
  }
}
