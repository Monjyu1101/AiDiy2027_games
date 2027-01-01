import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match, LEFT, RIGHT, FIRE} from '../src/sim/match.js'
import {Practice, RUSH_SEED} from '../src/sim/practice.js'
import {copyMatch} from '../src/sim/replay.js'
import {BoostAim} from '../src/sim/aim.js'

function verify(m, aim) {
  const frozen = JSON.stringify(m), next = m.random.copy()()
  aim.update(m)
  assert.equal(JSON.stringify(m),frozen)
  assert.equal(m.random.copy()(),next)
  const other = copyMatch(m)
  const bits = (m.previous & (LEFT|RIGHT)) | FIRE
  const ball = other.ball
  for (let i=0; i<aim.ticks; i++) other.step(bits)
  const point = aim.path[aim.count-1]
  assert.ok(aim.count>1 && aim.count<=aim.path.length)
  assert.equal(point.x,ball.x)
  assert.equal(point.y,ball.y)
  assert.equal(point.z,ball.z)
  if (aim.hit) assert.ok(other.events.some(e=>e.type===aim.hit))
  if (aim.rail>=0) assert.equal(ball.ride?.index,aim.rail)
}

test('boost sight ends on the actual obstacle, or on the first rail frame', () => {
  const aim = new BoostAim()
  for (const side of [LEFT,RIGHT]) {
    const m = new Match({mode:'practice',seed:18})
    new Practice('rescue').setup(m)
    for (let i=0; i<36; i++) m.step(side)
    verify(m,aim)
    assert.ok(aim.hit==='wall' || aim.hit==='post')
    assert.equal(aim.rail,-1)
    for (let i=36; i<120; i++) m.step(side)
    verify(m,aim)
    assert.equal(aim.rail,side===LEFT ? 0 : 1)
    assert.equal(aim.hit,'rail')
    m.step(side|FIRE)
    aim.update(m)
    assert.equal(aim.count,0)
  }
})

test('aim stays off while idle and allows an automatic rescue suggestion', () => {
  const aim = new BoostAim()
  const m = new Match({mode:'practice'})
  aim.update(m,true)
  assert.equal(aim.count,0)
  new Practice('rescue').setup(m)
  for (let i=0;i<120;i++) m.step()
  aim.update(m)
  assert.equal(aim.count,0)
  aim.update(m,true)
  assert.equal(aim.rail,1)
  m.energy = 4
  aim.update(m,true)
  assert.equal(aim.count,0)
})

test('forecast also stops at a second ball crossing the predicted line', () => {
  const aim = new BoostAim()
  const m = new Match({mode:'practice',seed:RUSH_SEED})
  new Practice('rescue').setup(m)
  for (let i=0; i<100; i++) m.step(LEFT)
  const target = copyMatch(m)
  for (let i=0;i<22;i++) target.step(LEFT|FIRE)
  m.rush = true
  m.addBall(-1)
  Object.assign(m.balls[1],{x:target.ball.x,z:target.ball.z,vx:0,vz:0})
  verify(m,aim)
  assert.equal(aim.hit,'steel')
  assert.equal(aim.rail,-1)
})
