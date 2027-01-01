// Stress the unfired table using a continuum of plunger velocities.
import {randomStream} from '../../src/math.js'
import {HZ, moveBall, newBall, newBat} from '../../src/sim/physics.js'
import {SIDES} from '../../src/sim/table.js'

const count = Math.max(1, Math.floor(+process.argv[2] || 2048))
const events = {}, stalls = [], times = []
const outputs = {center: 0, outlane: 0, activeAtLimit: 0}
for (let i = 0; i < count; i++) {
  const speed = 32.1 + 10 * i / count
  const b = newBall(0), marks = new Set()
  const game = {
    tick: 0, random: randomStream(1234 + i), bats: SIDES.map(newBat),
    hit(type, ball, id) { marks.add(type + (id == null ? '' : '/' + id)) }
  }
  b.vz = -speed
  let slow = 0
  for (; game.tick < 60 * HZ && !b.dead; game.tick++) {
    moveBall(b, game)
    slow = b.vx ** 2 + b.vz ** 2 < .25 ? slow + 1 : 0
    if (slow > HZ * 2) break
  }
  if (slow > HZ * 2 || !Number.isFinite(b.x + b.z)) {
    stalls.push({i, speed, x: b.x, z: b.z, seconds: game.tick / HZ})
  } else if (!b.dead) outputs.activeAtLimit++
  else if (Math.abs(b.x) > 5) outputs.outlane++
  else outputs.center++
  for (const name of marks) events[name] = (events[name] || 0) + 1
  times.push(game.tick / HZ)
}
times.sort((a, b) => a - b)
console.log({
  count, outputs, stalls: stalls.length, first: stalls.slice(0, 4), events,
  seconds: [.1, .25, .5, .75, .9].map(p => +times[Math.floor(p * count)].toFixed(2))
})
if (stalls.length || events.gate !== count) process.exitCode = 1
