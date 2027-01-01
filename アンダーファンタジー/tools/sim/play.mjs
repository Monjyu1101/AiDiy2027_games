import {Guide,want} from '../../src/sim/guide.js'
import {World} from '../../src/sim/world.js'
import {journey,depart} from '../../src/sim/journey.js'
import {shardCount,COUNT,code} from '../../src/sim/lands.js'
import {validSave} from '../../src/profile.js'

const has=k=>process.argv.includes('--'+k)
const param=k=>process.argv.find(s=>s.startsWith('--'+k+'='))?.split('=')[1]
const side=!has('low'),solo=has('solo')
const mode=param('mode')||'normal'
const stages=param('stage')?.split(',').map(Number)||Array.from({length:COUNT},(_,i)=>i)
let p=journey(mode)
const fmt=v=>typeof v==='number'?v.toFixed(2):'-'
const events=param('events')?.split(',')||['jump','wind','star','splash','hurt','vanish','wing','bounce','land','lamp','lost','dash','chest','clear','victory']
for(const stage of stages) {
  if(solo)p=journey(mode)
  p.unlocked=Math.max(p.unlocked,stage)
  depart(p,stage)
  const g=new World(p),bot=new Guide(side)
  if(has('empty')&&g.boss)continue
  if(has('empty'))g.foes=[]
  let seen=-5,t=0,tries=0,frames=0
  const start={...p.stats},hist=[]
  while(g.state!=='result' && frames++<18000) {
    if(g.state==='lost') {
      if(++tries>2)break
      g.retry()
      seen=-5;t=frames
      if(has('empty'))g.foes=[]
    }
    const key=bot.drive(g)
    g.step(key)
    const h=g.h
    if(h.x>seen+.1||g.arena){seen=h.x;t=frames}
    if(g.state==='play' && !has('base')) {
      const id=want(p)
      if(id)g.buy(id)
    }
    for(const e of g.read()) {
      if(!events.includes(e.type))continue
      const row=[g.time.toFixed(2),fmt(h.x),fmt(h.y),h.ground,e.type,e.kind||e.why||e.key||'',e.id??'',p.hp,bot.plan]
      hist.push(row)
      if(has('trace'))console.log(...row)
    }
    if(g.changed && !validSave(p))throw Error('invalid save '+JSON.stringify(p))
    g.changed=false
    if(!g.arena && frames-t>1250 && !has('long'))break
  }
  const ok=g.state==='result'
  console.log(code(stage),ok?'OK':g.state,fmt(g.h.x),fmt(g.h.y),g.h.ground,'time',fmt(p.run.time),'G',p.run.income,
    'kills',p.stats.kills-start.kills,'chests',p.stats.chests-start.chests,'stars',p.stars[stage],'dmg',p.stats.damage-start.damage,'falls',p.stats.falls-start.falls,'deaths',tries)
  if(!ok){process.exitCode=1;if(!has('trace')&&has('detail'))for(const a of hist.slice(-8))console.log(...a)}
}
if(!solo)console.log('earned',p.stats.gold,'spent',p.stats.spent,'stars',shardCount(p),'levels',Object.values(p.levels).join('/'))
