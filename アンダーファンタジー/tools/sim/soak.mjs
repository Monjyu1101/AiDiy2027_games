// Deterministic reliability run. Interrupt an actual input-driven route with
// purchases, competing inputs, short shopping previews, deaths and restarts.
import assert from 'node:assert/strict'
import {journey,depart} from '../../src/sim/journey.js'
import {Guide,want} from '../../src/sim/guide.js'
import {World} from '../../src/sim/world.js'
import {Preview} from '../../src/sim/preview.js'
import {COUNT} from '../../src/sim/lands.js'
import {GOODS,MODES} from '../../src/sim/items.js'
import {Profile,validSave} from '../../src/profile.js'
import {stream} from '../../src/math.js'
import {DASH,RIGHT,JUMP,ATTACK,MAGIC} from '../../src/sim/keys.js'

const seeds=Number(process.argv.find(arg=>arg.startsWith('--seeds='))?.slice(8)||3)
if(!Number.isInteger(seeds)||seeds<1||seeds>100)throw Error('use --seeds=1 to 100')
const counts={courses:0,steps:0,previews:0,saves:0,loads:0,lootOnReload:0,purchases:0,falls:0,deaths:0}
function verify(g){
  for(const body of [g.h,...g.foes,...g.shots]){
    if(!Number.isFinite(body.x)||!Number.isFinite(body.y))throw Error('nonfinite location')
  }
  assert.ok(g.h.x>=0&&g.h.x<=g.map.width)
  assert.equal(g.data.gold+g.data.stats.spent,g.data.stats.gold)
  assert.ok(validSave(g.data))
}

for(let seed=1;seed<=seeds;seed++){
  const rng=stream(51267+seed*77)
  const books=new Map()
  const store={getItem:key=>books.get(key)??null,setItem:(k,v)=>books.set(k,v)}
  let profile=new Profile(store)
  for(const [id,d] of MODES.entries()){
    profile.select(id)
    let p=journey(d.key)
    for(let n=0;n<COUNT;n++){
      counts.courses++
      p.unlocked=n
      assert.ok(depart(p,n))
      let g=new World(p),bot=new Guide()
      let injected=0,stop=0,reloaded=false
      const save=()=>{
        verify(g)
        assert.ok(profile.save(g.data))
        g.changed=false
        counts.saves++
      }
      for(let i=0;i<5600;i++){
        if(g.state==='result')break
        if(g.state==='lost'){
          assert.ok(g.retry())
          bot=new Guide()
        }
        if(i>=stop&&rng()<.013){
          injected=[RIGHT|ATTACK,JUMP|RIGHT|DASH,RIGHT|MAGIC,Math.floor(rng()*256),0][Math.floor(rng()*5)]
          stop=i+Math.floor(rng()*30)+3
        }
        g.step(i<stop?injected:bot.drive(g))
        counts.steps++
        g.read()
        if(g.state==='play'){
          const id=want(p)
          if(id&&rng()<.42)assert.ok(g.buy(id))
          if(i%221===0){
            const good=GOODS[Math.floor(rng()*GOODS.length)]
            const view=Preview.open(g,'item-'+good.key)
            if(view){
              const before=JSON.stringify([p,g.h,g.foes,g.shots,g.random.state()])
              for(let j=0;j<123&&!view.done;j++)view.game.step(j%43===0?RIGHT|MAGIC:RIGHT|ATTACK)
              verify(view.game)
              assert.equal(JSON.stringify([p,g.h,g.foes,g.shots,g.random.state()]),before)
              counts.previews++
            }
          }
        }
        if(g.changed||i%240===0)save()
        if(!reloaded&&g.state==='play'&&i>128&&p.run.loot.length){
          save()
          profile=new Profile(store)
          const copy=profile.read()
          assert.deepEqual(copy,p)
          assert.equal(profile.settings.slot,id)
          p=copy
          g=new World(p)
          bot=new Guide()
          verify(g)
          counts.loads++
          counts.lootOnReload+=p.run.loot.length
          reloaded=true
        }
      }
      save()
    }
    for(const k of ['purchases','falls','deaths'])counts[k]+=p.stats[k]
  }
  console.log('seed',seed,JSON.stringify(counts))
}
assert.ok(counts.loads>0&&counts.lootOnReload>=counts.loads&&counts.previews>0)
