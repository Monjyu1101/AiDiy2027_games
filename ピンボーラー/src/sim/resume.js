import {Playback, Recorder, validTape} from './replay.js'

// Save only the switches used to get here. No positions, scores or RNG
// internals from storage are ever written into the live physics objects.
export function validBreak(save, mode) {
  return !!save && Number.isSafeInteger(save.date) && save.date > 0 && save.date < 8e15 &&
    typeof save.table === 'boolean' && ['ready','live','drain'].includes(save.phase) &&
    Number.isSafeInteger(save.number) && save.number > 0 &&
    validTape(save.tape) && save.tape.mode === mode && save.tape.v >= 3 &&
    Array.isArray(save.tape.times) && Array.isArray(save.tape.moments)
}

export function saveBreak(recorder, match, table) {
  if (!recorder || !(match.stats.launches || match.charging)) return null
  const save = {
    date:Date.now(), table, phase:match.phase, number:match.number, tape:recorder.snapshot(match)
  }
  return validBreak(save, match.mode) ? save : null
}

const same = (a,b) => a.length === b.length && a.every((v,i) => v === b[i])

export function restoreBreak(save, mode) {
  if (!validBreak(save, mode)) return null
  const {tape,table} = save
  const player = new Playback(tape)
  const match = player.match
  const recorder = new Recorder(match)
  // Rebuild the precise (unrounded) time accumulator and the pending event at
  // the boundary. Repeated breaks must neither lose nor duplicate a highlight.
  const record = (m,bits) => recorder.record(m,bits)
  while (!player.finished) player.advance(record)
  if (match.phase !== save.phase || match.tick !== tape.end || match.score !== tape.score ||
      match.number !== save.number || !(match.stats.launches || match.charging)) return null
  const rebuilt = recorder.snapshot(match)
  if (!rebuilt || !same(tape.changes,rebuilt.changes) || !same(tape.times,rebuilt.times) ||
      !same(tape.moments,rebuilt.moments)) return null
  return {match,recorder,table}
}
