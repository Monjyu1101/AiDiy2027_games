import {RAD} from '../math.js'

// Distances are in ball diameters. +X is table-right, +Z is downhill.
// Physics, 3D, shot guides and the HUD read these same dimensions.
export const R = .5
export const DRAIN = 17.3
export const TOP = -18.3
export const EDGE = 9.65
export const OUTER = 11.82
export const SHOOTER = (EDGE + OUTER) * .5
export const START = 14.75
export const GATE = -10.9
export const FLAP_END = GATE - 1.3
export const SIDES = [-1, 1]
export const BAT = {
  x: 4.68, z: 13.7, length: 3.62,
  base: .59, tip: .415, rest: 26.5 * RAD, raised: -29 * RAD,
  rise: .083, fall: .133
}
export const BUMPERS = [
  {x: -3.12, z: -8.55, r: 1.24, color: 0x19deff},
  {x: 0, z: -4.84, r: 1.4, color: 0xffc641},
  {x: 3.12, z: -8.55, r: 1.24, color: 0xff5055}
]
export const LANES = [-2.62, 0, 2.62].map((x, i) => ({
  x, z: -12.76, r: 1.16, color: BUMPERS[i].color
}))
export const RAMPS = SIDES.map(side => ({
  x: side * 5.54, z: -2.8, side, width: 2.82, color: side < 0 ? 0x24e6ff : 0xff7926
}))
export const TARGETS = []
export const WALLS = []
export const POSTS = []

function wall(kind, r, pts, attrs = {}) {
  const item = {kind, r, pts, ...attrs}
  WALLS.push(item)
  return item
}
function post(x, z, r, kind = 'peg') {
  POSTS.push({x, z, r, kind})
}
function arc(x, z, r, from, to, steps = 18) {
  return Array.from({length: steps + 1}, (_, i) => {
    const a = (from + (to - from) * i / steps) * RAD
    return [x + r * Math.cos(a), z + r * Math.sin(a)]
  })
}

// Single continuous guide. The shooter exit flap only blocks re-entry.
wall('rim', .18, [
  [-EDGE, 17], ...arc(-2.25, GATE, 7.4, 180, 270, 24),
  ...arc(OUTER - 7.4, GATE, 7.4, 270, 360, 24), [OUTER, 17]
])
wall('divide', .17, [[EDGE, 17], [EDGE, GATE]])
wall('flap', .08, [[EDGE, GATE], [OUTER, FLAP_END]])
wall('plunger', .16, [[EDGE, 16.5], [OUTER, 16.5]])
for (const x of [-3.93, -1.31, 1.31, 3.93]) {
  wall('lane', .195, [[x, -13.99], [x, -11.78]])
}

for (const side of SIDES) {
  const s = side
  const ramp = RAMPS[s > 0 ? 1 : 0]
  const mouth = Math.abs(ramp.x)
  // The top outside paths can be shot in both directions.
  wall('arc', .19, [
    [s * 7.23, -5.88], [s * 7.23, -10.37],
    ...arc(3.93, -10.37, 3.3, -7, -69, 10).map(([x, z]) => [s * x, z]),
    [s * 3.93, -13.99]
  ], {side})
  wall('ramp', .155, [[s * (mouth - ramp.width / 2), -2.22], [s * 4.39, -4.68],
    [s * 7.23, -5.88], [s * (mouth + ramp.width / 2), -2.22]], {side})
  // Three independently lit stand-up targets along each outside wall.
  for (let i = 0; i < 3; i++) {
    const x = 9.19 - .4 * i, z = -.73 + 1.76 * i
    const pts = [[s * (x + .2), z - .88], [s * (x - .2), z + .88]]
    const id = TARGETS.length
    TARGETS.push(wall('target', .19, pts, {x: s * x, z, side, id}))
  }
  wall('kick', .2, [[s * 8.19, 3.67], [s * EDGE, 4.95]], {side})
  // Side drains, returns, slingshot rubbers and curved inlanes.
  wall('out', .18, [[s * 8.12, 7.64], [s * 8.12, 12.55], [s * 7.6, 15.9],
    [s * 5.25, 17.71]], {side})
  // Continue the guide tangent to the top of the wider flipper hub.
  wall('feed', .22, [[s * 8.12, 10.8], [s * 7.78, 11.63], [s * 7.1, 12.21],
    [s * (BAT.x - .17), BAT.z - .35]], {side})
  wall('return', .22, [[s * 6.25, 6.43], [s * 6.25, 10.77],
    [s * 3.81, 11.18]], {side})
  wall('sling', .23, [[s * 3.81, 11.18], [s * 6.25, 6.43]], {side})
  for (const [x, z] of [[3.81, 11.18], [6.25, 6.43], [6.25, 10.77]]) {
    post(s * x, z, .32, 'rubber')
  }
  post(s * 8.12, 7.64, .3, 'out')
  post(s * 8.02, 6.17, .28, 'peg')
  post(s * (mouth + ramp.width / 2), -2.22, .25, 'ramp')
  post(s * (mouth - ramp.width / 2), -2.22, .25, 'ramp')
}
