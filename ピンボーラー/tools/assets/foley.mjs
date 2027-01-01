import {writeFileSync, readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {FX, LOOPING, RATE, unpack} from '../../src/audio/effects.js'
import {randomStream, smooth} from '../../src/math.js'
import {normalize, Sample, sine, tick} from './synth.mjs'

function makeShot(name, index) {
  const sound = seconds => new Sample(seconds, 505 + index * 9443)
  switch (name) {
    case 'cursor':
      return sound(.125).click(0, .25).ping(.002, 880, .34, .021, 312).finish(.58)
    case 'accept':
      return sound(.55).click(0, .53).run([69, 76, 81], .01, .056, .43, .093).finish(.76)
    case 'back':
      return sound(.36).run([69, 64], 0, .05, .36, .074).finish(.65)
    case 'view':
      return sound(.264).noise(0, .442, .05, 850, 6121)
        .ping(.01, 940, .39, .057, -682, .007, .051).click(.064, .17).finish(.69)
    case 'draw':
      return sound(.379).click(0, .68).knock(.006, .79, 1.5)
        .modes(.008, [381, 639, 991, 1642], [.26, .22, .14, .11], .085).finish()
    case 'notch':
      return sound(.095).click(0, .42).ping(.004, 1632, .33, .013)
        .ping(.006, 291, .18, .016, 62).finish(.72)
    case 'max':
      return sound(.756).run([76, 83, 88], 0, .043, .38, .153)
        .ping(0, 196, .33, .127, -67).smear(.134, .21).finish(.85)
    case 'launch':
      return sound(.91).knock(0, .65, 1.3).click(.004, .44)
        .modes(.009, [312, 472, 783, 1118, 1563, 2188], [.22, .24, .137, .14, .11, .09], .122)
        .noise(.01, 1.28, .109, 235, 3100).ping(.009, 510, .276, .102, 97)
        .knock(.041, 1.15, .814).click(.042, .68).ping(.047, 73, .8, .095, 61)
        .ping(.062, 670, .21, .138, -515, .02, .101).knock(.104, .33, .93)
        .click(.115, .27).smear(.032, -.14).finish(.92)
    case 'gate':
      return sound(.24).click(0, .82).click(.051, .55).ping(.002, 1907, .11, .046)
        .ping(.048, 728, .22, .029).knock(.044, .25, 2).finish(.71)
    case 'nudge':
      return sound(.41).knock(.001,1.19,.69).click(.002,.34)
        .noise(.003,1.21,.028,135,1700).ping(0,78,.96,.07,106)
        .modes(.004,[206,325,467,956],[.27,.15,.114,.06],.064)
        .click(.037,.28).knock(.063,.48,1.42).click(.093,.18).smear(.046,.16).finish(.91)
    case 'flip':
      return sound(.23).knock(0, .98, .87).click(.003, .93)
        .noise(.003, 1, .012, 130, 1904).ping(.003, 86, .84, .032, 109)
        .modes(.017, [315, 659, 1065], [.28, .169, .13], .032)
        .knock(.051, .65, 1.45).click(.054, .56).click(.064, .32).finish(.94, 1.3)
    case 'release':
      return sound(.204).click(.003, .61).ping(.002, 295, .15, .026, 156)
        .knock(.037, .61, 1.46).click(.041, .55).click(.062, .26).finish(.78)
    case 'strike':
      return sound(.32).knock(.001, .89, 1.28).click(.002, .69)
        .ping(0, 97.9, .9, .055, 196).ping(.009, 522, .31, .034, -176)
        .modes(.003, [467, 935, 1933, 2994], [.15, .13, .12, .09], .048)
        .noise(.008, .5, .046, 100, 3308).finish(.91)
    case 'rubber':
      return sound(.21).knock(0, .6, 1.58).ping(.004, 182, .53, .027, 122)
        .noise(.004, .76, .023, 355, 3501).finish(.83)
    case 'wall':
      return sound(.23).knock(.001, .41, 1.81).click(.002, .51)
        .modes(0, [453, 759, 1260, 2927], [.21, .15, .082, .027], .024).finish(.81)
    case 'post':
      return sound(.245).knock(0, .64, 1.7).click(.001, .75)
        .modes(.003, [531, 1232, 2844], [.42, .16, .072], .043).finish(.84)
    case 'steel':
      return sound(.254).click(0, 1.23).knock(0, .39, 2.32)
        .modes(0, [1366, 3145, 4091, 6200, 8941], [.18, .33, .23, .064, .03], .023).finish(.85)
    case 'sling':
      return sound(.34).knock(0, .84, .82).click(.003, .59)
        .noise(.009, 1.1, .023, 185, 4517)
        .ping(.009, 213, .8, .042, 496, .0003, .018)
        .ping(.013, 100, .47, .041, 209).knock(.041, .4, 1.63).finish(.92)
    case 'blue':
    case 'gold':
    case 'red': {
      const k = {blue: 71, gold: 74, red: 76}[name]
      return sound(.76).knock(0, .88, .81).click(.001, 1)
        .ping(0, 88, .91, .077, 115).ping(.003, 243, .48, .068, 489)
        .noise(.007, .86, .024, 591, 5502).knock(.047, .47, 1.37)
        .bell(.014, k, .53, .167).bell(.027, k + 12, .14, .112)
        .smear(.067, .087).finish(.924, 1.16)
    }
    case 'lane':
      return sound(.41).click(0, .42).run([81, 88], .012, .041, .273, .087).finish(.75)
    case 'target':
      return sound(.42).knock(0, .61, 1.41).click(.005, .53)
        .bell(.008, 79, .391, .089).bell(.088, 76, .247, .079).finish(.86)
    case 'rail':
      return sound(1.17).knock(0, .7).noise(.023, .81, .205, 342, 2267)
        .ping(.009, 488, .39, .271, -391, .035, .186)
        .ping(.015, 727, .13, .297, -602, .091, .259)
        .run([64, 71, 74, 76, 83], .026, .071, .32, .192)
        .smear(.173, .24).finish(.9)
    case 'exit':
      return sound(.47).knock(0, .84, .77).click(.008, .64)
        .ping(.021, 107, .56, .058, 288).knock(.076, .56, 1.58)
        .noise(.038, .76, .074, 535, 3080).finish(.85)
    case 'boost':
      return sound(.938).ping(0, 47, .96, .165, 152, .003, .078)
        .ping(.012, 990, .33, .146, -866, .017, .21).ping(.01, 690, .19, .136, -604, .017, .21)
        .noise(.009, 1.36, .173, 92, 3288).knock(.012, .83).smear(.091, .23).finish(.938)

    case 'bank':
    case 'skill':
    case 'level':
    case 'charged': {
      const keys = {
        bank: [71, 74, 78, 83], skill: [76, 81, 83, 88], level: [67, 71, 76, 79, 83, 88], charged: [74, 79, 81]
      }[name]
      return sound(1.16).run(keys, .003, .068, .42, .144).smear(.192, .29).finish(.83)
    }
    case 'rush':
    case 'record':
    case 'jackpot': {
      const keys = {
        rush: [52, 59, 64, 67, 71, 76, 79, 83],
        record: [67, 71, 74, 79, 78, 74, 76, 83],
        jackpot: [71, 74, 76, 83, 79, 83, 86, 88]
      }[name]
      const clip = sound(2.28).knock(.01, .59, .73).run(keys, .04, .084, .32, .127)
        .ping(.002, 64, .52, .116, 131).noise(.007, .78, .129, 318, 4587)
      for (const k of [52, 64, 71, 79, 83]) clip.bell(.816, k, .21, .35)
      return clip.noise(.819, .74, .207, 4401, 7383).ping(.816, 94, .61, .193, 83)
        .smear(.19, .226).finish(.9)
    }
    case 'spawn':
      return sound(.68).knock(.005, .91).ping(.008, 122, .36, .103, 245)
        .bell(.026, 71, .33, .156).bell(.076, 83, .27, .147).finish(.82)
    case 'calm':
      return sound(.739).run([83, 79, 76, 71], .009, .049, .4, .146).finish(.68)
    case 'lostExtra':
      return sound(.42).knock(.005, .61, .67).click(.011, .43).knock(.115, .47, .81)
        .click(.124, .32).noise(.152, .78, .069, 47, 1389).finish(.82)
    case 'save':
      return sound(1.07).knock(0, .71, .73).knock(.091, .61)
        .run([64, 71, 76, 83], .092, .099, .45, .179).smear(.157, .258).finish(.89)
    case 'drain':
      return sound(1.29).knock(0, .981, .66).click(.029, .353).knock(.097, .681, .861)
        .knock(.173, .365, 1.73).noise(.121, .79, .12, 73, 1937)
        .run([67, 62, 59, 52], .093, .14, .32, .24).finish(.89)
    case 'ready':
      return sound(.68).knock(0, .67).click(.062, .5).knock(.106, .5, 1.79)
        .bell(.161, 76, .27, .168).finish(.81)
    case 'finish':
      return sound(1.57).run([71, 69, 67, 66, 64], .061, .126, .38, .176)
        .bell(.58, 52, .39, .27).smear(.166, .256).finish(.79)
    case 'unstick':
      return sound(.49).knock(0, 1.16).click(.01, .471).knock(.087, .76, 1.33).finish(.71)
    case 'chime':
      return sound(.328).bell(.001,88,.57,.055).bell(.034,95,.33,.046)
        .ping(.011,738,.201,.064,-115).finish(.86)
    case 'ring':
      return sound(.671).click(.001,.67).knock(.003,.81,1.03)
        .run([71,76,83],.01,.054,.423,.11)
        .noise(.042,.636,.072,1337,5883).smear(.105,.203).finish(.865)
    case 'perfect':
      return sound(1.095).click(.001,.57).ping(0,95,.72,.102,128)
        .run([76,83,88,90,95],.003,.041,.49,.119)
        .bell(.172,64,.3,.291).bell(.172,88,.167,.22)
        .noise(.017,.72,.129,1029,6993).smear(.111,.246).finish(.889)
    default: throw Error(name)
  }
}

// Generate continuous mechanical beds with a crossfaded seam. Each loop is
// played at a rate tied to the live ball velocity and the type of surface.
function makeLoop(name, index) {
  const length = tick(2), extra = tick(.167)
  const data = new Float32Array(length + extra), random = randomStream(index * 12431)
  let a = 0, b = 0, c = 0, d = 0, warp = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / RATE, w = random() * 2 - 1
    a += .0063 * (w - a)
    b += .028 * (w - b)
    c += .127 * (w - c)
    d += .54 * (w - d)
    warp += .00028 * (w - warp)
    const rumble = (b - a) * (1 + .224 * sine(17 * t) + warp * 6)
    const scratch = (d - c) * (.68 + .26 * sine(11.5 * t))
    const phase = t % .0469
    const joint = Math.exp(-phase * 210)
    if (name === 'rolling') {
      data[i] = rumble + .19 * (c - a) + scratch * .028 + sine(123 * t) * .0092
    } else if (name === 'railbed') {
      data[i] = .67 * rumble + (c - b) * .156 + scratch * .096 + joint * (sine(phase * 611) * .225 + d * .142)
    } else if (name === 'air') {
      data[i] = (c - b) * .52 + .022 * scratch + .57 * rumble + a * .69
    } else if (name === 'charge') {
      data[i] = sine(t * 164.5) * .27 + sine(t * 165.5) * .163 + sine(t * 247) * .12 +
        sine(t * 330 + sine(t * 9.5) * .27) * .18 + (c - b) * .36
    }
  }
  for (let i = 0; i < extra; i++) {
    const u = smooth(0, extra - 1, i)
    data[i] = data[length + i] * (1 - u) + data[i] * u
  }
  return normalize(data.subarray(0, length), .89, 0)
}

const header = Buffer.alloc(12)
header.write('PB01')
header.writeUInt32LE(RATE, 4)
header.writeUInt32LE(FX.length, 8)
const slices = FX.map((key, i) => {
  const data = LOOPING.includes(key) ? makeLoop(key, i) : makeShot(key, i)
  const pcm = Buffer.alloc(4 + 2 * data.length)
  pcm.writeUInt32LE(data.length, 0)
  for (let j = 0; j < data.length; j++) {
    if (!Number.isFinite(data[j]) || Math.abs(data[j]) > 1) throw Error('Bad level ' + key)
    pcm.writeInt16LE(Math.round(data[j] * 32767), 4 + 2 * j)
  }
  return pcm
})
const bank = Buffer.concat([header, ...slices])
unpack(bank.buffer.slice(bank.byteOffset, bank.byteLength + bank.byteOffset))
const dest = fileURLToPath(new URL('../../assets/audio/foley.bin', import.meta.url))
if (process.argv.includes('--check')) {
  if (!bank.equals(readFileSync(dest))) throw Error('Sound bank mismatch')
} else writeFileSync(dest, bank)
console.log(dest, FX.length, 'effects', bank.length, 'bytes')
