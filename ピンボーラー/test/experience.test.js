import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from '../src/three.js'
import {DT, HZ} from '../src/sim/physics.js'
import {FIRE, FOCUS, LEFT, Match, RIGHT} from '../src/sim/match.js'
import {advanceRail, boardRail, makeFrame, RAILS, sampleRail} from '../src/sim/rails.js'
import {Guide} from '../src/sim/guide.js'
import {Pilot} from '../src/sim/pilot.js'
import {Director} from '../src/render/director.js'
import {addImpact, impactSide, tableScores} from '../src/ui/impacts.js'
import {position} from '../src/audio/sound.js'
import {Input, physicalSwitch} from '../src/input.js'
import {DEFAULTS} from '../src/profile.js'
import {guidedPlay} from '../tools/sim/cues.mjs'

function liveInput(m, table = false) {
  const input = Object.assign(Object.create(Input.prototype), {
    app:{match:m, settings:{...DEFAULTS}, view:{director:new Director()}, page:'play', table,
      activity(){}, usePad(){}, unlock(){}},
    down:new Map(), latches:new Map(), padButtons:new Set(), photoKeys:new Set()
  })
  input.release()
  return input
}

test('all flipper bindings share one mapping without changing launch or focus', () => {
  for (const swap of [false,true]) {
    for (const key of ['ArrowLeft','ShiftLeft','KeyA','KeyZ']) {
      assert.equal(physicalSwitch(key,swap), swap ? RIGHT : LEFT)
    }
    for (const key of ['ArrowRight','ShiftRight','KeyD','Slash']) {
      assert.equal(physicalSwitch(key,swap), swap ? LEFT : RIGHT)
    }
    assert.equal(physicalSwitch('Space',swap), FIRE)
    assert.equal(physicalSwitch('KeyC',swap), FOCUS)
    assert.equal(physicalSwitch('KeyV',swap), 0)
  }
})

test('presses follow the rendered sides, holds survive turns, and table controls stay fixed', () => {
  const m = new Match(), input = liveInput(m)
  const {app} = input, {director} = app.view
  const draw = () => director.update(m,app.table,1/60,16/9)
  const press = () => input.press('kArrowLeft','ArrowLeft',false)
  draw()
  assert.equal(input.swapped,false)
  m.launch(.45)
  Object.assign(m.ball,{inLane:false,x:0,z:5,vx:0,vz:-20})
  draw()
  press()
  assert.equal(input.sample(),LEFT)
  m.ball.vz = 20
  draw()
  assert.equal(input.swapped,false) // The camera is still turning.
  for (let i=0; i<30; i++) {
    m.step(input.sample())
    draw()
  }
  const screenX = f => new Vector3(f.x,.5,f.z).project(director.camera).x
  assert.ok(screenX(m.bats[1]) < screenX(m.bats[0]))
  assert.equal(input.sample(),LEFT)
  assert.ok(input.fixed(LEFT))
  input.lift('kArrowLeft')
  press()
  assert.equal(input.sample(),RIGHT)
  assert.ok(!input.fixed(RIGHT))
  input.release()
  app.settings.follow = false
  press()
  assert.equal(input.sample(),LEFT)
  input.release()
  app.settings.follow = true
  app.table = true
  draw()
  assert.ok(screenX(m.bats[0]) < screenX(m.bats[1]))
  press()
  assert.equal(input.sample(),LEFT)
  assert.ok(!input.fixed(LEFT))
})

test('left still hits the leftmost visible bat on oblique and banked multiball returns', () => {
  // One ball looks across the table from the side, the other rides the loop.
  for (const [seed,frame] of [[21,8080],[650,8556]]) {
    const m = new Match({seed}), pilot = new Pilot(seed,.80), input = liveInput(m)
    const {director} = input.app.view
    for (let tick=0; tick<=frame; tick++) {
      m.step(pilot.read(m))
      if (tick % 4 === 0) director.update(m,false,1/60,16/9)
    }
    const [blue,red] = m.bats.map(f => new Vector3(f.x,.5,f.z).project(director.camera))
    assert.ok(m.balls.length > 1 && red.x < blue.x)
    assert.ok([blue,red].every(p => p.toArray().every(v => Math.abs(v) <= 1)))
    input.press('kArrowLeft','ArrowLeft',false)
    assert.equal(input.sample(),RIGHT)
  }
})

test('assisted taps, long holds, individual releases and pausing share the live input path', () => {
  const m = new Match()
  m.launch(.53)
  const input = Object.assign(Object.create(Input.prototype), {
    app:{match:m,settings:{stroke:true}}, down:new Map(), latches:new Map(), padButtons:new Set(), photoKeys:new Set()
  })
  input.release()
  const tick = () => m.step(input.sample())
  input.taps = LEFT | FIRE
  tick()
  assert.equal(m.previous,LEFT|FIRE)
  for (let t = 1; t < 20; t++) {
    if (t === 10) input.down.set('kArrowRight',RIGHT)
    tick()
    assert.equal(m.previous, t >= 10 ? LEFT|RIGHT : LEFT)
  }
  assert.equal(m.bats[0].stroke,1)
  for (let i = 0; i < 36; i++) {
    tick()
    assert.equal(m.previous,RIGHT)
  }
  input.down.clear()
  input.taps = LEFT
  tick()
  assert.equal(m.previous,LEFT)
  input.release()
  tick()
  assert.equal(m.previous,0)
  input.app.settings.stroke = false
  input.taps = LEFT
  tick()
  tick()
  assert.equal(m.previous,0)
  assert.ok(m.bats[0].stroke < .1)
})

test('the opening spiral, gate and first return work with a tap between physics steps in both views', () => {
  for (const fps of [30,60,120,144,240]) for (const delay of [.15,.20,.25,.28]) {
    for (const table of [false,true]) {
      const m = new Match({seed:51, slow:DEFAULTS.slow})
      const guide = new Guide()
      const input = liveInput(m,table)
      // Both edges can land before the next simulation tick in slow motion.
      function tap(code) {
        input.press('k'+code,code,false)
        input.lift('k'+code)
      }
      input.press('kSpace','Space',false)
      let elapsed = 0, chime = 0, cue = 0, rung = false, swung = false
      for (let frame = 1; frame <= fps*6 && !m.stats.strikes; frame++) {
        input.app.view.director.update(m,table,1/fps,16/9)
        if (frame / fps > 1.12) input.lift('kSpace')
        if (!cue && guide.update(m).sides[1].now) cue = frame
        if (chime && !rung && (frame - chime) / fps >= .25) {
          tap('Space')
          rung = true
        }
        if (cue && !swung && (frame - cue) / fps >= delay) {
          tap(table ? 'ArrowRight' : 'ArrowLeft')
          swung = true
        }
        elapsed += 1 / fps
        while (elapsed >= DT / m.rate) {
          elapsed -= DT / m.rate
          m.step(input.sample())
          if (m.events.some(e => e.type === 'chime')) chime = frame
        }
      }
      const label = JSON.stringify({fps,delay,table})
      assert.equal(m.stats.perfect,1,label)
      assert.equal(m.stats.strikes,1,label)
      assert.ok(m.ball.vz < -17,label)
    }
  }
})

test('the guide predicts a strong return including time to react, then a last-chance boost', () => {
  const g = new Guide()
  for (const slow of [false,true]) {
    for (const delay of [.15,.21,.28]) {
      const m = new Match({slow})
      m.launch(1)
      let cue = 0, hit = false
      while (m.phase === 'live' && m.tick < HZ * 6) {
        const state = g.update(m)
        if (!cue && state.sides[1].now) cue = m.time
        m.step(cue && m.time >= cue + delay ? RIGHT : 0)
        if (m.events.some(e => e.type === 'strike')) {
          assert.ok(-m.ball.vz > 17, 'strong cue returned only ' + (-m.ball.vz))
          hit = true
          break
        }
      }
      assert.ok(cue && hit)
    }
  }
  const m = new Match()
  m.launch(1)
  while (m.phase === 'live' && !g.update(m).rescue) m.step()
  assert.ok(m.canBoost && m.ball.z > 13)
  m.step(FIRE)
  assert.equal(m.stats.boosts,1)
  assert.equal(g.update(m).rescue,false)
})

test('forecasting neither moves the real bodies nor consumes randomness', () => {
  const a = new Match({seed:51}), b = new Match({seed:51})
  const pilot = new Pilot(51,.86), g = new Guide()
  for (let i = 0; i < HZ * 34; i++) {
    const bits = pilot.read(a)
    if (i % 4 === 0) g.update(a)
    a.step(bits)
    b.step(bits)
  }
  assert.equal(JSON.stringify(a),JSON.stringify(b))
  assert.equal(a.random(),b.random())
  assert.ok(a.stats.left && a.stats.right && a.stats.rushes && a.stats.jackpots)
})

test('responding only to the visible guides is enough to sustain play', () => {
  for (const fps of [30,60]) {
    const row = guidedPlay(4,.2,fps,true,56)
    assert.ok(row.strikes > 5)
    assert.ok(row.ramps >= 1)
    assert.ok(row.lost < 5)
  }
})

test('the ball camera follows velocity and ignores shell rotation', () => {
  const d = new Director(), m = new Match(), f = new Vector3()
  d.update(m,false,0,16/9)
  d.camera.getWorldDirection(f)
  assert.ok(f.z < -.98)
  m.launch(.45)
  Object.assign(m.ball, {inLane:false,x:0,z:0,vx:31,vz:0})
  for (let i = 0; i < 40; i++) {
    const q = d.camera.quaternion.clone()
    m.ball.rollX += 1.6
    m.ball.rollZ -= .4
    d.update(m,false,1/60,16/9)
    assert.ok(q.angleTo(d.camera.quaternion) < .42)
  }
  d.camera.getWorldDirection(f)
  assert.ok(f.x > .99 && Math.abs(f.z) < .01)
  m.ball.vx = -31
  for (let i = 0; i < 45; i++) {
    const q = d.camera.quaternion.clone()
    d.update(m,false,1/60,16/9)
    assert.ok(q.angleTo(d.camera.quaternion) < .42)
  }
  d.camera.getWorldDirection(f)
  assert.ok(f.x < -.99)
  const c = d.camera
  d.update(m,true,1/60,16/9)
  const eye = c.position.clone(), pose = c.quaternion.clone()
  Object.assign(m.ball,{x:-7,z:-8,vz:18})
  d.update(m,true,1/60,16/9)
  assert.ok(eye.equals(c.position) && pose.equals(c.quaternion))
  d.update(m,false,1/60,16/9)
  assert.ok(Math.abs(c.position.x - m.ball.x) < 1e-6)
})

test('both coils are continuous, banked 3D paths with an orthogonal camera basis', () => {
  for (const rail of RAILS) {
    const frame = makeFrame()
    let inverted = 0, high = 0
    for (let i = 0; i <= 250; i++) {
      sampleRail(rail,rail.length * i / 250,frame)
      for (const v of [frame.forward,frame.up,frame.right]) {
        assert.ok(Math.abs(v.length() - 1) < 1e-7)
      }
      assert.ok(Math.abs(frame.forward.dot(frame.up)) < 1e-7)
      assert.ok(Math.abs(frame.up.dot(frame.right)) < 1e-7)
      inverted = Math.min(inverted,frame.up.y)
      high = Math.max(high,frame.center.y)
    }
    assert.ok(inverted < -.88 && high > 8)
    for (const motion of [0,1,2]) {
      const d = new Director(), m = new Match()
      m.launch(1)
      m.ball.x = rail.x
      boardRail(m.ball,rail.index)
      for (let tick = 0; m.ball.ride && tick < HZ * 7; tick++) {
        d.update(m,false,DT,16/9,motion)
        const eye = d.camera.position
        assert.ok(eye.distanceTo(m.ball.ride.frame.center) < .25)
        assert.ok(d.camera.projectionMatrix.elements.every(Number.isFinite))
        assert.ok(d.camera.matrixWorld.elements.every(Number.isFinite))
        advanceRail(m.ball, DT)
      }
      assert.equal(m.ball.ride,null)
      assert.ok(m.ball.vz > 10 && m.ball.vz < 15 && m.ball.y === .5)
    }
  }
})

test('the table camera frames the launch lane, both loops and the bat tips on tall and wide windows', () => {
  const p = new Vector3(), d = new Director(), m = new Match()
  for (const aspect of [.76, 1, 4/3, 16/9, 21/9]) {
    d.update(m,true,0,aspect)
    const visible = () => {
      p.project(d.camera)
      assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z)) <= 1, p.toArray().join())
    }
    for (const rail of RAILS) for (const frame of rail.frames) {
      p.copy(frame.center)
      visible()
    }
    for (const xyz of [[10.73,.5,14.75],[-4.68,1,13.7],[4.68,1,13.7],[0,.5,17.3],[-16.9,12.24,-1.57]]) {
      p.set(...xyz)
      visible()
    }
    d.update(m,true,0,aspect,1,true)
    p.set(0,0,17.8)
    visible()
    assert.ok((1-p.y)*360 < 654, 'replay timeline covers drain')
  }
})

test('contact labels remember the incoming side, including reversed and lateral shots', () => {
  const e = {type:'bumper',nx:-1,nz:0}
  assert.equal(impactSide(e,{yaw:0}),1)
  assert.equal(impactSide(e,{yaw:Math.PI}),-1)
  const t = {type:'target',nx:0,nz:-1}
  assert.equal(impactSide(t,{yaw:Math.PI/2}),1)
  assert.equal(impactSide(t,{yaw:-Math.PI/2}),-1)
  assert.equal(impactSide({...t,type:'skill'},{yaw:1}),0)
})

test('table scores combine rapid hits but keep the individual feedback for each ball', () => {
  const points = []
  const hit = (id,ball) => Object.freeze({type:'bumper',id,ball,x:182+id*11,y:241+id*3,z:0,points:5280})
  const project = (x,y,z) => ({x,y,z})
  addImpact(points,hit(2,1),-1)
  addImpact(points,hit(1,3),1)
  for (const p of points) p.age = .18
  addImpact(points,hit(2,2),1)
  addImpact(points,hit(0,1),-1)
  const scores = tableScores(points,project,[{x:182,y:224,r:11}],110)
  assert.deepEqual(scores.map(s=>s.text),['+5,280','+10,560','+5,280'])
  assert.ok(scores[0].visibility < .25)
  assert.ok(scores[0].y >= scores[1].y + 22 && scores[1].y >= scores[2].y + 22)
  assert.equal(points.length,4)
  assert.equal(points[0].e.points,5280)
  assert.equal(points[2].side,1)
  for (const p of points) p.age += .38
  addImpact(points,hit(0,1),1)
  assert.equal(points.at(-1).total,5280)
  for (let i = 0; i < 20; i++) addImpact(points,hit(i%3,1),1)
  assert.equal(points.length,9)
})

test('spatial audio follows the screen, including a reversed shot', () => {
  const d = new Director(), m = new Match()
  const right = {x:5,z:0,nx:0,nz:0}
  m.launch(.2)
  Object.assign(m.ball,{inLane:false,x:0,z:0,vx:0,vz:18})
  d.update(m,false,0,16/9)
  assert.ok(position(right,d) < -.85)
  d.update(m,true,0,16/9)
  assert.ok(position(right,d) > .3)
})
