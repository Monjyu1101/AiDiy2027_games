import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/sim/match.js'
import {HZ} from '../src/sim/physics.js'
import {Recorder, Playback, validTape} from '../src/sim/replay.js'
import {Pilot} from '../src/sim/pilot.js'
import {Practice} from '../src/sim/practice.js'
import {DEFAULTS, Profile} from '../src/profile.js'

function memory() {
  const entries = new Map()
  return {
    getItem(key) { return entries.get(key) ?? null },
    setItem(key, value) { entries.set(key, String(value)) }
  }
}
function run(mode, seed, rings = true) {
  const m = new Match({mode, seed, rings})
  const pilot = new Pilot(m.seed,.74)
  const tape = new Recorder(m)
  const snapshots = []
  while (m.phase !== 'over' && m.tick < HZ * 420) {
    if ([376, 1172, 7388, 10913].includes(m.tick)) m.slow = !m.slow
    const physical = pilot.read(m)
    const bits = mode === 'arcade' && m.time > 24 && m.phase !== 'ready' ? 0 : physical
    tape.record(m,bits)
    m.step(bits)
    if (m.tick % (HZ * 9) === 0) snapshots.push({tick: m.tick, state: JSON.stringify(m)})
  }
  assert.equal(m.phase, 'over')
  return {m, tape: JSON.parse(JSON.stringify(tape.close(m))), snapshots}
}

for (const mode of ['arcade','time']) test(mode + ' playback and seeking reproduce all physics state including slow switch changes', () => {
  const {m, tape, snapshots} = run(mode, 88371)
  assert.ok(validTape(tape))
  assert.ok(tape.changes.length * 10 < m.tick)
  const reader = new Playback(tape)
  for (const {tick,state} of snapshots.reverse()) {
    assert.equal(JSON.stringify(reader.seek(tick)), state)
  }
  reader.seek(-2)
  assert.equal(reader.match.tick, 0)
  reader.seek(m.tick + 10)
  assert.equal(reader.accurate, true)
  assert.equal(JSON.stringify(reader.match),JSON.stringify(m))
  reader.advance()
  assert.equal(reader.match.tick, m.tick)
  reader.rewind()
  assert.equal(reader.finished, false)
  assert.equal(reader.match.score, 0)
  const altered = new Playback({...tape,score:m.score + 10})
  altered.seek(m.tick)
  assert.ok(altered.finished && !altered.accurate)
})

test('elapsed time includes wait, charge and automatic slow motion, with reversible chapters', () => {
  const {m,tape} = run('time',51)
  const play = new Playback(tape)
  assert.ok(play.duration > 120 && play.duration < 123)
  assert.ok(play.duration > m.tick / HZ)
  assert.equal(play.tickAt(-1),0)
  assert.equal(play.tickAt(play.duration + 1),m.tick)
  assert.ok(play.moments.some(mark => mark.id === 3))
  for (let tick = 0; tick <= m.tick; tick++) {
    assert.equal(play.tickAt(play.seconds(tick)),tick)
  }
  const kinds = ['skill','rail','rail','rush','jackpot','ring']
  play.seek(m.tick)
  assert.ok(play.accurate)
  // Restore deep checkpoints out of order while switching between individual
  // shots, a populated multiball table and the empty drain.
  for (const mark of play.moments.slice().reverse()) {
    const state = play.seek(mark.tick)
    assert.ok(state.events.some(e => e.type === kinds[mark.id]))
    assert.equal(play.seconds(),mark.time)
  }
  play.seek(m.tick)
  assert.equal(JSON.stringify(play.match),JSON.stringify(m))
  assert.ok(play.accurate)
})

test('take over a recorded rush, rewind into its lead-up and finish the untouched source', () => {
  const {tape} = run('time',51)
  const reader = new Playback(tape)
  const rush = reader.moments.find(e=>e.id===3)
  const now = reader.seek(rush.tick+296)
  assert.equal(now.balls.length,3)
  const reference = JSON.stringify(reader)
  const {match,practice} = Practice.fromReplay(reader,!now.slow)
  assert.equal(match.mode,'practice')
  assert.equal(match.slow,!now.slow)
  assert.ok(practice.scene && practice.waiting)
  assert.equal(JSON.stringify({...match,mode:now.mode,slow:now.slow}),JSON.stringify(now))
  assert.equal(match.random.copy()(),now.random.copy()())
  const before = practice.rewind(match)
  assert.ok(Math.abs(now.time-before.time-3)<.012 && before.tick<rush.tick)
  const another = new Playback(tape)
  const past = another.seek(before.tick)
  assert.equal(JSON.stringify({...before,mode:past.mode,slow:past.slow}),JSON.stringify(past))
  practice.waiting = false
  for (let n=0;n<1300;n++) {
    const bits = n%128 < 34 ? 2 : 0
    practice.record(before,bits)
    before.step(bits)
  }
  assert.equal(before.mode,'practice')
  assert.equal(JSON.stringify(reader),reference)
  reader.seek(tape.end)
  assert.ok(reader.accurate)
})

test('return before a loss and time limit, including on a legacy recording', () => {
  for (const [mode,rings] of [['arcade',false],['time',true]]) {
    const {tape} = run(mode,3,rings)
    const reader = new Playback(tape)
    const starting = Practice.fromReplay(reader,true)
    assert.equal(starting.match.phase,'ready')
    assert.equal(starting.practice.waiting,false)
    reader.seek(tape.end)
    const ref = JSON.stringify(reader)
    const {practice,match} = Practice.fromReplay(reader,true)
    assert.equal(match.mode,'practice')
    assert.equal(match.phase,'live')
    assert.ok(match.rings && practice.waiting && match.tick < tape.end)
    assert.ok(reader.match.time-match.time>2.96)
    practice.waiting = false
    for (let i = 0; i < HZ*12; i++) {
      practice.record(match,0)
      match.step()
    }
    assert.ok(match.phase !== 'over')
    assert.equal(JSON.stringify(reader),ref)
    assert.ok(reader.accurate)
  }
})

test('earlier v1 recordings can be replayed without a timeline', () => {
  const {m,tape} = run('arcade',3,false)
  assert.equal(tape.v,1)
  delete tape.times
  delete tape.moments
  const play = new Playback(tape)
  assert.equal(play.nextMoment(),undefined)
  assert.equal(play.tickAt(3),720)
  assert.equal(play.duration,tape.end / HZ)
  play.seek(play.tickAt(play.duration))
  assert.ok(play.accurate)
  assert.equal(JSON.stringify(play.match),JSON.stringify(m))
})

test('invalid, oversized and unordered replays do not reach the game loop', () => {
  const good = {v:1,seed:6,mode:'arcade',end:20,score:0,changes:[4,32,142]}
  assert.ok(validTape(good))
  for (const bad of [
    {v:4}, {v:1.5}, {mode:'practice'}, {seed:-2}, {seed:2**32}, {end:0}, {end:HZ * 60 * 46},
    {score:-1}, {score:NaN}, {changes:[32]}, {changes:[]}, {changes:[2,31]},
    {changes:[0,34,32]}, {changes:[1,64,33]}, {changes:[.1]}, {changes:[0,641]},
    {changes:[-1,35]}, {changes:new Array(48001).fill(0)},
    {times:null}, {times:[0,78]}, {times:[0,195]}, {times:[1,83]}, {times:[0,83,85]},
    {times:[0,NaN]}, {times:[0,83.33]}, {moments:89}, {moments:[-1]}, {moments:[5]},
    {moments:[160]}, {moments:[0,1]}, {moments:[10,3]}
  ]) {
    const badTape = {...good,...bad}
    assert.equal(validTape(badTape),false)
    assert.throws(() => new Playback(badTape))
  }
  assert.equal(validTape(null),false)
  const m = new Match(), capture = new Recorder(m)
  assert.equal(capture.close(m),null)
  m.tick = HZ * 60 * 45
  capture.record(m,0)
  m.finish()
  assert.equal(capture.close(m),null)
})

test('the profile keeps independent top five, best game and most recent game', () => {
  const storage = memory()
  const p = new Profile(storage)
  p.settings.mode = 'time'
  p.settings.motion = 2
  p.settings.mute = true
  p.commit()
  const results = [11000,1000,21000,14000,17000,28000,12000,8400]
  for (const score of results) {
    const m = new Match({mode:'arcade',seed:score})
    m.score = score
    m.finish()
    const tape = {v:1,seed:score,mode:'arcade',end:21,score,changes:[16,80]}
    const r = p.result(m,tape)
    assert.equal(r.replay,true)
  }
  const timed = run('time', 8)
  assert.ok(p.result(timed.m,timed.tape).record)
  const loaded = new Profile(storage)
  assert.deepEqual(loaded.settings,p.settings)
  assert.deepEqual(loaded.records.arcade.map(r => r.score),[28000,21000,17000,14000,12000])
  assert.equal(loaded.best('arcade'),28000)
  assert.equal(loaded.tape('arcade').score,8400)
  assert.equal(loaded.tape('arcade',true).score,28000)
  assert.equal(loaded.tape('time',true).score,timed.m.score)
  const playback = new Playback(loaded.tape('time'))
  playback.seek(timed.m.tick)
  assert.equal(playback.accurate,true)
  assert.equal(loaded.result(new Match(),null).rank,0)
  const practice = new Match({mode:'practice'})
  practice.finish()
  assert.equal(loaded.result(practice,null).rank,0)
  assert.equal(loaded.best('practice'),0)
  assert.equal(loaded.tape('practice'),null)
})

test('corrupt records and out-of-range options fall back to valid defaults', () => {
  const s = memory()
  s.setItem('pinballer.1.settings',JSON.stringify({
    mode:'arcade2', quality:20, master:-1, music:'0', mute:1, radar:false, vibration: false
  }))
  s.setItem('pinballer.1.ranks.arcade',JSON.stringify([null, 77, {date:2,score:5}, {score:-5,date:4}]))
  s.setItem('pinballer.1.ranks.time','[')
  s.setItem('pinballer.1.last.time','true')
  const p = new Profile(s)
  assert.deepEqual(p.settings,{...DEFAULTS, radar:false, vibration:false})
  assert.deepEqual(p.records,{arcade:[],time:[]})
  assert.equal(p.tape('time'),null)
})

test('a read-only profile cannot prevent the player completing a game', () => {
  const p = new Profile({getItem() { throw Error('Unavailable') }, setItem() { throw Error('Quota') }})
  const m = new Match()
  m.score = 54800
  m.finish()
  assert.deepEqual(p.result(m,null),{rank:1,record:true,replay:false})
  assert.equal(p.saved,false)
  assert.equal(p.best('arcade'),m.score)
})
