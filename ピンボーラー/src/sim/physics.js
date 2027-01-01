import {clamp, mix, saturate} from '../math.js'
import {BAT, BUMPERS, DRAIN, FLAP_END, LANES, POSTS, R, RAMPS, SHOOTER, START, WALLS} from './table.js'
import {advanceRail, boardRail, SKY_START, wireContact} from './rails.js'

export const HZ = 240
export const DT = 1 / HZ
export const MAX_SPEED = 54
export const GRAVITY = 13.8
const DRAG = .078
const BAT_TAPER = (BAT.base - BAT.tip) / BAT.length
const TAPER_SLOPE = BAT_TAPER / Math.sqrt(1 - BAT_TAPER ** 2)

export function newBall(id, x = SHOOTER, z = START) {
  return {
    id, x, y: R, z, vx: 0, vy: 0, vz: 0, spin: 0, rollX: 0, rollZ: 0,
    inLane: x === SHOOTER, hyper: false, ride: null, lastLane: -1, lastX: x, lastZ: z,
    slow: 0, stuck: 0, life: 0, dead: false, contact: new Float64Array(tags + 3)
  }
}

export function newBat(side) {
  return {
    x: side * BAT.x, z: BAT.z, side, a: BAT.rest, w: 0,
    dx: -side * Math.cos(BAT.rest), dz: Math.sin(BAT.rest), held: false, stroke: 0
  }
}

export function moveBat(f, held) {
  const previous = f.a
  f.held = !!held
  f.stroke = saturate(f.stroke + (held ? DT / BAT.rise : -DT / BAT.fall))
  const u = f.stroke
  // A solenoid is fastest in the middle of its stroke.
  f.a = mix(BAT.rest, BAT.raised, u - .048 * Math.sin(u * 2 * Math.PI))
  f.w = -f.side * (f.a - previous) / DT
  f.dx = -f.side * Math.cos(f.a)
  f.dz = Math.sin(f.a)
}

export function batDistance(f, x, z) {
  const rx = x - f.x, rz = z - f.z
  const along = rx * f.dx + rz * f.dz
  const offset = Math.abs(rx * f.dz - rz * f.dx)
  return clamp(along - offset * TAPER_SLOPE, 0, BAT.length)
}

// All static contacts are capsules. The grid stores every cell a ball center
// can occupy while touching a given capsule, including both round end caps.
const CELL = 2.4, NX = 14, NZ = 20
const grid = Array.from({length: NX * NZ}, () => [])
const col = x => Math.floor((x + 15) / CELL)
const row = z => Math.floor((z + 22) / CELL)
let tags = 0
function put(shape, kind, id, a, b, tag) {
  const x = a[0], z = a[1], dx = b[0] - x, dz = b[1] - z
  const r = shape.r + R
  const item = {x, z, dx, dz, inv: dx || dz ? 1 / (dx * dx + dz * dz) : 0, r, kind, id, tag}
  const hi = col(Math.max(x, b[0]) + r), bottom = row(Math.max(z, b[1]) + r)
  for (let j = row(Math.min(z, b[1]) - r); j <= bottom; j++) {
    for (let i = col(Math.min(x, b[0]) - r); i <= hi; i++) grid[i + NX * j].push(item)
  }
}
for (const w of WALLS) {
  const tag = tags++
  for (let i = 1; i < w.pts.length; i++) {
    put(w, w.kind, w.id ?? w.side ?? 0, w.pts[i - 1], w.pts[i], tag)
  }
}
for (const [items, kind] of [[POSTS, 'post'], [BUMPERS, 'bumper']]) {
  items.forEach((p, i) => put(p, kind, i, [p.x, p.z], [p.x, p.z], tags++))
}

function friction(ball, nx, nz, tx, tz, amount, normal) {
  const slip = -tx * nz + tz * nx - ball.spin
  const force = clamp(amount * slip, -normal * .15, normal * .15)
  ball.vx += force * nz
  ball.vz -= force * nx
  ball.spin += force * 2.3
}

function obstacles(ball, game) {
  let corrected = false
  const items = grid[col(ball.x) + NX * row(ball.z)]
  if (!items) return false
  for (const w of items) {
    if (w.kind === 'flap' && ball.inLane) continue
    const ax = ball.x - w.x, az = ball.z - w.z
    const t = saturate((ax * w.dx + az * w.dz) * w.inv)
    const rx = ax - w.dx * t, rz = az - w.dz * t
    const d2 = rx * rx + rz * rz
    if (d2 >= w.r * w.r) continue
    const d = Math.sqrt(d2)
    const nx = d > 1e-8 ? rx / d : 0, nz = d > 1e-8 ? rz / d : -1
    ball.x += nx * (w.r - d + .00001)
    ball.z += nz * (w.r - d + .00001)
    corrected = true
    const vn = nx * ball.vx + nz * ball.vz
    if (vn >= 0) continue
    const ready = game.tick >= ball.contact[w.tag]
    let bounce = .7, kick = 0, rubber = .065, cooldown = .06
    let sound = 'wall', active = false
    switch (w.kind) {
      case 'bumper':
        if (ready) {
          kick = Math.max(21.2 + game.random() * 3.5, 12 - vn * .65)
          const scatter = (game.random() - .5) * 4.6
          ball.vx -= scatter * nz
          ball.vz += scatter * nx
          cooldown = .087
          active = true
          sound = 'bumper'
        }
        break
      case 'sling':
      case 'kick':
        if (ready && -vn > .6) {
          kick = Math.max(w.kind === 'sling' ? 16.5 : 12, 7 - vn * .62) + game.random() * 4
          // Variation in which part of the rubber fires breaks mirror-symmetric
          // repeating shots between the two kickers.
          const slide = (game.random() - .5) * 6.8
          ball.vx -= slide * nz
          ball.vz += slide * nx
          active = true
          sound = 'sling'
          cooldown = .12
        }
        break
      case 'target':
        if (ready && -vn > .8) {
          sound = 'target'
          kick = 9.5
          active = true
          cooldown = .13
        }
        break
      case 'post': bounce = .85; rubber = .105; sound = 'post'; break
      case 'rim':
      case 'arc': bounce = .47; rubber = .012; break
      case 'feed':
      case 'out':
      case 'lane':
      case 'return': bounce = .37; rubber = .026; break
    }
    const impulse = Math.max(kick, -vn * (vn < -.9 ? bounce : 0)) - vn
    friction(ball, nx, nz, ball.vx, ball.vz, rubber, impulse)
    ball.vx += impulse * nx
    ball.vz += impulse * nz
    if (ready && (active || vn < -2.95)) {
      ball.contact[w.tag] = game.tick + Math.round(cooldown * HZ)
      game.hit(sound, ball, w.id, -vn, nx, nz)
    }
  }
  return corrected
}

function batContact(ball, f, game) {
  const l = batDistance(f, ball.x, ball.z)
  const rx = ball.x - f.x - f.dx * l, rz = ball.z - f.z - f.dz * l
  const r = BAT.base - l * BAT_TAPER + R
  const d2 = rx * rx + rz * rz
  if (d2 >= r * r) return false
  const d = Math.sqrt(d2)
  const nx = d > .000001 ? rx / d : 0, nz = d > .000001 ? rz / d : -1
  ball.x += nx * (r - d + .00001)
  ball.z += nz * (r - d + .00001)
  // Relative velocity at the actual contact, including the rubber surface.
  const vx = ball.vx + f.w * (ball.z - nz * R - f.z)
  const vz = ball.vz - f.w * (ball.x - nx * R - f.x)
  const vn = nx * vx + nz * vz
  if (vn >= 0) return true
  const powered = f.held && Math.abs(f.w) > .01 && nz < -.05
  const restitution = vn < -1 ? powered ? .56 : .38 : 0
  const impulse = -(1 + restitution) * vn
  friction(ball, nx, nz, vx, vz, powered ? .165 : .108, impulse)
  ball.vx += impulse * nx
  ball.vz += impulse * nz
  const tag = tags + (f.side > 0 ? 1 : 0)
  if (game.tick >= ball.contact[tag] && vn < -2.35) {
    ball.contact[tag] = game.tick + (powered ? 25 : 10)
    game.hit(powered ? 'strike' : 'rubber', ball, f.side, -vn, nx, nz)
  }
  return true
}

export function limit(ball) {
  const speed2 = ball.vx ** 2 + ball.vz ** 2
  if (speed2 > MAX_SPEED ** 2) {
    const factor = MAX_SPEED / Math.sqrt(speed2)
    ball.vx *= factor
    ball.vz *= factor
  }
}

function switches(b, game) {
  if (b.hyper && b.inLane && b.z <= SKY_START) {
    boardRail(b, 2)
    game.hit('rail', b, 2)
    return
  }
  if (b.z < FLAP_END - .61 && b.inLane) {
    b.inLane = false
    game.hit('gate', b)
  }
  if (b.z < -11.5 && b.z > -14.1) {
    for (const [id, lane] of LANES.entries()) {
      if (Math.abs(lane.x - b.x) > 1.03 || (b.z - lane.z) * (b.lastZ - lane.z) > 0) continue
      if (b.lastLane !== id) game.hit('lane', b, id)
      b.lastLane = id
      break
    }
  } else b.lastLane = -1
  if (b.z > -3.25 && b.z < -2.4 && b.vz < -1) {
    const id = b.x < 0 ? 0 : 1
    const ramp = RAMPS[id]
    if (Math.abs(b.x - ramp.x) < .9 && b.z <= ramp.z && b.lastZ > ramp.z) {
      boardRail(b, id)
      game.hit('rail', b, id)
    }
  }
}

export function moveBall(b, game) {
  b.life++
  b.lastX = b.x
  b.lastZ = b.z
  if (b.ride) {
    const id = b.ride.index
    if (advanceRail(b, DT)) game.hit('exit', b, id)
  } else {
    b.vx *= 1 - DRAG * DT
    b.vz += (GRAVITY - DRAG * b.vz) * DT
    b.spin *= 1 - DT * 2.5
    b.x += b.vx * DT
    b.z += b.vz * DT
    for (let i = 0; i < 3; i++) {
      let touched = obstacles(b, game)
      if (b.z > 10 && Math.abs(b.x) < 6.2) {
        for (const bat of game.bats) if (batContact(b, bat, game)) touched = true
      }
      if (!touched) break
    }
    limit(b)
    switches(b, game)
  }
  b.rollX += (b.z - b.lastZ) / R
  b.rollZ -= (b.x - b.lastX) / R
  if (b.z > DRAIN && !b.ride) b.dead = true
}

// At either end of a ramp the free ball is in a narrow feed. Moving it
// laterally can force it through an outlane wall. Resolve the actual sphere
// contact along the lane instead. The descending guide acts as a moving stop.
function feedContact(rail,free,game) {
  const dx = free.x-rail.x, dy = free.y-rail.y
  const side = free.z < rail.z ? -1 : 1
  const gap = Math.sqrt(Math.max(0,4*R*R-dx*dx-dy*dy))
  free.z = rail.z + side*(gap+.0001)
  const closing = side*(rail.vz-free.vz)
  if (closing <= 0) return
  free.vz += 1.13*side*closing
  limit(free)
  if (closing > 3) game.hit('steel',free,rail.id,closing,0,side)
}

export function collideBalls(a, b, game) {
  if (a.dead || b.dead) return false
  const rx = a.x - b.x, rz = a.z - b.z
  const d2 = rx * rx + rz * rz
  if (d2 >= 4 * R * R) return false
  if (a.ride || b.ride) {
    if (!game.railContacts || d2 + (a.y-b.y)**2 >= 4*R*R) return false
    if (a.ride && b.ride) wireContact(a,b,game)
    else if (a.ride) feedContact(a,b,game)
    else feedContact(b,a,game)
    return true
  }
  const d = Math.sqrt(d2)
  const nx = d > .000001 ? rx / d : 1, nz = d > .000001 ? rz / d : 0
  const shift = R - d / 2 + .00001
  a.x += nx * shift
  a.z += nz * shift
  b.x -= nx * shift
  b.z -= nz * shift
  const vn = nx * (a.vx - b.vx) + nz * (a.vz - b.vz)
  if (vn >= 0) return true
  const impulse = -.96 * vn
  a.vx += nx * impulse
  a.vz += nz * impulse
  b.vx -= nx * impulse
  b.vz -= nz * impulse
  limit(a)
  limit(b)
  if (vn < -3) game.hit('steel', a, b.id, -vn, nx, nz)
  return true
}
