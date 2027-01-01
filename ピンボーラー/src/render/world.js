import {Scene, WebGLRenderer} from '../three.js'
import {Signals} from './signals.js'
import {Flares, sharedUniforms, solids} from './materials.js'
import {Cabinet} from './cabinet.js'
import {Tracks} from './tracks.js'
import {Gates} from './gates.js'
import {Ribbons} from './ribbons.js'
import {Wake} from './wake.js'
import {Deck} from './deck.js'
import {Balls} from './balls.js'
import {Effects} from './effects.js'
import {Mirror} from './mirror.js'
import {Visibility} from './visibility.js'
import {Venue} from './venue.js'
import {Director} from './director.js'
import {Dragon} from './dragon.js'
import {LaunchSign} from './launcher.js'
import {rgb} from './assets.js'
import {BUMPERS} from '../sim/table.js'
import {Match} from '../sim/match.js'
import {smooth} from '../math.js'

export class World {
  constructor(canvas, images) {
    this.images = images
    this.renderer = new WebGLRenderer({
      canvas, alpha: false, antialias: true, powerPreference: 'high-performance', stencil: false
    })
    this.renderer.setClearColor(0x040716, 1)
    this.renderer.info.autoReset = false
    this.scene = new Scene()
    this.director = new Director()
    this.signals = new Signals()
    this.uniforms = sharedUniforms(this.signals)
    this.materials = solids(this.uniforms)
    this.glow = new Flares()
    this.venue = new Venue(this)
    this.dragon = new Dragon(this)
    this.deck = new Deck(images.playfield, this.uniforms, this.scene, this.renderer.capabilities.maxTextureSize)
    this.cabinet = new Cabinet(this)
    this.launchSign = new LaunchSign(this)
    this.tracks = new Tracks(this)
    this.gates = new Gates(this)
    this.ribbons = new Ribbons(this)
    this.wake = new Wake(this)
    this.balls = new Balls(this)
    this.effects = new Effects(this)
    this.mirror = new Mirror()
    this.flares = this.glow.build(this.uniforms, this.scene)
    this.scene.traverse(o => {
      if (o.material === this.materials || this.balls.items.includes(o)) o.layers.enable(1)
    })
    // The legs and rings are outside the printed glass. Their reflection
    // would be below a sealed side wall.
    this.tracks.body.layers.disable(1)
    this.visibility = new Visibility([
      this.cabinet.body, this.venue.structure, this.tracks.body, this.tracks.lift,
      ...this.tracks.rails.flatMap(({near,far}) => [near,far])
    ])
    this.scene.onBeforeRender = (renderer, scene, camera) => this.visibility.update(camera)
    this.time = 0
    this.resize(innerWidth, innerHeight)
  }

  resize(w, h, limit = 900, detail = 1) {
    this.aspect = w / h
    this.detail = detail
    const height = Math.max(1, Math.min(h * devicePixelRatio, limit, 2400 / this.aspect))
    this.renderer.setSize(Math.round(height * this.aspect), Math.round(height), false)
    const mirrorH = detail >= 2 ? 368 : 224
    this.mirror.target.setSize(Math.round(this.aspect * mirrorH), mirrorH)
  }

  // Submit a full table, moving ball, both track levels and a glowing trail
  // behind the startup screen. No user match, recording or sound is involved.
  prime() {
    const sample = new Match()
    sample.launch(1)
    for (let i = 0; i < 8; i++) {
      sample.step()
      this.effects.track(sample)
    }
    // Warm both the close-up and the distant ball shaders.
    sample.addBall(-1)
    this.draw(sample,0,{table:true, prime:true})
    this.reset()
  }

  reset() {
    this.effects.reset()
    this.signals.reset()
    this.director.reset()
    this.uniforms.hitColor.value.setScalar(0)
  }

  hit(e) {
    this.effects.burst(e, this.time, this.uniforms.softer.value)
    this.signals.hit(e)
    this.director.hit(e)
    const hue = e.type === 'bumper' ? BUMPERS[e.id].color :
      e.type === 'ring' ? 0xffbf35 :
      e.type === 'boost' || e.type === 'rail' ? 0x71e9ff :
      e.type === 'sling' || e.type === 'strike' ? 0xffac58 : 0
    if (hue) {
      this.uniforms.hitPos.value.set(e.x, e.y, e.z)
      this.uniforms.hitColor.value.fromArray(rgb(hue)).multiplyScalar(.81)
    }
  }

  draw(m, dt, {table = false, motion = 1, softer = false, guide = null, dragon = true, prime = false, controls = false, photo = null} = {}) {
    this.time += dt
    const fields = this.uniforms
    fields.time.value = this.time
    fields.softer.value = Number(softer)
    fields.hitColor.value.multiplyScalar(Math.exp(-dt * 10))
    if (softer) fields.hitColor.value.setScalar(0)
    this.signals.update(m, this.time, dt, softer, guide)
    const director = photo || this.director
    if (photo) director.update(this.aspect)
    else director.update(m, table, dt, this.aspect, motion, controls)
    this.deck.update(m)
    this.venue.update(m)
    this.dragon.update(m, table, softer, dragon)
    this.cabinet.update(m, this.signals, softer)
    this.launchSign.update(m, table, !!guide)
    this.tracks.update(m, table, photo ? 2 : this.detail)
    this.gates.update(m, this.signals, softer)
    this.ribbons.update(m,table,softer,motion,prime)
    this.wake.update(m,table,softer,motion,prime)
    if (prime) for (const {near,far} of this.tracks.rails) near.visible = far.visible = true
    this.balls.update(m, table, director.camera, prime)
    this.effects.update(m, director, this.time, softer)
    if (photo?.current.ball!==undefined) this.balls.closeup(this,photo.current)
    this.renderer.info.reset()
    const far = this.detail === 1 && m.ball.ride
    const mirror = photo ? (director.camera.position.y>.18 ? .94 : 0) :
      this.detail === 0 ? 0 : table ? (this.detail >= 2 ? .56 : 0)
      : far ? smooth(4.6,1.75,m.ball.y) : 1
    this.mirror.draw(this, mirror, director.camera)
    this.renderer.render(this.scene, director.camera)
  }

  // Snapshot the 3D canvas alone. The on-screen HUD lives on a different
  // canvas. toBlob copies the drawing buffer before the browser clears it.
  snapshot(m,options) {
    const r = this.renderer, mirror = this.mirror.target
    const {width,height} = r.domElement
    const mw = mirror.width, mh = mirror.height
    const h = Math.min(2560,2560/this.aspect,Math.sqrt(4194304/this.aspect))
    const w = h*this.aspect
    try {
      r.setSize(Math.round(w),Math.round(h),false)
      mirror.setSize(Math.round(w*.35),Math.round(h*.35))
      this.draw(m,0,options)
      return new Promise((resolve,reject) => {
        r.domElement.toBlob(blob=>blob ? resolve(blob) : reject(Error('PNG')), 'image/png')
      })
    } finally {
      r.setSize(width,height,false)
      mirror.setSize(mw,mh)
      this.draw(m,0,options)
    }
  }

  stats() {
    const {info, domElement} = this.renderer
    return {
      calls: info.render.calls, triangles: info.render.triangles,
      textures: info.memory.textures, meshes: info.memory.geometries,
      resolution: [domElement.width, domElement.height]
    }
  }
}
