import {Match, FIRE, CHARGE_TICKS} from '../../src/sim/match.js'
import {HZ} from '../../src/sim/physics.js'
import {boardRail, advanceRail, RAILS} from '../../src/sim/rails.js'
import {testAudio} from './audio.js'
import {Profile, DEFAULTS} from '../../src/profile.js'
import {Pilot} from '../../src/sim/pilot.js'
import {Vector3, WebGLRenderTarget} from '../../src/three.js'
import {Playback, Recorder} from '../../src/sim/replay.js'
import {restoreBreak, saveBreak} from '../../src/sim/resume.js'

export function install(app) {
  const view = app.view
  function shot(table = false, seconds = 0, power = 0, rail = -1, u = 0) {
    const m = app.match = new Match({seed: 32})
    app.table = table
    app.hud.reset()
    view.reset()
    view.time = .35
    if (rail !== -1) {
      m.launch(.25)
      boardRail(m.ball, rail)
      m.ball.ride.offset = 0
      m.ball.ride.d = RAILS[rail].length * u
      advanceRail(m.ball, 0)
    } else if (power > 0) {
      for (let i = 0; i < power * CHARGE_TICKS; i++) app.simulate(FIRE)
      if (seconds) {
        app.simulate(0)
        for (let i = 0; i < seconds * HZ; i++) {
          m.step(0)
          view.effects.track(m)
          if (i > seconds * HZ - 25) {
            for (const e of m.events) {
              view.hit(e)
              app.hud.event(e)
            }
          }
        }
      }
    }
    app.draw(.087)
    const b = m.ball
    return {x: b.x, y: b.y, z: b.z, ride: b.ride?.index, ...view.stats()}
  }
  function clean() {
    const data = new Map()
    app.profile = new Profile({getItem: k => data.get(k), setItem: (k, v) => data.set(k, v)})
    Object.assign(app.settings, DEFAULTS)
    app.profile.settings = app.settings
    app.sound.apply()
    app.input.keys.clear()
    app.usePad(false)
    app.table = false
    app.home()
  }

  function complete(mode) {
    if (app.page !== 'play' || app.match.mode !== mode) throw Error('Unexpected start mode')
    app.start(false, 328)
    const m = app.match
    const pilot = new Pilot(m.seed, .74)
    let first = 0
    const saved = app.sound
    app.sound = null
    try {
      while (m.phase !== 'over' && m.tick < HZ * 380) {
        if (m.tick === 1100) m.slow = false
        if (m.tick === 1950) m.slow = true
        const input = mode === 'arcade' && m.time >= 35 && m.phase !== 'ready' ? 0 : pilot.read(m)
        app.simulate(input)
        if (m.score && !first) first = m.tick
      }
    } finally {
      app.sound = saved
    }
    if (m.phase !== 'over') throw Error('Did not finish ' + mode)
    app.draw(.04)
    app.finish()
    return {ended: m.phase === 'over', first, tick: m.tick, score: m.score, lost: m.stats.lost,
      rushes: m.stats.rushes, time: m.time, bytes: JSON.stringify(app.tape).length}
  }

  function rush(t, table = true, portrait = null) {
    const m = app.match = new Match({seed:51})
    const pilot = new Pilot(m.seed,.86)
    app.table = table
    app.hud.reset()
    view.reset()
    while (m.tick < HZ * 120 && (!m.stats.rushes || m.time - m.rushSince < t)) {
      m.step(pilot.read(m))
      view.effects.track(m)
      if (m.stats.rushes && t - (m.time - m.rushSince) < .07) {
        for (const e of m.events) view.hit(e)
      }
    }
    if (!m.stats.rushes) throw Error('Pilot never reached rush')
    view.time = m.time
    app.draw(.087)
    const rig = view.dragon.rig
    const pos = new Vector3().setFromMatrixPosition(rig.bones[0])
    if (portrait) {
      const camera = view.director.camera
      camera.fov = 32
      camera.position.set(...portrait).applyMatrix4(rig.bones[0])
      camera.up.set(0,1,0).transformDirection(rig.bones[0])
      camera.lookAt(pos)
      camera.updateProjectionMatrix()
      view.renderer.render(view.scene,camera)
      app.hud.clear()
    }
    return {t, rush:m.rush, head:pos.toArray(), ...view.stats()}
  }

  // Capture selected frames from a real demo trajectory. Evolve the camera
  // on the way in so that the incoming side at a rebound is reproducible.
  function trajectory(tick, calm = false, table = false) {
    const m = app.match = new Match({seed:51})
    const pilot = new Pilot(m.seed,.86)
    app.table = table
    app.settings.motion = calm ? 0 : 1
    app.settings.softer = calm
    app.hud.reset()
    view.reset()
    view.time = 0
    while (m.tick < tick) {
      let dt = 0
      do {
        dt += 1 / HZ / m.rate
        m.step(pilot.read(m))
        if (m.tick < tick - 505) continue
        view.effects.track(m)
        for (const e of m.events) {
          view.hit(e)
          app.hud.event(e)
        }
      } while (dt < .015 && m.tick < tick)
      if (m.tick === tick) app.draw(dt)
      else {
        view.time += dt
        if (m.tick < tick - 500) continue
        for (const item of app.hud.points) item.age += dt
        if (app.hud.tag && (app.hud.tag.age += dt) >= app.hud.tag.text[3]) app.hud.tag = null
        view.signals.update(m,view.time,dt,calm)
        view.uniforms.hitColor.value.multiplyScalar(Math.exp(-dt * 10))
        view.director.update(m,table,dt,view.aspect,app.settings.motion)
      }
    }
    return {tick,score:m.score,recent:app.hud.points.filter(p => p.age < .68 && p.side).map(p => [p.e.type,p.side])}
  }

  function padCheck() {
    const old = Object.getOwnPropertyDescriptor(navigator, 'getGamepads')
    const pad = {mapping: 'standard', connected: true, axes: [0, 0], buttons: []}
    Object.defineProperty(navigator, 'getGamepads', {value: () => [pad], configurable: true})
    let at = 0
    const poll = (...indices) => {
      pad.buttons = Array.from({length: 17}, (_, i) => ({pressed: indices.includes(i)}))
      app.input.poll(at += 18)
    }
    try {
      poll()
      poll(4)
      if (app.input.sample() !== 1) throw Error('Pad left at launch')
      poll(5)
      if (app.input.sample() !== 2) throw Error('Pad right at launch')
      poll(4, 5)
      if (!app.pad || app.input.sample() !== 3) throw Error('Pad shoulder buttons')
      poll(3)
      if (!app.table || app.input.sample() !== 0) throw Error('Pad camera')
      poll(3)
      if (!app.table) throw Error('Pad autorepeat')
      poll(7, 0)
      if (app.input.sample() !== 6) throw Error('Pad trigger and A')
      pad.connected = false
      poll()
      if (app.page !== 'pause' || app.pad || app.input.sample()) throw Error('Pad disconnect')
    } finally {
      if (old) Object.defineProperty(navigator, 'getGamepads', old)
      else delete navigator.getGamepads
    }
  }

  // Exercise Chromium's actual disk storage across two separate launches,
  // including portable builds whose application folder changes every run.
  function persistence(write) {
    const prefix = 'test-only.'
    const p = new Profile({
      getItem: k => localStorage.getItem(prefix + k),
      setItem: (k,v) => localStorage.setItem(prefix + k,v)
    })
    if (write) {
      clean()
      app.settings.mode = 'time'
      app.start(false, 328)
      complete('time')
      Object.assign(p.settings,{table:true, mode:'time', music:25})
      if (!p.commit() || !p.result(app.match,app.tape).replay) throw Error('Cannot persist verification game')
      const game = new Match({seed:51}), pilot = new Pilot(51,.86), input = new Recorder(game)
      while (game.tick<6793) {
        const bits = pilot.read(game)
        input.record(game,bits)
        game.step(bits)
      }
      if (!p.storeBreak('arcade',saveBreak(input,game,true))) throw Error('Cannot suspend verification game')
    }
    const tape = p.tape('time')
    if (!p.settings.table || p.settings.mode !== 'time' || p.settings.music !== 25 ||
        !tape || !p.best('time') || !p.tape('time',true)) throw Error('Verification data missing after restart')
    const player = new Playback(tape)
    player.seek(tape.end)
    if (!player.accurate) throw Error('Replay read back incorrectly')
    const restored = restoreBreak(p.slots.arcade,'arcade')
    if (!restored?.table || restored.match.tick!==6793 || !restored.match.ball.ride ||
        restored.match.balls.length!==3 || restored.match.score!==1142100) throw Error('Restart changed the suspended round')
    return {score: player.match.score, ticks: tape.end, settings: p.settings.music, best: p.best('time'),
      resumed:restored.match.score, balls:restored.match.balls.length}
  }
  clean()
  const surface = (w, h) => new WebGLRenderTarget(w, h)
  window.check = {app, view, shot, rush, trajectory, testAudio, clean, complete, padCheck, surface, persistence}
}
