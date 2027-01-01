import {clamp,RAD} from '../math.js'
import {bandit} from './pilots.js'
import {MISSILES,lock} from './weapons.js'

export const RUSH_TIME=180
const approach=[[-8,62],[42,-28,153],[-38,47,-157,121],[16,111,-91,169,-34],[0,-62,61,-139,137,33]]

// Score attack is one continuous sortie. Rebuild a wave around the
// player's current location, pushing spawns inward near the map edge.
export function startWave(sim) {
  const p=sim.player
  sim.wave++
  const n=sim.wave
  const pattern=approach[Math.min(n-1,approach.length-1)]
  sim.remaining=sim.mission.count=pattern.length
  sim.mission.pace=Math.min(1.19,.76+n*.056)
  const nearBorder=Math.hypot(p.pos.x-sim.centre.x,p.pos.z-sim.centre.z)>9700
  const facing=nearBorder?Math.atan2(sim.centre.x-p.pos.x,p.pos.z-sim.centre.z):p.heading
  const yaw=(sim.random()-.5)*.32
  sim.enemies=pattern.map((angle,i)=>{
    const a=facing+yaw+(n%2?1:-1)*angle*RAD
    const d=(i===0?2360:3220)+sim.random()*(i===0?620:1770)
    const x=p.pos.x+Math.sin(a)*d,z=p.pos.z-Math.cos(a)*d
    const y=Math.max(sim.terrain.at(x,z)+570,clamp(p.pos.y+(sim.random()-.49)*1120,750,6590))
    const heading=a+Math.PI+(sim.random()-.5)*1.63
    const leader=i===pattern.length-1&&n%3===0
    const jet=bandit(sim,{id:i+1,x,y,z,heading,leader})
    jet.trailId=n*10+jet.id
    if(sim.config.difficulty===1&&i!==0&&i%3===1&&n>=2)jet.counter=1
    jet.clock=1.41+sim.random()*1.8
    return jet
  })
  sim.target=null
  sim.manualLock=sim.lockTime=0
  sim.hostileWait=Math.max(3.67,7.25-n*.61)
  sim.nextWaveAt=0
  sim.fireAllowed=true
  sim.rockets=n>=2
  lock(sim,false,0)
  if(n>1)sim.emit('wave',{wave:n,leader:n%3===0})
}

export function waveClear(sim) {
  const p=sim.player
  sim.nextWaveAt=sim.time+3.7
  sim.clearedWaves++
  sim.fireAllowed=false
  const recovery=Math.min(15,100-p.hp)
  p.hp+=recovery
  p.heat=0
  p.jam=false
  p.ammo=MISSILES
  p.flareWait=0
  sim.comboTime=0
  const bonus=Math.round(Math.min(2000,sim.wave*360)*sim.difficulty.score)
  sim.score+=bonus
  sim.emit('resupply',{bonus,recovery})
}

export function rushTick(sim) {
  if(sim.time>=RUSH_TIME) {
    sim.finish('clear')
    return
  }
  if(sim.nextWaveAt) {
    sim.bullets.length=0
    sim.missiles.length=0
    sim.incoming=null
    if(sim.time>=sim.nextWaveAt)startWave(sim)
  }
  if(sim.time===150||sim.time===170)sim.emit('timeWarning',{seconds:RUSH_TIME-sim.time})
}
