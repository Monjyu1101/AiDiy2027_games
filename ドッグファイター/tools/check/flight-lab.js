import {Director} from '../../src/render/director.js'
import {Battle,normalizeInput,DT} from '../../src/sim/battle.js'
import {demoInput} from '../../src/sim/pilots.js'
import {HUD} from '../../src/ui/hud.js'

export function fly(view) {
  const d=new Director(view),keys=new Set()
  const canvas=document.querySelector('#hud')
  const hud=new HUD(canvas)
  let sim,acc=0,prev=performance.now(),last=prev,frames=0,rc=0,fps=0,mission=0,round=0,demo=true,pause=false,show=true
  let info='',timer=0,end=0
  function resize() {
    hud.resize(innerWidth,innerHeight)
    view.resize(innerWidth,innerHeight,670)
  }
  function restart() {
    d.reset()
    hud.reset()
    sim=new Battle(view.assets.field,{stage:mission,difficulty:round%2,seed:9103+round,paint:round%3},e=>{
      d.effects.event(e,sim)
      hud.event(e,sim)
      const text={launch:'FOX 2    /    ミサイル発射',kill:'SPLASH    /    敵機撃墜',damage:'被弾',lock:'LOCK ON',
        incoming:'ミサイル接近',flare:'FLARE',overheat:'機銃冷却中',evade:'回避成功'}[e.type]
      if(text){info=text;timer=1.19}
    })
    info=sim.mission.title
    timer=2.4
    end=0
  }
  addEventListener('keydown',e=>{
    keys.add(e.code)
    if(e.repeat)return
    if(e.code==='Enter'){demo=false;restart()}
    if(e.code==='Escape'){demo=true;restart()}
    if(e.code==='KeyP')pause=!pause
    if(e.code==='KeyH')show=!show
    if(e.code==='KeyV')d.mode=(d.mode+1)%3
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('blur',()=>keys.clear())
  addEventListener('resize',resize)
  resize()
  restart()
  const pressed=k=>Number(keys.has(k))
  function status() {
    hud.draw(sim,d,{demo,hide:!show,hints:true,time:sim.time+end})
    if(sim.result||pause) hud.g.pill(pause?'PAUSE':sim.result.won?'MISSION CLEAR':'SHOT DOWN',hud.w*.5,hud.h*.37,27)
  }
  function frame(now){
    if (now-prev<28) {requestAnimationFrame(frame);return}
    const dt=Math.min(.093,(now-prev)*.001)
    prev=now
    frames++
    if(now-last>1500){fps=(frames-rc)*1000/(now-last);last=now;rc=frames}
    if(!pause) {
      acc+=dt;timer-=dt
      while(acc>=DT&&!sim.result){
        const i=demo?demoInput(sim):{pitch:pressed('KeyS')-pressed('KeyW'),roll:pressed('KeyD')-pressed('KeyA'),yaw:pressed('KeyE')-pressed('KeyQ'),
          throttle:pressed('ShiftLeft')-pressed('ControlLeft'),follow:pressed('KeyR'),missile:pressed('KeyF'),gun:pressed('Space'),flare:pressed('KeyC'),level:pressed('KeyL')}
        sim.step(normalizeInput(i))
        acc-=DT
      }
      if(sim.result) {
        end+=dt;acc=0
        if(end>2.2&&demo){round++;mission=round%4;restart()}
      }
      if(demo&&sim.time>98){round++;mission=round%4;restart()}
      if(demo) d.mode=sim.time%27>22?2:sim.time%27<10?1:0
      d.show(sim,dt,{time:sim.time+end})
    }
    status()
    requestAnimationFrame(frame)
  }
  window.live={
    info:()=>({frames,fps,mission,round,demo,sim:sim.time,hp:sim.player.hp,remaining:sim.remaining,score:sim.score,view:view.stats(),limited:30}),
    test:cfg=>{if(cfg?.mode!=null)d.mode=cfg.mode;if(cfg?.mission!=null){mission=cfg.mission;restart()}}
  }
  requestAnimationFrame(frame)
}
