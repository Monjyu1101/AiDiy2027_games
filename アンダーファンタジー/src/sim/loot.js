import {clamp} from '../math.js'
import {DT} from './keys.js'
import {beneath} from './motion.js'
import {maxHealth,pullRange} from './items.js'
import {OUTFITS,shardCount} from './lands.js'

export function scatter(g,at,value,treasure=false) {
  // Denominations are represented as real moving objects. The wallet is
  // credited only when collect() is called, never at the time of the kill.
  let left=value
  const amounts=[]
  while(left>0) {
    const coin=left>=23 ? 10 : left>=9 || (value>12 && left>=5) ? 5 : 1
    amounts.push(coin)
    left-=coin
  }
  for(const [i,v] of amounts.entries()) {
    const f=amounts.length>1? i/(amounts.length-1) : .5
    const plume=Math.sin(f*Math.PI)
    g.data.run.loot.push({
      x:at.x, y:at.y+(treasure?.67:.57), v, vx:(f-.5)*8.68+(g.random()-.5)*.46,
      vy:6.85+plume*1.81+g.random()*.46+(treasure?.87:0), age:0, bounces:0, magnet:false
    })
  }
  g.emit('scatter',at,{value})
}

export function open(g,i) {
  const {data:p,map} = g
  if(p.run.chests.includes(i)) return
  const t=map.chests[i]
  p.run.chests.push(i)
  p.stats.chests++
  scatter(g,t,t.worth,true)
  g.emit('chest',t,{id:i,value:t.worth})
  g.changed=true
}

function collect(g,c,value) {
  const p=g.data
  p.gold+=value
  p.stats.gold+=value
  p.run.income+=value
  g.emit('coin',c,{value})
  if (!p.seen.shop && p.gold>=8) {
    p.seen.shop=true
    g.emit('afford',g.h)
  }
  g.changed=true
}

export function claimAll(g) {
  const a=g.data.run.loot
  if(!a.length) return
  const n = a.reduce((sum,c)=>sum+c.v,0)
  a.length=0
  collect(g,g.h,n)
}

function roll(g,c) {
  const prev=c.y
  c.vy-=18*DT
  c.x=clamp(c.x+c.vx*DT,.6,g.map.width)
  c.y+=c.vy*DT
  if(c.vy<0) {
    const t=beneath(g,c.x,prev-.155,0)
    if(t && c.y<=t.y+.16) {
      c.y=t.y+.16
      if (c.vy<-1.3) {
        c.vy*=-.44
        c.vx*=.67
        if (c.bounces++===0) g.emit('clink',c)
      } else {
        c.vy=0
        c.vx*=.92
      }
    }
  }
}

function attract(c,h,d) {
  const speed = Math.max(10,d*5.8)*DT / Math.max(.001,d)
  c.x+=(h.x-c.x)*speed
  c.y+=(h.y+.72-c.y)*speed
}

export function treasure(g,use) {
  const {map,h,data:p}=g, run=p.run
  const coins=run.loot
  const reach=pullRange(p)
  for(let i=coins.length-1;i>=0;i--) {
    const c=coins[i]
    c.age+=DT
    const d=Math.hypot(c.x-h.x,c.y-h.y-.72)
    // Remember passing the drop even at dash speed. Let the fountain
    // open above the hood before the coins turn towards the traveler.
    if (d<reach || c.y< -2.3 || c.age>9 || g.bossDown) c.magnet=true
    if(c.magnet && c.age>=.45) {
      if (d<.42) {
        collect(g,c,c.v)
        coins.splice(i,1)
      } else attract(c,h,d)
    } else roll(g,c)
  }

  for (const c of g.lines) {
    if(c.taken || Math.abs(c.x-h.x)>reach+.6) continue
    const d = Math.hypot(c.x-h.x,c.y-h.y-.72)
    if (d<.48) {
      c.taken=true
      run.coins.push(c.id)
      collect(g,c,c.value)
    } else if (d<Math.max(.85,reach-1.08)) {
      attract(c,h,d)
    }
  }
  for (const [i,t] of map.stars.entries()) {
    const bit=1<<i
    if(p.stars[p.stage]&bit || Math.hypot(h.x-t.x,h.y+.75-t.y)>1.04) continue
    p.stars[p.stage]|=bit
    const count=shardCount(p),unlock=OUTFITS.find(d=>d.need===count)
    p.mana=Math.min(100,p.mana+25)
    g.emit('star',t,{id:i,count,unlock:unlock?.name})
    g.changed=true
  }
  g.nearChest=-1
  for(const [i,t] of map.chests.entries()) {
    if(!run.chests.includes(i) && Math.hypot(h.x-t.x,h.y-t.y-.1)<1.46) {
      if(use) open(g,i)
      else g.nearChest=i
    }
  }
  for (const [i,t] of map.lamps.entries()) {
    // A high route (or an extra jump) should never skip a recovery point.
    if(i<=run.lamp || Math.abs(t.x-h.x)>.79 || h.y<t.y-.65) continue
    run.lamp=i
    p.hp=maxHealth(p)
    p.mana=100
    g.emit('lamp',t,{id:i})
    g.changed=true
  }
}
