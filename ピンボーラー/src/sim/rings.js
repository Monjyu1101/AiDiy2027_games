import {RAILS, driveHeight} from './rails.js'
import {R} from './table.js'

// The apex of the right coil is shared by a ramp shot and a full launch.
export const GATES = RAILS.map(r => r.frames.reduce((a,b) => a.center.y > b.center.y ? a : b))
export const GOOD = .224
export const PERFECT = .079
export const CHIME = .263

// Signed travel time at the gate, in simulation seconds. Integrate inverse
// speed across this part of the curve. The same window works for a slow
// climb up the loop and a much faster directly launched spiral.
export function crossing(ride) {
  const {index,d,speed} = ride, rail = RAILS[index]
  const top = GATES[index].d
  const inverse = at => 1 / Math.sqrt(Math.max(121, speed*speed - 64 * (driveHeight(rail,at) - R)))
  return (d-top)/6 * (inverse(top) + 4*inverse((top+d)/2) + inverse(d))
}

export function grade(offset) {
  return Math.abs(offset) <= PERFECT ? 2 : Math.abs(offset) <= GOOD ? 1 : 0
}

export function attempt(m, b, pressed) {
  const ride = b.ride
  if (!ride || ride.prize || !m.rings) return
  const offset = crossing(ride)
  if (!ride.chime && offset >= -CHIME) {
    if (offset < 0) m.event('chime', b)
    ride.chime = true
  }
  if (!pressed) return
  const rank = grade(offset)
  if (!rank) return
  ride.prize = rank
  ride.prizeAt = m.time
  m.stats.rings++
  if (rank === 2) m.stats.perfect++
  const event = m.event('ring',b,rank,offset)
  m.award(rank === 2 ? 15000 : 6000,event,false)
  ride.bonus = event.points
}
