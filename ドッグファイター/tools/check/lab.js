import {normalizeInput} from '../../src/sim/battle.js'
import {demoInput} from '../../src/sim/pilots.js'

export async function install(app,{test,live}) {
  const view=app.view
  const tour=live?new (await import('./tour.js')).Tour(app):null
  // Monitor the in-game stereo mix, upstream of the muted playtest window.
  let meter,signal
  function audioInfo() {
    if(!meter)return
    const {ctx,mix,music,score,alert}=app.sound
    meter.getFloatTimeDomainData(signal)
    let peak=0,sum=0
    for(const x of signal) {
      peak=Math.max(peak,Math.abs(x))
      sum+=x*x
    }
    return {state:ctx.state,clock:ctx.currentTime,rate:ctx.sampleRate,bank:Object.keys(mix.samples||{}).length,
      song:music.src.split('/').pop(),position:music.currentTime,paused:music.paused,active:mix.active.size,alert,
      playing:[...score.tracks.values()].filter(t=>!t.audio.paused).length,
      peak,rms:Math.sqrt(sum/signal.length),reduction:mix.limiter.reduction}
  }
  function info() {
    const s=app.sim
    return {frames:app.frames,fps:app.fps,cap:app.cap,detail:app.quality.index,page:app.page,focus:app.menu.focusId,
      round:app.demoCycle,mission:s?.config.stage,mode:s?.mode,sim:s?.time,eye:app.director.mode,
      score:s?.score,hp:s?.player.hp,ammo:s?.player.ammo,remaining:s?.remaining,done:s?.result?.reason,
      textures:view.stats().textures,heaps:performance.memory?.usedJSHeapSize,view:view.stats(),audio:audioInfo(),...tour?.status()}
  }
  function control(cmd) {
    if(live&&cmd.audio&&!meter) {
      const sound=app.sound
      sound.mute=false
      app.unlock()
      meter=sound.ctx.createAnalyser()
      meter.fftSize=8192
      signal=new Float32Array(meter.fftSize)
      sound.output.connect(meter)
    }
    if(cmd.cap!=null){app.testCap=cmd.cap;app.quality.probe()}
    if(cmd.tour!=null)tour?.set(cmd.tour)
    if(cmd.action)app.action(cmd.action)
    if(cmd.key)app.key(cmd.key)
    if(cmd.demo!=null){app.demoCycle=cmd.demo;app.startDemo()}
    if(cmd.mode!=null){app.demoOverride=cmd.mode<0?null:cmd.mode;app.director.mode=cmd.mode}
    if(cmd.home)app.home()
    if(cmd.config)app.start(cmd.config)
    if(cmd.quality!=null)app.quality.set(cmd.quality)
    if(cmd.show!=null)app.showHud=cmd.show
  }
  if(live)window.live={info,test:control}
  if(!test)return
  function step(sec=0,input={}) {
    const forced=normalizeInput(input)
    let left=sec
    if(sec) {
      while(left>1e-8&&['demo','play','replay'].includes(app.page)) {
        const span=Math.min(1/30,left)
        app.simulate(span,forced)
        left-=span
        if(['demo','play','replay'].includes(app.page)) {
          if(left>0&&left<.15)app.drawFlight(span)
          else app.director.camera(app.sim,span,{shake:false})
        }
      }
    }
    app.frame(left||0,forced)
    return info()
  }
  function key(code) {app.key(code);return info()}
  window.check={app,view,info,key,step,control,bot:demoInput}
}
