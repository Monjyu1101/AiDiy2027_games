import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match, FIRE} from '../src/sim/match.js'
import {Pilot} from '../src/sim/pilot.js'
import {Recorder,Playback} from '../src/sim/replay.js'
import {saveBreak,restoreBreak,validBreak} from '../src/sim/resume.js'
import {Profile} from '../src/profile.js'

function disk() {
  const rows = new Map()
  return {
    getItem(key) { return rows.get(key) ?? null },
    setItem(key, value) { rows.set(key, String(value)) }
  }
}

function run(mode,stops) {
  let m = new Match({mode,seed:51}), recorder = new Recorder(m)
  const pilot = new Pilot(m.seed,.86)
  const data = disk()
  const seen = new Set()
  assert.equal(saveBreak(recorder,m,true),null)
  while (m.phase !== 'over' && m.tick<84000) {
    const bits = mode==='arcade' && m.time>40 && m.phase!=='ready' ? 0 : pilot.read(m)
    if (m.tick===8157 || m.tick===8821) m.slow = !m.slow
    recorder.record(m,bits)
    m.step(bits)
    if (!stops || m.phase==='over') continue
    const step = m.charging ? 'charge' : m.balls.length===3 ? 'rush' : m.events.some(e=>e.type==='ring') ? 'award' :
      m.ball.ride ? 'rail' : m.ball.boostLine ? 'boost' : m.stats.launches ? m.phase : null
    if (!step || seen.has(step)) continue
    seen.add(step)
    const table = !!(m.tick%2)
    const save = saveBreak(recorder,m,table)
    assert.ok(validBreak(save,mode))
    assert.ok(new Profile(data).storeBreak(mode,save))
    const profile = new Profile(data)
    const loaded = restoreBreak(profile.slots[mode],mode)
    assert.equal(loaded.table,table)
    assert.equal(JSON.stringify(loaded.match),JSON.stringify(m))
    assert.deepEqual(loaded.recorder,recorder)
    assert.ok(profile.storeBreak(mode,null))
    assert.ok(!new Profile(data).slots[mode])
    m = loaded.match
    recorder = loaded.recorder
  }
  assert.equal(m.phase,'over')
  assert.equal(saveBreak(recorder,m,true),null)
  const tape = recorder.close(m)
  const player = new Playback(tape)
  player.seek(tape.end)
  assert.ok(player.accurate)
  return {tape,seen}
}

for (const mode of ['arcade','time']) test(mode+' resumes accurately including charge, gates, boost, multiball and the entire final replay', () => {
  const {tape,seen} = run(mode,true)
  for (const step of ['charge','live','rail','award','rush','boost']) assert.ok(seen.has(step),step)
  if (mode==='arcade') assert.ok(seen.has('drain') && seen.has('ready'))
  assert.deepEqual(tape,run(mode,false).tape)
})

test('invalid data never restores an altered score, skips ahead or crosses modes',() => {
  const m = new Match(), rec = new Recorder(m)
  for(let i=0;i<250;i++) {
    rec.record(m,FIRE)
    m.step(FIRE)
  }
  const save = saveBreak(rec,m,true)
  const load = slot => restoreBreak(slot,'arcade')
  assert.equal(restoreBreak(save,'time'),null)
  assert.equal(load(null),null)
  assert.equal(load({...save,phase:'drain'}),null)
  assert.equal(load({...save,number:8}),null)
  for (const delta of [{v:419},{end:999999},{score:918273},{changes:[88]},{changes:[0]},{moments:[24]}]) {
    assert.equal(load({...save,tape:{...save.tape,...delta}}),null)
  }
  const data=disk(), profile = new Profile(data)
  assert.ok(profile.storeBreak('arcade',save))
  assert.ok(!profile.storeBreak('time',save))
  assert.ok(!profile.storeBreak('practice',save))
  data.setItem = () => {throw Error('disk full')}
  assert.ok(!profile.storeBreak('arcade',null))
  assert.equal(profile.slots.arcade,save)
  assert.ok(load(new Profile(data).slots.arcade))
  assert.equal(saveBreak(null,m,false),null)
  rec.available=false
  assert.equal(saveBreak(rec,m,false),null)
})
