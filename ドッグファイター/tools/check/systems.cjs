'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')

module.exports=async({run,delay,snap,report,win,until,output,has})=>{
  const wc=win.webContents
  wc.setAudioMuted(true)
  const cmd=(code)=>run('(()=>{const {app:a,step,key}=check;'+code+';return check.info()})()')
  const photo=async(name)=>{
    if(has('quick'))return
    await run('void document.body.offsetHeight')
    wc.invalidate()
    await delay(112)
    await wc.capturePage(undefined,{stayHidden:true})
    await snap(name,196)
  }
  const verify=async (name,code)=>{
    const result=await run('(()=>{const {app:a,step,key}=check;'+code+'})()')
    report('CHECK',name,result)
    assert.equal(result,true,name+' '+JSON.stringify(result))
  }
  await verify('isolated renderer',`return typeof require==='undefined'&&typeof process==='undefined'&&
    location.protocol==='file:'&&Object.keys(window.desktop).length===4&&a.sound.bank?.byteLength>2000000`)
  await cmd(`a.home();a.profile.checkpoint=null;a.profile.settings.quality=0;a.profile.settings.assist=0;
    a.profile.settings.difficulty=1;a.profile.settings.view=0;a.profile.settings.flip=0;a.profile.settings.rate=0`)
  await verify('game title',`return document.title==='ドッグファイター'&&
    document.querySelector('.hero h1')?.textContent==='ドッグファイター'`)
  assert.equal(win.getTitle(),'ドッグファイター')
  await wc.insertCSS('*,:before,:after{animation:none!important;transition:none!important}')
  if(has('supply')) {
    await cmd(`a.start({mode:'campaign',stage:0,hp:68,assist:0});a.quality.set(3);step(1.45)`)
    await photo('supply-approach')
    await verify('supply gate in sight',`step(.05,{missile:true});step(2.4)
      return a.sim.supplyGates.length===4&&a.sim.player.ammo===7&&a.director.supplies.list[0].visible`)
    await photo('supply-close')
    await cmd(`step(2.45)`)
    await photo('supply-entry')
    await verify('repair / reload / cool',`step(1.85);step(.66,{gun:true});step(.26)
      const {player:p,lastSupply:e,supplyGates:g,time}=a.sim
      if(e&&e.ammo===1&&e.recovery===25&&e.cooled&&p.ammo===8&&p.hp===93&&p.heat===0&&
        g[0].readyAt>time+29&&g[1].readyAt===0)return true
      return {e,hp:p.hp,ammo:p.ammo,heat:p.heat,time}`)
    await photo('supply-complete')
    // Fly a second approach while this gate is recharging.
    await cmd(`step(2.6);const s=a.sim,p=s.player,g=s.supplyGates[0]
      p.pos.copy(g.pos).addScaledVector(g.dir,-1600);p.last.copy(p.pos)
      a.director.reset(0);step(.1)`)
    await photo('supply-recharging')
    await verify('no second supply during cooldown',`const first=a.sim.lastSupply
      step(8.4);return a.sim.lastSupply===first&&a.sim.supplyGates[0].readyAt>a.sim.time`)
    await cmd(`a.start({mode:'battle',stage:1,sky:1});a.director.reset(1);step(2.8)`)
    await photo('supply-cockpit')
    await cmd(`a.start({mode:'campaign',stage:2,hp:41});step(2.4)`)
    await photo('supply-rain')
    await cmd(`a.start({mode:'campaign',stage:3});step(4.4)`)
    await photo('supply-dawn')
    await cmd(`a.start({mode:'campaign',stage:0,hp:49});step(3.1,{yaw:1,roll:1})`)
    await photo('supply-turn')
    return
  }
  // Hidden WebContents may not accept native input on all compositors.
  // Log the distinction if DOM keyboard events must be used.
  const nativeKey=async keyCode=>{
    wc.sendInputEvent({type:'keyDown',keyCode})
    wc.sendInputEvent({type:'keyUp',keyCode})
    await delay(130)
  }
  await nativeKey('Enter')
  let native=await run("check.app.page==='sortie'")
  report('native input',native)
  const key=async code=>{
    if(native)await nativeKey(code.replace(/^Key/,''))
    else {
      await run(`for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:${JSON.stringify(code)}}))`)
      await delay(40)
    }
  }
  if(!native)await key('Enter')
  await verify('campaign menu',`step(0);return a.page==='sortie'&&a.menu.focusId==='launch'`)
  await key('Enter')
  await verify('first frame / lock',`step(1.72);return a.page==='play'&&a.sim.locked&&a.director.mode===0`)
  await key('KeyF')
  await verify('tap launches once',`a.frame(.05);return a.sim.player.ammo===7`)
  await key('KeyV')
  await verify('cockpit',`step(.61);return a.director.cockpit>.9`)
  await key('Escape')
  await verify('pause freezes',`const t=a.sim.time;a.frame(.1);return a.page==='pause'&&a.sim.time===t`)
  await cmd(`document.querySelector('[data-act="photo"]').click();a.orbit(1.6,.2,3);step()`)
  await photo('photo')
  await verify('photo target switch',`key('Tab');step();return a.photo.subject===1`)
  await cmd(`key('KeyH');step()`)
  await photo('bandit')
  const name=await run('window.desktop.picture()')
  const file=path.join(output,'ドッグファイター',name)
  assert.ok(name&&fs.statSync(file).size>9000,'photo png')
  report('camera png',name,fs.statSync(file).size)
  await verify('photo return',`key('Escape');key('Escape');step(.19);return a.page==='play'&&a.director.mode===1`)
  await verify('controls',`key('Escape');a.action('controls');key('ArrowRight');key('ArrowRight');const tab=a.tab;
     key('Escape');a.action('settings');key('ArrowDown');key('ArrowRight');
     const quality=a.settings.quality;key('ArrowLeft');key('Escape');return tab===2&&quality===1&&a.page==='pause'`)
  await cmd(`a.action('restart');step(0)`)
  let total=0
  for(let stage=0;stage<4;stage++) {
    const info=await cmd(`
      const s=a.sim;
      for(let i=0;i<5400&&!s.result;i++) {
        const input={follow:true,gun:s.gunReady,missile:s.locked&&s.target?.tracked===0,flare:!!s.incoming&&!s.player.flareWait,
          throttle:0,pitch:0,roll:0,yaw:0,level:false,cycle:false}
        a.simulate(1/90,input)
        if(i%189===0)a.drawFlight(.11)
      }
      if(s.result)a.debrief()
      step(0)`)
    report('mission',info)
    assert.equal(info.mission,stage)
    assert.equal(info.page,'results')
    assert.equal(info.done,'clear')
    assert.ok(info.score>total)
    total=info.score
    if(stage===0||stage===3)await photo('mission'+(stage+1))
    await verify('checkpoint '+stage,`return a.profile.checkpoint?.stage===${stage<3?stage+1:'undefined'}&&a.tape.ticks===a.sim.ticks`)
    if(stage===0||stage===3) {
      await cmd(`a.action('replay');step(2.54);key('KeyV');step(.54)`)
      await photo('replay'+stage)
      await verify('seek & speed',`const t=a.sim.time;key('ArrowRight');key('ArrowUp');key('Space');step(.38);
        return Math.abs(t+5-a.sim.time)<.02&&a.replayPaused&&a.replayRate===3`)
      await verify('hide replay',`key('KeyH');step(.02);return a.menu.root.style.visibility==='hidden'`)
      await verify('replay score and end',`a.seek(0);a.seek(a.playback.duration);step(0);
        const same=a.sim.score===a.savedSim.score&&a.sim.player.hp===a.savedSim.player.hp&&a.playback.done
        key('Escape');return same&&a.page==='results'&&a.menu.root.style.visibility===''`)
    }
    if(stage!==3)await cmd(`a.action('next');step(0)`)
  }
  await cmd(`a.home();a.action('records')`)
  await photo('log')
  await verify('saved playback',`a.action('lastReplay');step(.3);const page=a.page;key('Escape');return page==='replay'&&a.page==='records'`)
  await verify('manual descent',`a.home();a.start({mode:'flight',assist:2,stage:0,sky:0});
     step(1.01,{pitch:-1});step(14);return a.sim?.result?.reason==='ground'`)
  await cmd('a.frame(0)')
  await photo('crash')
  await verify('lesson path',`
    a.home();a.action('school');a.action('launch')
    const s=a.sim
    for(let i=0;i<5400&&!s.result;i++) {
      const k=s.lesson
      const input={pitch:Number(k===1),roll:Number(k===0),yaw:0,throttle:Number(k===2),level:k===3,
        follow:k===4||k===5,gun:k===4,missile:k===5&&s.locked,flare:k===6}
      a.simulate(1/90,s.lessonNext?{pitch:0,roll:0,throttle:0,yaw:0}:input)
    }
    if(s.result)a.debrief()
    step(0)
    return s.lesson===7&&s.stats.gunKills===1&&s.stats.missileHits===1&&s.result?.won`)
  await photo('graduation')
  await verify('controller axes and disconnect',`
    a.home();a.start({mode:'flight',stage:0,sky:1})
    const p={connected:true,mapping:'standard',buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[.04,0,0,0]}
    let unlocks=0
    const unlock=a.unlock
    a.unlock=()=>{unlocks++;unlock.call(a)}
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>p.connected?[null,p]:[null]})
    try {
      a.input.poll(100);a.input.poll(125)
      const still=a.input.sample()
      if(unlocks)return false
      p.axes=[.95,.82,-.66,0]
      a.input.poll(130);a.input.poll(140)
      if(unlocks!==1)return false
      p.buttons[7]={pressed:true,value:.73};p.buttons[0]={pressed:true,value:1}
      a.input.poll(150)
      const active=a.input.sample()
      p.connected=false
      a.input.poll(175)
      const neutral=a.input.sample()
      return !still.roll&&active.roll>.65&&active.pitch>.5&&active.yaw<-.3&&active.gun&&active.throttle>.7&&
        !neutral.gun&&!neutral.roll&&!neutral.throttle&&a.page==='pause'&&!a.gamepad
    } finally {a.unlock=unlock;delete navigator.getGamepads}
  `)
  await verify('guided 22 gate course and record',`
    a.home();a.profile.stats.gates[0]=0
    a.start({mode:'trial',assist:0,stage:0,sky:1})
    const s=a.sim
    step(160,{follow:true})
    a.frame(0)
    return s.gateIndex===22&&!s.missed&&s.result?.won&&a.awards.best&&a.tape.ticks===s.ticks&&a.page==='results'
  `)
  await photo('finish-gates')
  await verify('saved ghost visible',`
    a.home();a.start({mode:'trial',assist:0,stage:0,sky:1,ghost:1})
    step(4.68,{throttle:.75})
    return a.sim.course.ghost.visible&&a.director.ghost.visible&&a.sim.course.ghost.splits.length===22
  `)
  await photo('ghost')
  await verify('three minute score attack and playback',`
    a.home();a.start({mode:'rush',assist:0,difficulty:0,stage:0,sky:0})
    const s=a.sim
    for(let i=0;i<16201&&!s.result;i++) {
      a.simulate(1/90,{pitch:0,roll:0,yaw:0,throttle:0,follow:true,level:false,cycle:false,gun:s.gunReady,
        missile:s.locked&&s.target?.tracked===0,flare:!!s.incoming&&!s.player.flareWait})
      if(i%450===0)a.drawFlight(.1)
    }
    if(!s.result)return false
    a.debrief()
    const score=s.score
    a.action('replay')
    a.seek(180);step(0)
    const ok=a.sim.time===180&&a.sim.score===score&&a.playback.done
    key('Escape');step(0)
    return ok&&s.result?.won&&s.clearedWaves>1&&a.profile.stats.rush>=score
  `)
  await photo('finish-rush')
  await verify('sound options',`
    a.home();a.action('settings')
    key('ArrowRight');key('ArrowRight');key('ArrowDown')
    const id=a.menu.focusId
    key('ArrowRight');key('ArrowRight')
    const night=a.settings.range
    key('ArrowRight');key('Escape')
    return a.tab===2&&id==='set-range'&&night===2&&a.settings.range===0
  `)
  await verify('sound context',`a.home();a.sound.mute=false;a.unlock();a.sound.ui('confirm');return a.sound.ctx?.sampleRate>=22050`)
  await until('check.app.sound.music?.readyState>=2&&check.app.sound.music.currentTime>0',9000)
  const hangar=await run("check.app.sound.music.duration")
  assert.ok(Math.abs(hangar-65)<1)
  await cmd(`a.action('campaign');a.action('launch');step(1.81);step(.36,{missile:true,gun:true});step(.26,{flare:true})`)
  await until('check.app.sound.music?.readyState>=2&&check.app.sound.music.currentTime>0',9000)
  const flight=await run("check.app.sound.music.duration")
  assert.ok(Math.abs(flight-93)<1)
  report('audio',hangar,flight,await run('check.app.sound.ctx.state'))
  await verify('sound bank and peak control',`
    const fx=a.sound.mix
    return ['report3','snap2','wake2','hull4','impact3','ignition','warhead','missilePass','earth','water','rocket']
      .every(name=>fx.samples[name]?.numberOfChannels===2)&&fx.samples.boom0.duration>=3&&
      fx.output.oversample==='2x'&&fx.limiter.ratio.value>1&&fx.master.gain.value>.05&&fx.trim.gain.value<.4
  `)
  await verify('audio pause and silent settings',`a.sound.suspend(true);a.profile.update({music:0,volume:0});a.sound.apply();
    const ok=a.sound.music.paused&&a.sound.score.volume===0;a.profile.update({music:3,volume:6});a.sound.apply();return ok`)
  await run(`for(const k of Object.keys(localStorage))if(k.startsWith('hayate.1.'))localStorage.removeItem(k)`)
}
