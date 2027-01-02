import {Mixer} from '../../src/audio/mixer.js'
import {Sound} from '../../src/audio/sound.js'
import {FX, RATE} from '../../src/audio/effects.js'
import {DEFAULTS} from '../../src/profile.js'

const assert = (ok, name) => { if (!ok) throw Error('Audio check: ' + name) }
const db = x => +Math.max(-150, 20 * Math.log10(x || 1e-8)).toFixed(2)

export function offline(source, duration, settings = {...DEFAULTS}) {
  assert(source.enabled, 'audio assets did not load')
  const ctx = new OfflineAudioContext(2, Math.ceil(duration * RATE), RATE)
  const sound = new Sound(settings)
  sound.mixer = new Mixer(ctx, source.bank, source.songs, settings)
  sound.enabled = true
  sound.mixer.cursor = 0
  return sound
}

export function levels(buffer, from = 0, to = buffer.duration) {
  const start = Math.floor(from * RATE)
  const end = Math.min(buffer.length, Math.floor(to * RATE))
  let peak = 0, clipped = 0
  const rms = [0, 0]
  for (let c = 0; c < 2; c++) {
    const samples = buffer.getChannelData(c)
    let power = 0
    for (let i = start; i < end; i++) {
      const s = samples[i]
      if (!Number.isFinite(s)) throw Error('Invalid PCM at ' + i)
      power += s * s
      peak = Math.max(peak, Math.abs(s))
      if (Math.abs(s) >= .999) clipped++
    }
    rms[c] = db(Math.sqrt(power / (end - start)))
  }
  return {rms, peak: db(peak), clipped}
}

export function pcm(buffer) {
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1)
  const samples = new Int16Array(2 * buffer.length)
  for (let i = 0; i < left.length; i++) {
    samples[2 * i] = Math.round(32767 * left[i])
    samples[2 * i + 1] = Math.round(32767 * right[i])
  }
  const bytes = new Uint8Array(samples.buffer)
  let data = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    data += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(data)
}

export async function testAudio(source) {
  const {songs, bank} = source
  assert(bank && Object.keys(bank).length === FX.length, 'missing PCM')
  for (const id of FX) {
    const slice = bank[id]
    assert(slice && slice.length >= 1000, 'short effect ' + id)
    let power = 0
    for (const x of slice) power += x * x
    assert(power / slice.length > 3800, 'quiet effect ' + id)
  }
  const tracks = {}
  for (const id of ['title', 'orbit', 'rush', 'dragonclock']) {
    const song = songs[id]
    assert(song && song.numberOfChannels === 2 && song.sampleRate === RATE, id)
    assert(Math.abs(song.duration - (id === 'title' ? 48 : id === 'dragonclock' ? 90 : 80)) <= .01, 'duration ' + id)
    tracks[id] = {duration: song.duration, ...levels(song)}
    assert(tracks[id].rms.every(db => db > -40), 'silent music ' + id)
  }
  assert(songs.rush.length === songs.orbit.length, 'stems drift')

  const s = offline(source, 17.5)
  const mx = s.mixer
  // Left/right isolation, then menu, a short transition to the table,
  // three pops, a rush, a jackpot and a hard mute at the end.
  mx.one('flip', .7, -1, 1, .05)
  mx.one('flip', .7, 1, 1, .64)
  mx.cursor = 1.2
  s.scene('home', false)
  s.cue('cursor')
  mx.cursor = 3.6
  s.cue('accept')
  s.scene('play', true)
  mx.cursor = 4
  s.preview()
  mx.bed('charge', .12, .9)
  mx.cursor = 4.32
  mx.still()
  mx.bed('air', .166, 1.2)
  mx.bed('rolling', .26, 1.35, .65)
  mx.cursor = 5.2
  mx.bed('rolling', .18, 1.12, -.32)
  mx.cursor = 6.2
  mx.still()
  mx.cursor = 7.2
  mx.one('rush', .8)
  s.rush = true
  s.music()
  mx.cursor = 9
  mx.bed('railbed', .28, 1.25)
  mx.bed('air', .22, 1.2)
  mx.one('rail', .65, -.27)
  mx.cursor = 11.55
  mx.still()
  mx.one('exit', .75)
  mx.cursor = 11.9
  s.rush = false
  s.scene('play', true, 'time')
  assert(mx.stems.dragonclock.volume > 0 && !mx.stems.orbit.volume && !mx.stems.rush.volume, 'time attack music')
  mx.cursor = 12.7
  Object.assign(s.settings, {master: 100, music: 100, effects: 100})
  s.apply()
  for (let i = 0; i < 14; i++) mx.one(i % 2 ? 'red' : 'blue', .93, i % 2 ? .48 : -.48, 1, 13.4 + i * .003)
  mx.cursor = 14.1
  mx.one('jackpot', .78)
  mx.cursor = 15.4
  s.settings.mute = true
  s.apply()
  mx.one('launch', .82)
  mx.cursor = 16.1
  s.settings.mute = false
  s.background(true)
  mx.one('flip', .93)
  const result = await mx.ctx.startRendering()
  const mix = {}
  for (const [id, a, b] of [
    ['left', 0, .48], ['right', .64, 1.14], ['menu', 1.25, 3.6],
    ['normal', 3.65, 7.1], ['rush', 7.2, 11.89], ['time', 12.22, 12.68], ['loud', 13, 15.2],
    ['mute', 15.42, 16.1], ['background', 16.2, 17.4]
  ]) mix[id] = levels(result, a, b)
  for (const [id, part] of Object.entries(mix)) {
    assert(!part.clipped && part.peak < -.2, 'clip ' + id)
    if (['mute', 'background'].includes(id)) assert(part.peak === -150, 'mute ' + id)
    else assert(part.peak > -42 && Math.max(...part.rms) > -48, 'quiet ' + id)
  }
  assert(mix.left.rms[0] - mix.left.rms[1] > 32, 'left pan')
  assert(mix.right.rms[1] - mix.right.rms[0] > 32, 'right pan')
  assert(mx.played.launch === 2 && mx.played.jackpot === 2, 'event count')
  return {tracks, effects: FX.length, mix, data: pcm(result)}
}
