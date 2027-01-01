import {bandit} from './pilots.js'
import {lock,MISSILES} from './weapons.js'
import {RAD,clamp} from '../math.js'

// These are individual opponents, not simultaneous targets. They use
// the same turn, ammunition, visibility and hit tests as other bandits.
export const ACES=Object.freeze([
  {name:'ORCA', bearing:7, yaw:169, offset:94, distance:3040, hp:156, pace:1, skill:0, flares:1,
    hint:'オルカは低空から接近。正面ですれ違う前に射撃を。'},
  {name:'KITE', bearing:-76, yaw:207, offset:709, distance:3220, hp:195, pace:1.13, skill:1, flares:1,
    hint:'カイトは上昇して切り返す。見越し照準を狙え。'},
  {name:'FALCON', bearing:131, yaw:163, offset:-225, distance:2950, hp:234, pace:1.23, skill:2, flares:2,
    hint:'最後のファルコンはフレアを2回使う。近距離で仕留めろ。'}
])
export function startDuel(sim) {
  const index=sim.stats.kills,def=ACES[index],p=sim.player
  const inward=Math.hypot(p.pos.x-sim.centre.x,p.pos.z-sim.centre.z)>9350
  const a=inward?Math.atan2(sim.centre.x-p.pos.x,p.pos.z-sim.centre.z):p.heading+def.bearing*RAD
  const x=p.pos.x+Math.sin(a)*def.distance
  const z=p.pos.z-Math.cos(a)*def.distance
  const y=Math.max(sim.terrain.at(x,z)+665,clamp(p.pos.y+def.offset,760,7190))
  sim.mission.pace=def.pace
  const e=bandit(sim,{x,y,z,heading:a+def.yaw*RAD,id:index+1,leader:true})
  Object.assign(e,{rival:def.name,hp:def.hp,maxHp:def.hp,style:def.skill,clock:1.37,counter:def.flares,
    ammo:2+index,fireWait:1.96,launchWait:1.52})
  sim.enemies=[e]
  sim.rival=def
  sim.target=null
  sim.manualLock=sim.lockTime=0
  sim.hostileWait=2.11
  sim.nextWaveAt=0
  sim.fireAllowed=true
  sim.incoming=null
  sim.threat=false
  lock(sim,false,0)
  if(index>0)sim.emit('duel',{name:def.name,hint:def.hint})
}
export function betweenDuels(sim) {
  sim.nextWaveAt=sim.time+3.47
  sim.fireAllowed=false
  sim.incoming=null
  sim.comboTime=0
  const p=sim.player
  const recovery=Math.min(10,100-p.hp),ammo=Math.min(2,MISSILES-p.ammo)
  p.ammo+=ammo
  p.hp+=recovery
  p.jam=false
  p.heat=0
  p.flareWait=0
  sim.emit('pit',{recovery,ammo})
}
export function duelTick(sim) {
  if(!sim.nextWaveAt)return
  sim.bullets.length=0
  sim.missiles.length=0
  sim.incoming=null
  if(sim.time>=sim.nextWaveAt)startDuel(sim)
}
