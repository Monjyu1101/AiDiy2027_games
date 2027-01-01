import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  BOOST_COST, CHARGE_TICKS, FIRE, FOCUS, LEFT, RIGHT, Match, SAVE_SECONDS, STOCK,
  TIME_LIMIT, SKILL_BANDS, launchSpeed
} from '../src/sim/match.js'
import {DT, HZ, MAX_SPEED, collideBalls, limit, newBall} from '../src/sim/physics.js'
import {R, SHOOTER, START} from '../src/sim/table.js'

const during = (m, n, input = 0) => { for (let i = 0; i < n; i++) m.step(input) }
function until(m, predicate, limit = HZ * 30) {
  while (!predicate(m) && limit-- > 0) m.step()
  assert.ok(predicate(m), 'condition missed at tick ' + m.tick + ', phase=' + m.phase)
}
function ball(x, z, vx, vz) {
  const m = new Match({seed: 48})
  m.launch(.3)
  Object.assign(m.ball, {x, z, vx, vz, inLane: false})
  return m
}

test('holding charge is safe and release fires exactly once', () => {
  const m = new Match()
  const types = []
  for (let i = 0; i < CHARGE_TICKS * 2; i++) {
    m.step(FIRE)
    types.push(...m.events.map(e => e.type))
  }
  assert.deepEqual(types, ['draw', 'max'])
  assert.deepEqual([m.ball.x, m.ball.y, m.ball.z], [SHOOTER, R, START])
  assert.equal(m.power, 1)
  assert.equal(m.time, 0)
  m.step(0)
  assert.equal(m.ball.vz, -launchSpeed(1))
  assert.equal(m.protection, SAVE_SECONDS)
  assert.equal(m.phase, 'live')
  assert.equal(m.power, 0)
  assert.equal(m.canBoost, false)
  during(m, 116, FIRE)
  assert.equal(m.stats.launches, 1)
  assert.equal(m.stats.boosts, 0)
  assert.equal(m.ball.ride.index, 2)
  assert.equal(m.score, 3000)
  assert.equal(m.stats.hyper, 1)
  until(m, m => !m.ball.ride)
  assert.ok(m.ball.z > 8 && m.ball.vz > 10 && m.ball.x > 6)
  assert.equal(m.canBoost, true)
})

test('a release anywhere in the green band reaches the indicated physical lane', () => {
  for (const [lane,[low,high]] of SKILL_BANDS.entries()) {
    let tested = 0
    for (let i = Math.max(1, Math.ceil(low * CHARGE_TICKS)); i <= high * CHARGE_TICKS; i++) {
      const m = new Match({seed: i + 210})
      m.skill = lane
      assert.equal(m.aimed,false)
      during(m,i,FIRE)
      assert.ok(m.aimed)
      m.step()
      assert.equal(m.score,0)
      assert.equal(m.aimed,false)
      until(m,() => m.events.some(e => e.type === 'lane'),HZ * 4)
      assert.equal(m.events.find(e => e.type === 'lane').id,lane)
      assert.equal(m.stats.skill,1)
      tested++
    }
    assert.ok(tested > 30)
  }
})

test('every available release tick leaves the shooter, only max uses the sky rail', () => {
  let previous = 0
  for (let ticks = 1; ticks <= CHARGE_TICKS; ticks++) {
    const m = new Match({seed: ticks})
    during(m, ticks, FIRE)
    m.step(0)
    assert.ok(-m.ball.vz > previous)
    previous = -m.ball.vz
    until(m, m => !m.ball.inLane, HZ * 3)
    if (ticks === CHARGE_TICKS) assert.equal(m.ball.ride.index, 2)
    else {
      assert.equal(m.ball.ride, null)
      assert.ok(m.ball.z < -12.5)
      assert.ok(m.skillArmed)
    }
  }
})

test('opposing flippers give mirrored return impulses and do not repeat while held', () => {
  const l = ball(-2.42, 13.15, 1, 12)
  const r = ball(2.42, 13.15, -1, 12)
  for (let i = 0; i < 32; i++) {
    l.step(LEFT)
    r.step(RIGHT)
    assert.ok(Math.abs(l.ball.x + r.ball.x) < 1e-9)
    assert.ok(Math.abs(l.ball.vz - r.ball.vz) < 1e-9)
  }
  assert.equal(l.stats.strikes, 1)
  assert.equal(r.stats.strikes, 1)
  assert.ok(l.ball.vz < -18)
  assert.equal(l.bats[0].stroke, 1)
  during(l, 45)
  assert.equal(l.bats[0].stroke, 0)
  assert.equal(l.bats[1].stroke, 0)
})

test('a boost gives one directed impulse per charge, unavailable beyond the gate', () => {
  const m = ball(0, 13.88, 0, 16)
  const z = m.ball.z
  m.step(LEFT | FIRE)
  assert.ok(m.ball.vx < 0 && m.ball.vz < -30)
  assert.ok(z - m.ball.z < 37.51 * DT)
  assert.equal(m.energy, 0)
  m.refill(50)
  assert.equal(m.energy, BOOST_COST)
  during(m, 3, LEFT | FIRE)
  assert.equal(m.stats.boosts, 1)
  m.step()
  m.step(RIGHT | FIRE)
  assert.equal(m.stats.boosts, 2)
  assert.ok(m.ball.vx > 0)
  assert.equal(ball(0, 16, 0, 3).canBoost, false)
  assert.equal(ball(8.7, 13.2, 0, 4).canBoost, false)
})

test('three different stars trigger exactly two delayed spawns and exit on one survivor', () => {
  const m = new Match({seed: 0xdeadbeef})
  m.launch(1)
  for (const id of [0,0,1,0]) m.hit('bumper', m.ball, id)
  assert.equal(m.rush, false)
  m.hit('bumper', m.ball, 2)
  m.hit('bumper', m.ball, 1)
  assert.equal(m.rush, true)
  assert.equal(m.spawn.length, 2)
  assert.equal(m.stats.rushes, 1)
  during(m, 69)
  assert.equal(m.balls.length, 1)
  m.step()
  assert.equal(m.balls.length, 2)
  during(m, 99)
  assert.equal(m.balls.length, 3)
  assert.equal(m.spawn.length, 0)
  const first = m.focus
  m.step(FOCUS)
  const next = m.focus
  assert.notEqual(next, first)
  m.step(FOCUS)
  assert.equal(m.focus, next)
  const score = m.score
  m.hit('rail', m.ball, 0)
  assert.equal(m.stats.jackpots, 1)
  assert.ok(m.score - score >= 50000)
  m.ball.dead = true
  m.resolveLoss()
  assert.equal(m.balls.length, 2)
  assert.ok(m.rush && m.focus !== next)
  m.ball.dead = true
  m.resolveLoss()
  assert.equal(m.balls.length, 1)
  assert.equal(m.rush, false)
  assert.equal(m.lamps, 0)
  assert.equal(m.stats.lost, 0)
  assert.equal(m.reserve, STOCK - 1)
})

test('loss during the spawn countdown does not leave an empty active table', () => {
  const m = new Match({seed: 1})
  m.launch(.31)
  for (const id of [0,1,2]) m.star(m.ball,id)
  m.ball.dead = true
  m.resolveLoss()
  assert.equal(m.balls.length, 1)
  assert.equal(m.spawn.length, 1)
  assert.ok(m.rush && m.ball.id === m.focus)
  during(m, 175)
  assert.equal(m.balls.length, 2)
  assert.equal(m.spawn.length, 0)
  assert.equal(m.stats.lost, 0)
})

test('bank, lane, skill, combo and multiplier rules', () => {
  const m = new Match()
  m.launch(.25)
  const b = m.ball
  m.hit('lane', b, m.skill)
  assert.equal(m.stats.skill, 1)
  assert.equal(m.score, 5650)
  m.hit('lane', b, m.skill)
  assert.equal(m.stats.skill, 1)
  m.hit('lane', b, 0)
  m.hit('lane', b, 2)
  assert.equal(m.level, 2)
  assert.equal(m.lanes, 0)
  for (let i = 0; i < 5; i++) for (const j of [0,1,2]) m.hit('lane', b, j)
  assert.equal(m.level, 5)
  const score = m.score
  m.hit('target', b, 4)
  assert.equal(m.score - score, 5720)
  m.energy = 0
  for (const i of [0,1,2]) m.hit('target', b, i)
  assert.equal(m.targets, 16)
  assert.equal(m.energy, BOOST_COST)
  assert.equal(m.stats.banks, 1)
  m.tick = m.chainUntil + 1
  m.hit('target', b, 3)
  assert.equal(m.combo, 1)
})

test('ball save is one automatic re-launch, then the stock decreases exactly once', () => {
  const m = new Match({seed: 4})
  m.launch(1)
  const id = m.ball.id
  until(m, m => m.phase === 'drain')
  assert.equal(m.saved, true)
  assert.equal(m.stats.saves, 1)
  assert.equal(m.stats.lost, 0)
  until(m, m => m.phase === 'live')
  assert.ok(m.ball.id > id)
  assert.equal(m.protection, 0)
  assert.equal(m.number, 1)
  assert.equal(m.stats.launches, 2)
  m.ball.dead = true
  m.resolveLoss()
  assert.equal(m.saved, false)
  until(m, m => m.phase === 'ready')
  assert.equal(m.number, 2)
  assert.equal(m.reserve, 1)
  assert.equal(m.stats.lost, 1)
  m.step(FIRE)
  m.step()
  assert.equal(m.protection, SAVE_SECONDS)
})

test('time challenge waits for launch, includes assist time, ends exactly at two minutes', () => {
  const m = new Match({mode: 'time', seed: 496})
  during(m, HZ * 4, FIRE)
  assert.equal(m.remaining, TIME_LIMIT)
  m.step()
  assert.equal(m.protection, 0)
  until(m, m => m.phase === 'over', HZ * TIME_LIMIT + 1)
  assert.equal(m.time, 120)
  assert.equal(m.remaining, 0)
  assert.ok(m.tick < (TIME_LIMIT + 4) * HZ)
  assert.equal(m.events.at(-1).type, 'finish')
  const tick = m.tick
  during(m, 6, LEFT | RIGHT | FIRE)
  assert.equal(m.tick, tick)
  assert.equal(m.events.length, 0)
})

test('practice supplies new balls without using arcade stock', () => {
  const m = new Match({mode: 'practice'})
  for (let i = 0; i < 7; i++) {
    m.launch(.32)
    m.saveUntil = 0
    m.ball.dead = true
    m.resolveLoss()
    until(m, m => m.phase === 'ready')
  }
  assert.equal(m.number, 8)
  assert.equal(m.reserve, 2)
  assert.equal(m.stats.lost, 7)
})

test('the anti-stall kick cannot disturb a ball deliberately cradled by a held bat', () => {
  const m = ball(-3.25,12,0,0)
  m.bats[0].held = true
  for (let i = 0; i < HZ * 4; i++) m.recover(m.ball)
  assert.equal(m.stats.recoveries, 0)
  m.bats[0].held = false
  for (let i = 0; i < HZ * 3; i++) m.recover(m.ball)
  assert.equal(m.stats.recoveries, 1)
  assert.ok(m.ball.vz < 0 && m.ball.vx > 0)
  assert.equal(m.score, 0)
})

test('equal-mass impacts separate the spheres, conserve momentum and cap speed', () => {
  const m = new Match()
  const a = newBall(1, -.38, 1), b = newBall(2, .38, 1)
  a.vx = 23
  b.vx = -6
  collideBalls(a,b,m)
  assert.ok(b.x - a.x >= R * 2)
  assert.ok(a.vx < 0 && b.vx > 20)
  assert.ok(Math.abs(a.vx + b.vx - 17) < 1e-9)
  assert.equal(m.events.at(-1).type, 'steel')
  a.vx = -120
  a.vz = 30
  limit(a)
  assert.ok(Math.abs(Math.hypot(a.vx,a.vz) - MAX_SPEED) < 1e-9)
  a.x = b.x
  a.z = b.z
  collideBalls(a,b,m)
  assert.ok(Number.isFinite(a.x + b.x + a.vx + b.vx))
})
