import {Match} from '../../src/sim/match.js'
import {Pilot} from '../../src/sim/pilot.js'
import {HZ} from '../../src/sim/physics.js'

const count = Math.floor(+process.argv[2] || 50)
const skills = process.argv.slice(3).map(Number)
if (!skills.length) skills.push(0, .5, 1)

function simulate(seed, skill) {
  const game = new Match({seed})
  const player = new Pilot(seed, skill)
  if (seed % 3) player.draw = 35 + seed % 174
  let limit = 0
  while (game.phase !== 'over' && game.tick < 240 * HZ) {
    game.step(player.read(game))
    for (const b of game.balls) {
      if (!Number.isFinite(b.x + b.y + b.z + b.vx + b.vy + b.vz) ||
          (!b.ride && (b.x > 12 || b.x < -10 || b.z < -18.4 || b.z > 17.31))) {
        throw Error('Ball left table at seed ' + seed + ', tick ' + game.tick)
      }
    }
    if (game.balls.length > 3) throw Error('Too many balls')
    if (game.balls.length && !game.balls.includes(game.ball)) throw Error('Lost focus')
    if (game.phase === 'ready' && ++limit > 12 * HZ) throw Error('Stuck on launch')
    if (game.phase !== 'ready') limit = 0
  }
  return {
    capped: Number(game.phase !== 'over'), time: game.time, score: game.score, ...game.stats
  }
}
for (const skill of skills) {
  const data = Array.from({length: count}, (_, i) => simulate(i + 1, skill))
  const mean = {}, med = {}
  for (const key of Object.keys(data[0])) {
    const sorted = data.map(d => d[key]).sort((a, b) => a - b)
    mean[key] = +(sorted.reduce((sum, n) => sum + n, 0) / count).toFixed(2)
    med[key] = +sorted[Math.floor(count / 2)].toFixed(1)
  }
  console.log({count, skill, mean, med})
}
