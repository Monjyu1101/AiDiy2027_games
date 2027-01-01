import {drive} from '../../src/sim/pilot.js'
import {road,clamp} from '../../src/sim/track.js'

// A test rider sees the target line a fraction of a second ahead.
// No teleporting or direct edits to physics, target scores, or gate state.
export function ride(race){
  const controls=drive(race)
  if(!race.trial)return controls
  const b=race.me
  const target=race.trial.lineAt(b.s+b.v*.59)
  const demand=road(b.s+b.v*.11).k*b.v*b.v
  controls.steer=clamp((target-b.d)*.34-b.side*.105+demand*.034,-1,1)
  return controls
}
