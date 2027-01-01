import {runCampaign} from './replay.js'
import {Guide} from '../../src/sim/guide.js'
import {journey,outfit} from '../../src/sim/journey.js'
import {RIGHT,ATTACK,JUMP} from '../../src/sim/keys.js'
import {clamp,ease} from '../../src/math.js'

export async function prepareReel(lab,fps) {
  const a=lab.app
  lab.clean()
  a.sandbox=true
  a.update=()=>{}
  a.clock=0
  a.settings.quality=3
  a.settings.touch=2
  a.settings.shake=false
  a.resize()
  await a.audio.ready
  if(!a.audio.enabled)throw Error('Audio not initialized')
  const {books,shops}=runCampaign()
  const log=[],music=[{t:0,track:'title'}]
  let frame=0,stage='',pilot,step=0,clock=0,first,paid
  a.audio.observe=e=>music.push({t:frame/fps,...e})
  const go=data=>{
    pilot=new Guide()
    step=0
    a.start(structuredClone(data))
  }
  const trace=(target,buttons,omit=false)=>{
    const g=a.game
    const n=Math.floor(target+1e-7)
    while(step<n){
      if(g.state!=='play')throw Error('Unexpected '+g.state+' in '+stage)
      const x=buttons?buttons(step):pilot.drive(g)
      g.step(x)
      const events=g.read()
      if(!omit){
        a.events(events)
        for(const e of events) if(['scatter','coin','star','wind','arena','pin','hit','bounce','echo','wing'].includes(e.type))
          log.push([frame/fps,stage,e.type,e.amount||e.value||e.key,g.data.gold])
      }
      step++
    }
    if(!omit)a.audio.footsteps(g.h)
  }
  const clips=[]
  let total=0
  const shot=(name,seconds,show)=>{
    const n=Math.round(seconds*fps)
    clips.push({name,begin:total,end:total+n,show})
    total+=n
  }
  shot('title',2.05,(t)=>{
    if(first)a.home()
    if(Math.floor(t*fps)===Math.round(fps*1.85))a.cue('select')
  })
  shot('coins',3.65,(t)=>{
    if(first){go(journey());a.cue('depart')}
    // Hold on the first drop for a half-speed replay. Money still has
    // to travel back to the hero before the menu can spend it.
    const sec=Math.max(0,t-.34)
    const tick=Math.min(108,sec*120)+clamp((sec-.9)*60,0,104)+Math.max(0,(sec-.9-104/60)*120)
    trace(tick,i=>i<72?RIGHT:i<150?RIGHT|ATTACK:0)
    a.draw(1/fps)
  })
  shot('sword',2.8,t=>{
    if(first) {
      if(a.game.data.gold!==8||a.game.data.stats.kills!==1)throw Error('first order')
      a.act('shop')
      paid=false
    }
    if(t>=1.37&&!paid){
      a.act('buy')
      if(a.game.data.gold!==0||a.game.data.levels.blade!==1)throw Error('upgrade')
      paid=true
    }
  })
  shot('second',2.95,t=>{
    if(first){a.back();step=0}
    trace(Math.max(0,t-.19)*120,i=>i<86?RIGHT:i<173?RIGHT|ATTACK:RIGHT|JUMP)
    a.draw(1/fps)
  })
  shot('mona',3.1,t=>{
    if(first){
      go(books[0])
      trace(1030,()=>{
        const g=a.game,p=g.data
        if(!p.levels.blade&&p.gold>=8)g.buy('blade')
        return g.h.x<47.46?pilot.drive(g):0
      },true)
      if(!a.game.nearMona)throw Error('could not reach the flying book')
      a.view.snap=true
    }
    trace(1030+120*t,()=>0)
    const k=ease(clamp(t/1.66,0,1))
    a.draw(1/fps,{height:7.85-4.08*k,x:49.13-.22*k,y:2.84-.6*k,turn:.08*k,snap:true})
  })
  shot('boots',1.78,t=>{
    if(first){a.act('shop');paid=false}
    if(t>.54&&!paid){a.menu.focus('item-wing');paid=true}
  })
  let frozen
  shot('try',2.76,t=>{
    if(first) {
      frozen=JSON.stringify([a.game.h,a.game.data,a.game.foes])
      a.act('preview')
      if(!a.preview||!a.game.data.levels.wing)throw Error('try the boots')
      step=0
      a.view.snap=true
    }
    trace(120*t,i=>i<25?0:RIGHT|(i<76||i>84&&i<141?JUMP:0)|(i>=142?ATTACK:0))
    a.draw(1/fps)
  })
  shot('rewind',2.03,t=>{
    if(first){
      a.act('shop')
      if(frozen!==JSON.stringify([a.game.h,a.game.data,a.game.foes]))throw Error('restore frozen time')
      paid=false
    }
    if(t>1.01&&!paid){
      a.act('buy')
      if(a.game.data.levels.wing!==1)throw Error('keep the boots')
      paid=true
    }
  })
  shot('honey',4.15,t=>{
    if(first)go(books[3])
    trace(120*t)
    a.draw(1/fps)
  })
  shot('chime',4.45,t=>{
    if(first)go(books[6])
    trace(120*t)
    a.draw(1/fps)
  })
  shot('brooch',2.9,t=>{
    if(first){
      go(shops[9])
      outfit(a.game.data,3)
      a.act('shop')
      a.act('rack')
      a.menu.focus('pin-echo',true)
      paid=false
    }
    if(t>=1.54&&!paid) {
      a.act('buy')
      if(a.game.data.pin!=='echo')throw Error('ornament')
      paid=true
    }
  })
  shot('luna',4.16,t=>{
    if(first){a.back();step=0}
    trace(t*120)
    a.draw(1/fps)
  })
  shot('portrait',3.1,t=>{
    if(first) {
      go(books[11])
      a.photo.enter()
      a.photo.el.classList.add('plain')
    }
    const pose=a.photo.pose,k=ease(t/3.1)
    pose.turn=.816-1.057*k
    pose.tilt=.151-.154*k
    pose.height=4.41-1.18*k
    pose.y=1.09+.07*k
    a.photo.draw()
  })
  shot('dragon',6.22,t=>{
    if(first) {
      a.photo.exit()
      trace(264,undefined,true)
      a.view.snap=true
    }
    trace(264+t*120)
    a.draw(1/fps)
  })
  shot('return',2.37,t=>{
    if(first){a.cue('open');a.home()}
  })
  const timing=new WeakMap()
  const stamp=document.createElement('canvas')
  stamp.width=16
  stamp.height=2
  stamp.style.cssText='position:fixed;inset:auto auto 0 0;width:16px;height:2px;z-index:500'
  document.body.append(stamp)
  const painter=stamp.getContext('2d',{alpha:false})
  const render=i=>{
    frame=i
    clock=a.clock=i/fps
    const active=clips.find(c=>i>=c.begin&&i<c.end)
    if(!active)throw Error('frame '+i)
    first=active.begin===i
    stage=active.name
    active.show((i-active.begin)/fps)
    if(a.page==='shop')a.menu.tick(clock)
    // Drive CSS sparkle and shop animations from the same clock.
    for(const animation of document.getAnimations()){
      if(!timing.has(animation)) {animation.pause();timing.set(animation,clock)}
      animation.currentTime=(clock-timing.get(animation))*1000
    }
    // Each BGRA frame is checked against this strip before encoding.
    // The final crop removes both extra rows.
    for(let bit=0;bit<16;bit++){
      painter.fillStyle=(i+1)&(1<<bit)?'#fff':'#000'
      painter.fillRect(bit,0,1,2)
    }
    if(first)return [stage,i,a.game?.data.stage??-1]
    return false
  }
  return {
    total,rate:fps,render,log,
    chapters:clips.map(({name,begin,end})=>({name,begin,end})),
    async mix(){
      const seconds=total/fps
      music.push({t:seconds-.41,volume:0})
      return {...await lab.mix(a.audio,music,seconds,{master:83,music:57,effects:76}),music,log}
    }
  }
}
