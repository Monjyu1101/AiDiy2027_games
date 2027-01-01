import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from '../src/three.js'
import {Wake} from '../src/render/wake.js'
import {CHARGE_TICKS,Match,LEFT,FIRE} from '../src/sim/match.js'
import {Pilot} from '../src/sim/pilot.js'
import {Guide} from '../src/sim/guide.js'
import {gateBox} from '../src/ui/gate.js'
import {copyMatch} from '../src/sim/replay.js'

test('launch rings move past the ball and respect reduced motion and light', () => {
  const m = new Match(), wake = new Wake({scene:new Scene()})
  const visible = (soft = false,motion = 1) => {
    wake.update(m,false,soft,motion,false)
    return wake.mesh.visible
  }
  assert.ok(!visible())
  for (let i=0;i<CHARGE_TICKS;i++) m.step(FIRE)
  assert.ok(visible())
  assert.ok(!visible(true))
  assert.ok(!visible(false,0))
  assert.equal(wake.u.warm.value,1)
  m.step()
  for (let i=0;i<34;i++) m.step()
  assert.ok(visible())
  assert.ok(wake.u.distanceRun.value>5)
  for (let i=0;i<91;i++) m.step()
  assert.ok(!visible())
})

test('boost rings follow the physical velocity and stop at the first bounce', () => {
  const m = new Match({seed:51}), pilot = new Pilot(51,.86)
  const wake = new Wake({scene:new Scene()})
  while (m.tick<4500 && !m.ball.boostLine) m.step(pilot.read(m))
  const line = m.ball.boostLine
  assert.ok(line)
  const snapshot = copyMatch(m)
  assert.notEqual(snapshot.ball.boostLine,line)
  assert.deepEqual(snapshot.ball.boostLine,line)
  for(let i=0;i<30;i++) m.step(LEFT)
  wake.update(m,true,false,1,false)
  assert.ok(wake.mesh.visible)
  const direction = new Vector3(0,0,-1).applyQuaternion(wake.mesh.quaternion)
  assert.ok(Math.abs(direction.x-line.dx)<1e-6 && Math.abs(direction.z-line.dz)<1e-6)
  m.hit('wall',m.ball,0)
  wake.update(m,true,false,1,false)
  assert.ok(!wake.mesh.visible)
  assert.equal(snapshot.ball.boostLine.tick,snapshot.tick)
})

test('gate controls leave space for a second ball reaching the flippers', () => {
  for (let w=1070;w<=2460;w++) {
    const gate = gateBox(true,w,720,true)
    const left = Math.max(83,w*.5-397)-50
    assert.ok(gate.x+gate.width/2<left || gate.y+gate.height/2<720-159-52)
  }
  const m = new Match({seed:51}), pilot = new Pilot(51,.86), guide = new Guide()
  for (let i=0;i<6793;i++) m.step(pilot.read(m))
  assert.ok(m.ball.ride && m.balls.length===3)
  for (const side of guide.update(m).sides) {
    assert.ok(side.now && side.urgency === 1)
    assert.ok(m.balls.some(b => b.id===side.target && b.id!==m.focus))
  }
  for (const side of guide.update(new Match()).sides) {
    assert.equal(side.target,null)
    assert.equal(side.urgency,0)
  }
})
