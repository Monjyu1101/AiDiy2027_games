// Original instrumental score. Durations and offsets use sixteenth notes.
// Both arrangements for the table start on the same sample and share form.
import {spawnSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {RATE} from '../../src/audio/effects.js'
import {Track, drums} from './music-kit.mjs'
import {peak, tick} from './synth.mjs'

const kit = drums()
const chord = {
  E: [40, 55, 59, 62, 66], C: [36, 55, 59, 62, 64],
  D: [38, 54, 57, 62, 64], B: [35, 54, 57, 63, 66],
  G: [43, 55, 59, 62, 69], A: [45, 55, 60, 64, 67],
  F: [42, 57, 60, 64, 66], H: [35, 54, 59, 62, 66]
}
function drum(track, id, step, gain, pan = 0, delay = 0) {
  track.mix(kit[id], step, gain, pan, delay, true)
}
function tune(track, kind, bar, phrase, gain, pan = 0, delay = .18, offset = 0) {
  let t = bar * 16
  for (const [note, length, accent = 1, slide = 0] of phrase) {
    if (note) track.play(kind, t, note + offset, Math.max(.52, length - .31), gain * accent, pan, delay, slide)
    t += length
  }
}

const theme = [
  [[76, 3], [79, 1, .8], [83, 4, 1, -.089], [0, 2], [81, 2], [79, 2], [76, 2]],
  [[74, 3], [76, 1], [72, 4], [71, 4, .85], [67, 2], [71, 2]],
  [[69, 2], [74, 4, 1, -.05], [78, 2], [81, 3], [79, 1], [78, 2], [74, 2]],
  [[75, 6, 1, -.106], [71, 2], [0, 2], [78, 1, .75], [79, 1, .82], [78, 2], [75, 2]],
  [[76, 4], [79, 2], [83, 2], [86, 3, 1.1, -.109], [83, 1, .75], [79, 2], [76, 2]],
  [[81, 3], [79, 1], [76, 4], [72, 4], [74, 2], [76, 2]],
  [[78, 3], [81, 1], [86, 4, 1, -.041], [83, 2], [81, 2], [79, 2], [78, 2]],
  [[75, 2], [78, 3], [79, 1], [78, 2], [75, 4], [71, 2], [74, 2]]
]

const response = [
  [[0, 2], [71, 2], [76, 3], [79, 1], [83, 4, 1, -.089], [81, 2], [79, 2]],
  [[78, 4], [74, 2], [78, 2], [81, 2], [78, 1], [76, 1], [74, 4]],
  [[79, 3], [83, 1], [86, 6, 1, -.106], [83, 2], [79, 2], [74, 2]],
  [[71, 4], [76, 4], [79, 6], [0, 2]],
  [[72, 2], [76, 2], [81, 4], [79, 3], [76, 1], [72, 2], [76, 2]],
  [[74, 6], [71, 2], [79, 4, 1, -.059], [76, 4]],
  [[78, 2], [81, 2], [84, 2], [83, 2], [81, 4], [78, 4]],
  [[75, 4], [78, 2], [83, 4, 1, -.083], [81, 2], [78, 2], [75, 2]]
]

function menu() {
  const t = new Track(120, 24)
  const progression = 'ECDBECDBCDGEAHFBECDBECDB'
  for (let i = 0; i < t.bars; i++) {
    const start = i * 16, notes = chord[progression[i]], root = notes[0]
    const mid = i >= 8 && i < 16, end = i >= 16, fill = i % 8 === 7
    const phrase = (mid ? response : theme)[i % 8]
    for (let j = 1; j <= 4; j++) {
      const p = j % 2 ? -.58 : .58
      t.play('pad', start, notes[j], 15.9, .111, p)
      t.play('pad', start + .08, notes[j] + .09, 15.9, .046, -p)
    }
    for (let j = 0; j < 8; j++) {
      const k = notes[[1, 2, 3, 4, 1, 3, 4, 2][j]]
      t.play('pluck', start + j * 2, k + ((j + i) % 5 === 3 ? 12 : 0), 1.56, .124 - j * .006, j % 2 ? -.31 : .37, .33)
    }
    const bass = mid ? [0, 3, 6, 8, 11, 14] : [0, 6, 11]
    for (const pos of bass) t.play('bass', start + pos, root + (pos === 11 ? 7 : 0), pos ? 2.46 : 4.4, .324)
    if (mid) tune(t, 'lead', i, phrase, .146, -.05, .29, -12)
    tune(t, end ? 'chime' : 'wire', i, phrase, end ? .155 : .243, .16, .35, end ? 0 : -12)
    if (end) tune(t, 'wire', i, phrase, .188, -.31, .31, -12)
    if (i % 8 === 0) drum(t, 'crash', start, .26, -.18)
    drum(t, 'tom0', start, .494, -.12, .17)
    for (const p of [6, 10]) drum(t, p === 6 ? 'tom2' : 'tom1', start + p, p === 6 ? .29 : .17, p === 6 ? .24 : -.16, .21)
    if (i % 2) drum(t, 'rim', start + 13, .133, -.36, .27)
    if (mid || end) {
      for (const p of [0, 6, 8, 14]) drum(t, 'kick', start + p, .586)
      for (const p of [4, 12]) drum(t, 'snare', start + p, .376, .04)
      for (let j = 0; j < 8; j++) drum(t, j === 3 ? 'open' : 'hat', start + j * 2, j % 2 ? .132 : .084, .31)
    }
    if (fill) {
      for (const j of [0, 1, 2, 3]) drum(t, 'tom' + (3 - j), start + 12 + j, .33 + j * .051, -.49 + j * .29)
      drum(t, 'sweep', start + 16 - kit.sweep.length / tick(t.unit), .24, .13)
    }
  }
  return t.finish(1.02, .146)
}

const main = 'ECDBECDB'
const second = 'CDGEAHFB'
const arp = [1, 3, 4, 2, 1, 3, 2, 4, 1, 2, 3, 4, 3, 2, 4, 2]

function orbit(extra = false) {
  const t = new Track(144, 48)
  for (let i = 0; i < t.bars; i++) {
    const bar = i % 8, section = Math.floor(i / 8)
    const s = i * 16, phraseB = section === 2 || section === 5
    const solo = section === 3, high = section === 1 || section >= 4
    const notes = chord[(phraseB ? second : main)[bar]], root = notes[0]
    const phrase = (phraseB ? response : theme)[bar]
    const fill = bar === 7
    if (extra) {
      for (const j of [0, 2, 5, 7, 8, 10, 12, 14]) {
        const side = j % 4 ? 1 : -1
        t.play('guitar', s + j, root + (j === 7 ? 7 : 0), j % 4 ? .68 : 1.3, .229, -.54)
        t.play('guitar', s + j + .107, root + .07, j % 4 ? .68 : 1.3, .192, .54)
        drum(t, j % 4 ? 'tom2' : 'tom0', s + j, j % 4 ? .155 : .291, side * .25)
      }
      for (const p of [4, 12]) drum(t, 'clap', s + p, .43)
      if (bar % 2 === 0) drum(t, 'crash', s, .36, bar ? .36 : -.36)
      const brass = bar % 2 ? [2, 8, 13] : [0, 6, 11]
      for (const j of brass) {
        for (let k = 1; k <= 3; k++) t.play('brass', s + j, notes[k] + 12, 1.59, .111, -.61 + .28 * k, .18)
      }
      if (solo || section === 0) tune(t, 'lead', i, phrase, .25, .143, .27)
      else tune(t, 'chime', i, phrase, .176, .163, .28)
      continue
    }

    const beats = solo ? [0, 6, 8, 14] : high && bar % 2 ? [0, 3, 4, 8, 11, 12, 14] : [0, 4, 8, 12]
    for (const p of beats) {
      if (fill && p >= 12) continue
      drum(t, 'kick', s + p, p % 4 ? .56 : .785)
    }
    for (const p of solo ? [8] : [4, 12]) {
      drum(t, 'snare', s + p, .57, .05, .067)
      if (high || solo) drum(t, 'clap', s + p + .072, .236, -.09)
    }
    if (i % 2 === 0) drum(t, 'open', s + 14, .137, -.33)
    if (bar === 0 || (high && bar === 4)) drum(t, 'crash', s, .274, .16)
    for (let j = 0; j < 8; j++) {
      if (solo && j % 2 === 0) continue
      const off = j % 2
      drum(t, off && high ? 'open' : 'hat', s + j * 2, off ? .174 : .108, off ? .32 : -.12)
      if ((j + i) % 4 === 3) drum(t, 'hat', s + j * 2 + 1.063, .095, -.48)
    }
    if (fill || bar === 3) {
      const toms = fill ? [10, 11, 12, 13, 13.5, 14, 15] : [12, 13, 14, 15]
      toms.forEach((p, j) => {
        const n = Math.floor(4 * (toms.length - j - 1) / toms.length)
        drum(t, 'tom' + n, s + p, .35 + .025 * j, .42 - .22 * n)
      })
      if (fill) drum(t, 'sweep', s + 16 - kit.sweep.length / (t.unit * RATE), .25, -.07)
    }
    for (let j = 1; j <= 4; j++) {
      const pan = j % 2 ? -.54 : .51
      t.play('pad', s, notes[j], 15.7, high ? .083 : .116, pan)
      if (high) {
        for (const p of [0, 6, 11]) {
          t.play('brass', s + p, notes[j], 1.49, .074, -pan, .134)
        }
      }
    }
    for (const j of (solo ? [0, 6, 8, 14] : [0, 2, 3, 5, 6, 8, 10, 11, 13, 14])) {
      const octave = j === 3 || j === 11
      const n = octave ? 12 : (j === 14 && bar % 4 === 3) ? 7 : 0
      const len = solo ? 3.839 : j % 4 ? .86 : 1.618
      t.play('bass', s + j, root + n, len, octave ? .24 : .387, 0)
      if (!solo && j % 2 === 0) t.play('growl', s + j, root + n, len, .123, .08)
    }
    for (let j = 0; j < 16; j++) {
      if ((high || solo) && j % 2 === 1) continue
      const tone = notes[arp[j]] + (j % 4 === 1 ? 12 : 0)
      const gain = high ? .083 : j % 4 === 0 ? .153 : .107
      t.play('pluck', s + j, tone, 1.15, gain, j % 4 < 2 ? -.45 : .43, .26)
    }
    if (section === 0) {
      tune(t, 'wire', i, phrase, .281, -.115, .29, -12)
      if (bar >= 4) tune(t, 'chime', i, phrase, .087, .29, .176)
    } else if (solo) {
      // The middle eight gives the high lead room to breathe.
      tune(t, 'wire', i, theme[(bar + 4) % 8], .301, .12, .348, -12)
      for (const j of [0, 6, 11]) drum(t, 'tom' + ((bar + j) % 3), s + j, .245, -.25, .22)
      if (bar % 2) tune(t, 'chime', i, phrase.slice(0, 3), .15, -.31, .4)
    } else {
      tune(t, 'lead', i, phrase, .202, -.08, .25)
      tune(t, 'wire', i, phrase, .141, .24, .167, -12)
      if (section === 4 || bar > 5) tune(t, 'brass', i, phrase, .088, .14, .143, -12)
    }
  }
  return t.finish(extra ? .97 : .92, extra ? .21 : .326)
}

const out = new URL('../../assets/audio/', import.meta.url)
mkdirSync(out, {recursive: true})
function save(name, data) {
  const dest = fileURLToPath(new URL(name + '.ogg', out))
  let sum = 0
  for (const v of data) sum += v ** 2
  console.log(name, data.length / (RATE * 2), 'seconds; RMS', Math.sqrt(sum / data.length).toFixed(4), 'peak', peak(data).toFixed(4))
  const result = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'f32le',
    '-ar', String(RATE), '-ac', '2', '-i', 'pipe:0', '-c:a', 'libvorbis', '-q:a', '5', dest],
    {windowsHide: true, input: Buffer.from(data.buffer), stdio: ['pipe', 'ignore', 'inherit']})
  if (result.error || result.status !== 0) throw result.error || Error('ffmpeg failed')
}
const chosen = process.argv[2]
if (!chosen || chosen === 'title') save('title', menu())
if (!chosen || chosen === 'orbit') save('orbit', orbit())
if (!chosen || chosen === 'rush') save('rush', orbit(true))
