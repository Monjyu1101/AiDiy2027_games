import {offline, levels, pcm} from './audio.js'
import {Pilot} from '../../src/sim/pilot.js'
import {HZ} from '../../src/sim/physics.js'

// Capture actual frames and schedule the same cues on an offline audio clock.
// No transforms, ball positions or scores are supplied by the camera script.
export function capture(app, {width, height, frames, first, fps, calm, tableOnly, aboard}) {
  const stage = document.createElement('canvas')
  stage.width = width
  stage.height = height
  const c = stage.getContext('2d', {alpha: false})
  const {view, settings} = app
  const {domElement} = view.renderer
  const seed = 51
  const events = []
  const sound = app.sound = offline(app.sound, frames / fps, settings)
  const mx = sound.mixer
  sound.scene('home', false)
  settings.motion = calm ? 0 : 1
  view.resize(width, height, height, width < 1200 ? 1 : 2)
  const record = view.hit.bind(view)
  view.hit = e => {
    record(e)
    if (['launch','rail','ring','chime','exit','strike','boost','rush','jackpot','focus','spawn','save','calm','level','bank'].includes(e.type)) {
      events.push({t: +mx.time.toFixed(3), type:e.type, tick:e.tick, id:e.id, ball:e.ball, score:app.match.score})
    }
  }
  let previous = 0
  let old = false
  function frame(i) {
    mx.cursor = i / fps
    if (i === first) {
      app.cue('accept')
      app.start(false, seed)
      app.player = new Pilot(seed, .86)
      app.player.wait = Math.round(HZ * .75)
    }
    const t = (i - first) / fps - .75
    const table = !aboard && (tableOnly || (t >= 5.37 && t < 11.37) || (t >= 16.33 && t < 20.38) ||
      (t >= 23.3 && t < 29.66) || t >= 32.42)
    if (app.table !== table) {
      app.key('KeyV')
      events.push({t: +mx.time.toFixed(3), type: table ? 'table' : 'ball', tick:app.match.tick})
    }
    app.frame(1 / fps)
    if (app.page !== 'play') throw Error('Unexpected end of game')
    c.drawImage(domElement, 0, 0, width, height)
    c.drawImage(app.hud.canvas, 0, 0, width, height)
    const cam = view.director.camera
    const speed = old ? old.angleTo(cam.quaternion) * 180 / Math.PI : 0
    if (speed > 22 && previous === app.table) {
      events.push({t: +mx.time.toFixed(3), type:'turn', delta: +speed.toFixed(2), tick:app.match.tick})
    }
    previous = app.table
    old = cam.quaternion.clone()
    return stage.toDataURL('image/jpeg', .961).split(',')[1]
  }
  async function finish() {
    const buffer = await mx.ctx.startRendering()
    const result = {audio:levels(buffer), sounds:mx.played, score:app.match.score,
      stats:app.match.stats, events, data:pcm(buffer)}
    if (result.audio.clipped || result.audio.peak < -40) throw Error('Bad captured audio')
    if (view.renderer.getContext().getError()) throw Error('Frame capture error')
    return result
  }
  window.captureGame = {frame,finish}
  return true
}
