import {Guide,want} from '../../src/sim/guide.js'
import {journey,depart,outfit} from '../../src/sim/journey.js'
import {PINS,tryPin} from '../../src/sim/charms.js'
import {purchase,offer} from '../../src/sim/items.js'
import {COUNT,shardCount} from '../../src/sim/lands.js'
import {World} from '../../src/sim/world.js'
import {validSave} from '../../src/profile.js'

// For the development trailer, obtain real inventory for each scene by
// taking a fresh book through all stages. There are no position changes,
// combat shortcuts, free items or artificial balances in these replays.
export function runCampaign(observe=null) {
  const p=journey(),books=[],shops=[]
  for(let i=0;i<COUNT;i++){
    if(i===COUNT-1&&shardCount(p)<24) {
      for(let j=0;j<i;j++){
        if(j%3===2||p.stars[j]===7)continue
        depart(p,j)
        const second=new World(p),scout=new Guide()
        for(let t=0;t<14400&&second.state==='play';t++) {
          second.step(scout.drive(second))
          second.read()
        }
        if(second.state!=='result')throw Error('revisit '+j)
      }
    }
    if(!depart(p,i))throw Error('locked '+i)
    if(i>0&&i%3===0){
      const pin=PINS[i/3-1]
      shops[i]=structuredClone(p)
      if(!tryPin(p,pin.id))throw Error('pin '+i+', gold '+p.gold)
    }
    if(i>0){
      for(let k=0;k<32;k++) {
        const id=want(p)
        const budget=i%3===2?[40,82,135,0][Math.floor(i/3)]:0
        if(!id || p.gold-offer(p,id).price<budget||!purchase(p,id))break
      }
    }
    if(!outfit(p,[0,0,0,1,1,1,2,2,2,3,3,shardCount(p)===24?5:4][i]))throw Error('clothing '+i+', stars '+shardCount(p))
    books.push(structuredClone(p))
    const g=new World(p),pilot=new Guide()
    for(let t=0;t<14400&&g.state==='play';t++) {
      g.step(pilot.drive(g))
      if(!i&&p.gold>=8&&!p.levels.blade)g.buy('blade')
      const events=g.read()
      if(observe)observe(i,t,g,events)
    }
    if(g.state!=='result'||!validSave(p))throw Error('could not record '+i+' ('+g.state+' / '+g.h.x+')')
  }
  return {books,shops,completed:p}
}
