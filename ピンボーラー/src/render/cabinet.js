import {BUMPERS, EDGE, FLAP_END, GATE, LANES, OUTER, POSTS, SHOOTER, SIDES, START, WALLS} from '../sim/table.js'
import {flipper} from './flipper.js'
import {Batch, black, blue, brass, bronze, dark, finish, ivory, light, steel} from './batch.js'
import {BOOST, BURST, CHASE, CORE, DRAW, EJECT, HYPER, LANE, LED, LOOP, POP, RETAIN, RIM, SAVE, SLING} from './signals.js'
import {bumperTrim, insert, target} from './hardware.js'
import {CYAN, GOLD, RED} from './deck.js'
import {TAU} from '../math.js'
import {bearing, gantry, spin} from './launcher.js'

const navy = finish(0x182145, .29, .36)
const carbon = finish(0x121729, .28, .48)
const band = finish(0xed321c, .04, .33)
const teal = finish(0x1368b5, .19, .37)
const amber = finish(0xd94819, .2, .39)
const tint = s => s < 0 ? CYAN : RED
const at = (p, h) => [p[0], h, p[1]]
const stroke = (b, pts, h, r, m, n = 7) => b.pipe(pts.map(p => at(p, h)), r, m, n)

function frame(b, glow) {
  b.box([1, -1.12, -1.275], [24.13, 2.13, 37.09], carbon)
  b.box([1, -1.912, 18.27], [24.13, .541, 2.13], black)
  for (const side of SIDES) {
    const x = 1 + side * 11.57
    const paint = tint(side)
    b.box([x, -.29, -.25], [1.04, 2.56, 39.1], dark)
    b.box([x, .88, -.25], [1.15, .3, 39.37], steel)
    b.box([x, 1.01, -.25], [.94, .18, 39.3], black)
    for (const k of SIDES) {
      b.box([x + k * .41, 1.1, -.25], [.058, .045, 39.3], brass)
    }
    for (let i = 0; i < 19; i++) {
      const z = -18.28 + i * 2
      const ch = LED + (7 - i % 8)
      b.box([x, 1.11, z], [.62, .042, 1.86], carbon)
      b.box([x, 1.14, z], [.29, .051, 1.41], light(paint, ch))
      b.box([x + .39 * side, -.37, z], [.35, .23, 1.8], light(paint, ch))
      if (i % 2 === 0) b.screw(x, 1.148, z + .84, .12)
    }
    // Deep return gutters on the apron and fitted angular corner guards.
    const p = side < 0 ? [[-10.6, -19.48], [-2.2, -19.48], [-2.2, -18.65],
      [-5.9, -17.93], [-8.37, -15.97], [-9.85, -13.07], [-10.6, -11.65]]
      : [[12.6, -19.48], [4.4, -19.48], [4.4, -18.65], [8.1, -17.93],
        [10.51, -15.96], [11.98, -13.07], [12.6, -11.65]]
    b.slab(p, .02, .91, navy, .04)
    const px = side < 0 ? -9 : 11.12
    for (let i = 0; i < 6; i++) {
      b.box([px - side * .17 * i, .94, -16.34 - i * .39], [1.33 + i * .32, .04, .22], black)
      b.box([px - side * .17 * i, .978, -16.29 - i * .39], [1.28 + i * .31, .025, .038], light(paint, LED + i))
    }
    for (const z of [-18.77, -15.3]) b.screw(px + side * .54, .953, z, .13)
    // The ball can roll behind a raised flipper. Put the apron under
    // the glass, with only a shallow light strip on the surface. Set
    // back the lip one radius past the sensor for the entire drain.
    stroke(b, [[2.55,17.8],[5.38,15.82],[7.08,14.02],[7.52,12.99]]
      .map(([x,z])=>[side*x,z]), -.042, .061, light(paint, RIM))
    b.box([side * 4.9, -.46, 18.61], [5.84, 2.41, 1.52], carbon)
    b.box([side * 10.2, -.46, 18.61], [1.23, 2.41, 1.52], carbon)
    b.box([side * 8.71, .328, 18.89], [1.84, .95, .91], carbon)
    b.box([side * 8.71, .718, 17.98], [1.92, .218, .173], steel)
    b.box([side * 8.71, .733, 17.872], [1.55, .08, .067], light(RED, EJECT, 1.35))
    for (let j = 0; j < 3; j++) {
      const x = side * 8.71, z = 15.76 + j * .51
      stroke(b, [[x - .52, z], [x, z + .31], [x + .52, z]], -.015, .034, light(RED, LED + j, 1.19))
    }
    b.box([side * 6.38, .75, 18.63], [8.79, .11, 1.56], steel)
    b.box([side * 6.38, .84, 18.67], [8.75, .095, 1.42], dark)
    for (let j = 0; j < 10; j++) {
      b.box([side * (2.52 + j * .81), .92, 18.48], [.64, .08, .3], light(paint, LED + j % 8))
    }
  }
  b.box([1, -.16, -19.2], [24, 2.02, 1.24], dark)
  b.box([1, .89, -19.18], [24.03, .21, 1.31], steel)
  b.box([1, 1, -19.13], [23.02, .18, .96], carbon)
  trough(b, glow)
  insert(b,0,13.36,.46,0x39ff9c,SAVE,steel)
  glow.add([0, .24, 13.36], 1.62, 0x31ff9c, SAVE, .52)
}

function trough(b, glow) {
  const mint = 0x49ffb3
  const roller = finish(0x344266, .69, .68)
  b.box([0, .009, 16.547], [4.04, .028, 1.53], carbon)
  b.box([0, -.45, 18.961], [4.11, 2.35, .74], bronze)
  b.box([0, .646, 18.894], [4.12, .126, .916], steel)
  b.box([0, .743, 18.92], [3.86, .106, .78], black)
  b.box([0, .79, 18.72], [3.68, .061, .23], light(RED, EJECT, 1.26))
  b.box([0, .79, 19.08], [3.68, .061, .23], light(mint, RETAIN, 1.16))
  b.box([0, .057, 18.553], [3.97, .87, .127], black)
  // Recessed steel rollers and a dual-colour optical sensor across the slot.
  for (let j = 0; j < 17; j++) {
    const x = (j - 8) * .22
    b.box([x, .276, 18.465], [.12, .249, .057], light(RED, EJECT, 1.25), [0, 0, -.295])
    b.box([x, -.038, 18.465], [.12, .249, .057], light(mint, RETAIN, 1.18), [0, 0, -.295])
  }
  for (let j = 0; j < 3; j++) {
    const z = 17.682 + j * .352, h = -.62 - j * .252
    b.rod([-2, h, z], [2, h, z], .166, roller, 16)
    for (const s of SIDES) b.rod([s * 1.48, h, z], [s * 1.86, h, z], .184, steel, 12)
  }
  for (const s of SIDES) {
    const x = s * 1.866
    b.box([x, .134, 18.43], [.264, .95, 1.16], dark)
    b.box([x, .628, 18.43], [.21, .099, 1.13], steel)
    b.rod([x, .687, 17.94], [x, .687, 18.86], .035, brass)
    b.rod([s * 1.826, .036, 16.17], [s * 1.826, .036, 17.32], .052, steel)
    b.screw(x, .702, 18.02, .074)
    for (const z of [16.07,16.56,16.97]) b.screw(s * 1.56, .033, z, .069)
    glow.add([s * 1.21, .24, 18.314], 1.59, RED, EJECT, .41, .34)
    glow.add([s * 1.21, .024, 18.314], 1.67, mint, RETAIN, .41, .34)
  }
  for (let k = 0; k < 3; k++) {
    const z = 15.878 + k * .444
    stroke(b, [[-1.24, z], [0, z + .297], [1.24, z]], .052, .036, light(RED, LED + k * 2))
  }
  b.rod([-1.91, .04, 17.259], [1.91, .04, 17.259], .066, steel, 14)
}

function railWalls(b, glow) {
  for (const w of WALLS) {
    const {kind: k, pts: p, side: s} = w
    const paint = tint(s)
    if (k === 'flap' || k === 'plunger') continue
    if (k === 'ramp') {
      // The physical one-way lip across the throat sits below the ascending
      // wires. Only the side guides protrude above the intake.
      b.beam(at(p[1], .065), at(p[2], .065), .24, .13, black)
      for (const side of [p.slice(0, 2), p.slice(2)]) {
        b.beam(at(side[0], .28), at(side[1], .28), .28, .56, dark)
        stroke(b, side, .17, .141, steel)
        stroke(b, side, .56, .143, steel)
        stroke(b, side, .685, .058, light(paint, LOOP + Number(s > 0), 1.14))
      }
      continue
    }
    if (k === 'target') {
      target(b,glow,w,paint)
      continue
    }
    if (k === 'lane') {
      const x = p[0][0], z = (p[0][1] + p[1][1]) / 2
      b.box([x, .4, z], [.37, .78, 2.25], dark)
      b.box([x, .82, z], [.37, .13, 2.25], brass)
      b.box([x, .91, z], [.16, .08, 2.1], light(0xfff1d3, LED + (x > 0 ? 0 : 4)))
      for (const [x, z] of p) {
        b.disc([x, .46, z], .192, .91, steel, 18)
        b.disc([x, .129, z], .213, .158, dark, 16, .198)
        b.disc([x, .248, z], .201, .068, brass, 16, .197)
        b.disc([x, .481, z], .203, .204, carbon, 18)
        b.disc([x, .48, z], .205, .066, light(0xffd174,LED+(x>0?1:5),1.17),18)
        b.disc([x, .773, z], .202, .055, brass, 16)
        b.disc([x, .86, z], .212, .109, dark, 16, .193)
        b.screw(x, .93, z, .11)
      }
      continue
    }
    if (k === 'sling' || k === 'return') {
      stroke(b, p, .21, .153, black)
      stroke(b, p, .53, w.r, k === 'sling' ? band : ivory, 10)
      stroke(b, p, .77, .11, steel)
      stroke(b, p, .81, .083, light(paint, SLING + Number(s > 0), 1.25))
      continue
    }
    const rim = k === 'rim', divider = k === 'divide'
    const h = rim ? 1.21 : divider ? .68 : .82
    const bandColor = rim ? 0x22cdff : divider ? GOLD : k === 'out' ? 0xff3f23 : paint
    const ch = divider ? BOOST : RIM
    for (let i = 1; i < p.length; i++) {
      b.beam(at(p[i - 1], h * .5), at(p[i], h * .5), w.r * 1.8, h, rim ? navy : dark)
    }
    for (const point of p) b.disc(at(point, h * .5), w.r * .9, h, dark, 8)
    stroke(b, p, .15, w.r * .96, steel)
    stroke(b, p, h * .56, w.r * 1.05, rim ? blue : black)
    stroke(b, p, h, w.r * 1.08, steel)
    stroke(b, p, h + w.r * .95, w.r * .41, light(bandColor, ch, 1.14))
    if (rim) stroke(b, p, .44, .201, light(0x227cef, RIM, .97))
    if (k === 'kick') stroke(b, p, .62, .217, band)
    if (k === 'feed') stroke(b, p, .48, .23, ivory)
  }
}

function plastics(b, glow) {
  for (const {x, z, r, kind} of POSTS) {
    const ch = kind === 'rubber' ? SLING + Number(x > 0) : RIM
    const top = kind === 'rubber' ? 1.16 : .95
    b.disc([x, .086, z], r + .107, .14, black, 16)
    b.disc([x, top / 2, z], r * .84, top, steel, 16)
    b.disc([x, .52, z], r, .42, kind === 'rubber' ? band : ivory, 16)
    b.ring([x, .286, z], r, .043, brass, 16)
    b.ring([x, top - .09, z], r * .81, .069, light(tint(x), ch, 1.4), 16)
    b.disc([x, top, z], r * .78, .14, brass, 16, r * .65)
    b.screw(x, top + .077, z, .111)
  }
  for (const s of SIDES) {
    const ch = SLING + Number(s > 0)
    const color = tint(s)
    const shape = [[4.07 * s, 10.94], [6.1 * s, 6.91], [6.1 * s, 10.66]]
    b.slab(shape, .13, .38, black, .061)
    b.slab(shape, .89, 1.067, brass, .068)
    b.slab(shape, 1.07, 1.12, s < 0 ? teal : amber, .012)
    const stripe = [[4.37 * s, 10.76], [5.96 * s, 7.57], [5.96 * s, 10.54]]
    b.slab(stripe, 1.115, 1.167, carbon)
    stroke(b, stripe, 1.177, .043, light(color, ch, 1.46))
    b.slab([[4.75 * s, 10.49], [5.79 * s, 8.48], [5.7 * s, 9.53],
      [5.87 * s, 9.42], [5.25 * s, 10.36], [5.32 * s, 9.99]], 1.17, 1.208, light(0xfff1b0, ch, .96))
    for (let i = 0; i < 3; i++) {
      b.screw(s * (5.1 + .32 * i), 1.175, 10.54 - .035 * i, .063)
    }
    glow.add([5.41 * s, 1.29, 9.67], 2.26, color, ch, .21)
  }
  for (const [i, lane] of LANES.entries()) {
    const {x, z, color} = lane
    insert(b,x,z,.659,color,LANE + i)
    glow.add([x, .24, z], 1.82, color, LANE + i, .56)
    const xx = (i - 1) * 1.42
    insert(b,xx,10.28,.453,color,CORE+i,steel)
    glow.add([xx, .34, 10.28], 1.27, color, CORE + i, .41)
  }
}

function bumper(b, glow, materials, root, p, i) {
  const {x, z, r, color} = p, ch = POP + i
  const lamp = light(color, ch, 1.15)
  const enamel = finish(color, .24, .61)
  b.disc([x, .089, z], r + .12, .171, black, 40, r)
  b.disc([x, .247, z], r, .168, steel, 40, r - .14)
  b.disc([x, .412, z], r - .24, .271, carbon, 36)
  b.disc([x, .616, z], r - .37, .568, lamp, 24)
  b.ring([x, .626, z], r - .14, .156, brass, 40, undefined, 10)
  b.ring([x, .567, z], r - .021, .054, light(0xffebb1, ch, 1.12), 40)
  b.ring([x, .205, z], r + .043, .069, lamp, 40)
  b.disc([x, 1.02, z], r - .36, .37, dark, 32)
  const cap = new Batch()
  bumperTrim(b,cap,p,i,lamp)
  cap.disc([0, .967, 0], r - .27, .317, steel, 40, r + .046)
  cap.disc([0, 1.236, 0], r + .062, .267, enamel, 40, r + .043)
  cap.ring([0, 1.21, 0], r + .042, .061, lamp, 44)
  cap.ring([0, 1.079, 0], r -.007, .05, black, 40)
  cap.ring([0, 1.35, 0], r, .079, brass, 40)
  cap.disc([0, 1.45, 0], r, .15, lamp, 40, r * .9)
  cap.disc([0, 1.56, 0], r * .89, .081, navy, 40)
  cap.ring([0, 1.63, 0], r * .769, .051, light(color, CORE + i, 1.25), 36)
  cap.disc([0, 1.64, 0], r * .641, .142, steel, 24, r * .575)
  cap.disc([0, 1.739, 0], r * .547, .152, lamp, 12, r * .44)
  cap.disc([0, 1.84, 0], r * .446, .08, enamel, 12, r * .376)
  const star = []
  for (let j = 0; j < 10; j++) {
    const a = TAU * j / 10
    const l = j % 2 ? .157 : .342
    star.push([Math.sin(a) * l * r, -Math.cos(a) * l * r])
  }
  cap.slab(star, 1.87, 1.94, light(0xfff9bf, ch, 1.29), .017)
  for (let j = 0; j < 12; j++) {
    const a = TAU * j / 12
    const pos = (dist, h) => [Math.sin(a) * dist, h, Math.cos(a) * dist]
    cap.box(pos(r * .838, 1.606), [.075, .025, .11], ivory, [0, a, 0])
    cap.box(pos(r * .671, 1.61), [.144, .066, .073], light(color, LED + j % 8), [0, a, 0])
    if (j % 3 === 0) {
      const [px, , pz] = pos(r * .711, 1)
      cap.screw(px, 1.639, pz, .056)
    }
  }
  const head = cap.build(materials, root)
  head.position.set(x, 0, z)
  glow.add([x, 1.92, z], 3.41, color, ch, .21)
  glow.add([x, 1.01, z], 4.8, color, BURST + i, .65)
  for (let j = 0; j < 6; j++) {
    const a = TAU * j / 6
    glow.add([x + Math.cos(a) * r, .31, z + Math.sin(a) * r], 1.26, color, ch, .24)
  }
  return head
}

function launcher(b, glow, mat, root) {
  const x = SHOOTER
  for (const s of SIDES) {
    const xx = x + s * .697
    b.rod([xx, .103, -10.83], [xx, .103, 15.48], .093, steel, 10)
    for (let i = 0; i < 10; i++) {
      const z = 14.32 - 2.56 * i
      const lamp = i < 7 ? 0x50e8ff : i < 9 ? 0xffaf24 : 0xff5f18
      b.box([xx, .201, z - 1], [.13, .076, 2.24], light(lamp, DRAW + i, 1.1))
      b.box([xx + s * .269, .471, z - 1], [.053, .171, 2.28], light(lamp, DRAW + i, 1.22))
      glow.add([xx, .349, z - .81], .91, lamp, DRAW + i, .42)
    }
  }
  gantry(b, glow)
  for (const [j,z,h] of [[1,6.75,2.65], [2,-.86,3.13], [3,-7.92,4.88]]) {
    for (const s of SIDES) {
      const foot = x + s * 1.077
      b.box([foot, (h - .17) / 2, z], [.257, h - .17, .268], dark)
      b.box([foot - s * .1, (h - .06) / 2, z + .124], [.102, h - .06, .12], steel)
      b.box([foot - s * .146, h / 2, z + .177], [.074, h * .71, .063], light(CYAN, CHASE + j * 2, 1.78))
      b.beam([foot, h - .17, z], [x + s * .683, h + .215, z], .207, .209, steel)
      b.disc([foot, .93, z], .194, .211, brass, 12)
      glow.add([foot, h - .32, z + .25], .86, CYAN, LED + j, .54)
    }
    b.box([x, h + .217, z], [1.44, .223, .281], dark)
    b.box([x, h + .158, z + .127], [1.35, .094, .093], light(0xd9f9ff, LED + j * 2))
    b.box([x, h + .322, z], [1.37, .058, .21], light(GOLD, HYPER))
  }
  const bat = new Batch()
  const rot = [Math.PI / 2, 0, 0]
  bat.disc([0, 0, .57], .473, .179, black, 24, .451, rot)
  bat.disc([0, 0, .71], .439, .2, steel, 24, .513, rot)
  bat.disc([0, 0, .86], .504, .113, light(GOLD, BOOST), 24, .494, rot)
  bat.disc([0, 0, 2.35], .13, 3.21, steel, 16, .13, rot)
  for (let j = 0; j < 11; j++) bat.ring([0, 0, 1.04 + j * .202], .283, .063, steel, 14, [0, 0, 0], 5)
  const plunger = bat.build(mat, root)
  const oneWay = new Batch()
  for (const h of [.32, .74]) {
    oneWay.rod([0, h, 0], [OUTER - EDGE, h, FLAP_END - GATE], .071, steel, 8)
  }
  for (const u of [.06, .44, .58, .93]) {
    oneWay.disc([(OUTER - EDGE) * u, .53, (FLAP_END - GATE) * u], .051, .56, brass, 8)
  }
  const gate = oneWay.build(mat, root)
  gate.position.set(EDGE, 0, GATE)
  return {gate, plunger}
}

export class Cabinet {
  constructor({scene, materials, glow}) {
    const b = new Batch()
    frame(b, glow)
    railWalls(b, glow)
    plastics(b, glow)
    this.caps = BUMPERS.map((p, i) => bumper(b, glow, materials, scene, p, i))
    this.bats = SIDES.map(side => flipper(side, materials, scene))
    const parts = launcher(b, glow, materials, scene)
    this.gate = parts.gate
    this.plunger = parts.plunger
    this.bearing = bearing(materials,scene)
    this.body = b.build(materials, scene)
  }

  update(m, signals, softer = false) {
    spin(this.bearing,m,softer)
    this.caps.forEach((p, i) => p.position.y = -.18 * signals.flash[POP + i])
    this.bats.forEach((p, i) => p.rotation.y = -Math.atan2(m.bats[i].dz, m.bats[i].dx))
    this.plunger.position.set(SHOOTER, .51, START + m.power * .99)
    const b = m.ball
    const opening = b.inLane ? Math.max(0, Math.min(1, (-b.z - 7.65) / 2.77)) : 0
    this.gate.rotation.y = opening * 1.02
  }
}
