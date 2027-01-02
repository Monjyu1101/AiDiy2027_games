// The recording tap is inside the game mixer. The computer's microphone,
// system volume and other applications are not accessed.
const fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
module.exports=async({win,run,has,output,report,snap,until})=>{
  win.webContents.setAudioMuted(!(has('visible')&&has('listen')))
  if(has('combat')) {
    const {clip,metrics}=await run("import('./tools/check/combat.js').then(m=>m.combat(check.app.sound.bank))")
    fs.writeFileSync(path.join(output,'combat.wav'),Buffer.from(clip,'base64'))
    fs.writeFileSync(path.join(output,'combat.json'),JSON.stringify(metrics,null,2))
    report('combat',metrics)
    for(const name of ['far','near','pass','hull','hit','launch','blast','duel']) {
      assert.ok(metrics[name].rms>.01&&metrics[name].peak<1,name)
    }
    assert.ok(metrics.far.left>metrics.far.right*2&&metrics.near.right>metrics.near.left*2)
    assert.ok(metrics.near.rms>metrics.far.rms)
    assert.ok(metrics.launch.left>metrics.launch.right*2&&metrics.blast.left>metrics.blast.right)
    if(has('visible')) {
      await run(`(async()=>{
        const a=check.app
        a.settings.music=0
        a.sound.mute=false
        a.unlock()
        await a.sound.ctx.resume()
        a.action('settings')
        check.key('ArrowLeft')
        a.menu.render('audition')
        a.menu.sampler.click()
      })()`)
      for(const [time,label] of [[3,'fire'],[4.15,'hit'],[6.5,'blast'],[9.15,'done']]) {
        await until('check.app.sound.ctx.currentTime>=check.app.sound.previewUntil-8.8+'+time)
        const info=await run(`(()=>{
          const a=check.app
          a.frame(0)
          return {hint:document.getElementById('note').textContent,
            pressed:a.menu.sampler.getAttribute('aria-pressed'),voices:a.sound.mix.active.size}
        })()`)
        report('preview',label,info)
        await snap('mix-combat-'+label,20)
        if(label==='done') {
          assert.equal(info.pressed,'false')
          assert.equal(info.voices,0)
        } else {
          assert.equal(info.pressed,'true')
          assert.ok(info.voices>0)
        }
      }
    }
    return
  }
  if(has('radio')) {
    assert.ok(has('visible')&&has('listen'),'Speech requires an audible test window')
    const speech=await run("import('./tools/check/audio.js').then(m=>m.radioCheck(check))")
    report('speech',speech)
    await snap('mix-radio')
    if(speech.available) {
      assert.ok(speech.local&&speech.status==='end'&&speech.events[0]?.duck===1)
      assert.ok(!speech.active&&!speech.duck)
    }
    return
  }
  if(has('transitions')) {
    const readings=await run("import('./tools/check/audio.js').then(m=>m.transitions(check))")
    report('transitions',readings)
    fs.writeFileSync(path.join(output,'audio-transitions.json'),JSON.stringify(readings,null,2))
    if(has('visible'))await snap('mix-settings')
    for(const id of ['firing','resumed','replaying','samplePlaying'])assert.ok(readings[id].peak>.01,id)
    assert.equal(readings.samplePlaying.pressed,'true')
    assert.equal(readings.sampleStopped.pressed,'false')
    for(const id of ['paused','replayPaused','rewound','leftReplay','refocused','homeAfterLightning',
      'musicOff','silence','settings','sampleStopped','leftSettings']) {
      assert.ok(readings[id].peak<.00001,id)
      assert.equal(readings[id].active,0,id)
    }
    assert.ok(readings.allPaused)
    assert.deepEqual(readings.musicOff.songs,[])
    for(const id of ['hangar','skyline','breaklight','rapidReturn','musicBack','musicResumed']) {
      assert.deepEqual(readings[id].songs,[id==='skyline'?'battle':id==='breaklight'?'ace':'menu'],id)
      assert.ok(readings[id].peak>.0005,id)
    }
    return
  }
  if(has('levels')) {
    const metrics=await run("import('./tools/check/audio.js').then(m=>m.measure(check.app.sound.bank))")
    report('levels',metrics)
    fs.writeFileSync(path.join(output,'levels.json'),JSON.stringify(metrics,null,2))
    for(const name of ['weaponOff','combatOff','alarmOff','engineOff','fxOff','alertOff'])assert.equal(metrics[name].peak,0,name)
    for(const name of ['stall','low','turn','missile'])assert.ok(metrics[name].peak>.03,name)
    assert.ok(metrics.crowdedHit.peak>.1,'An impact was lost during overlapping cannon bursts')
    assert.ok(metrics.missileLeftRatio>1.4)
    assert.ok(metrics.withoutFlare.rms>.001)
    assert.ok(Math.abs(metrics.beforeFlare.rms-metrics.withoutFlare.rms)<1e-6)
    assert.ok(metrics.afterFlare.peak<.00001)
    assert.ok(metrics.previewMuted.peak===0&&metrics.previewUnmuted.peak>.02)
    for(const rate of [44100,48000,96000]) {
      const value=metrics['stress'+rate]
      assert.ok(value.peak>.3&&value.peak<1&&value.rms>.05,'stress '+rate)
    }
    assert.ok(metrics.musicAlone.rms>.01)
    assert.ok(metrics.cruise.rms>.01&&metrics.rain.rms>metrics.cruise.rms)
    // Allow floating point summation differences across separate renders.
    assert.ok(Math.abs(metrics.aboveClouds.rms-metrics.cruise.rms)<1e-6)
    assert.ok(Math.abs(metrics.musicWithMutedAlert.rms-metrics.musicAlone.rms)<1e-6)
    assert.ok(metrics.rightRatio>2)
    assert.ok(metrics.impact.peak<1&&metrics.impact.rms>metrics.standard.rms&&metrics.standard.rms>metrics.night.rms)
    assert.ok(metrics.night.peak<metrics.standard.peak)
    return
  }
  const label=['alerts','engine','baseline','night','cabin','ace'].find(has)||'action'
  const initial=await run(`import('./tools/check/audio.js').then(m=>m.startRecording(check.app,'${label}',${has('night')}))`)
  report('audio start',initial)
  if(label!=='engine')await until('check.app.sound.music.currentTime>0')
  const task=run(`(async()=>{
    const a=check.app,sound=a.sound,c=sound.ctx,optional='${label}'
    const {alertFlight,engineFlight}=await import('./tools/check/audio.js')
    const pilot=optional==='alerts'?alertFlight():optional==='engine'?engineFlight(a):null
    const capture=c.createMediaStreamDestination()
    const split=c.createChannelSplitter(2)
    const meters=[c.createAnalyser(),c.createAnalyser()]
    for(let i=0;i<2;i++) {
      meters[i].fftSize=8192
      split.connect(meters[i],i)
    }
    sound.output.connect(capture)
    sound.output.connect(split)
    const rtc=new MediaRecorder(capture.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:160000})
    const chunks=[]
    rtc.ondataavailable=e=>chunks.push(e.data)
    const ready=new Promise(r=>rtc.onstop=r)
    const wait=t=>new Promise(r=>setTimeout(r,t))
    await wait(320)
    const events=[],alerts=[],played={}
    const play=sound.mix.play.bind(sound.mix)
    sound.mix.play=(name,...args)=>{
      const source=play(name,...args)
      if(source)played[name]=(played[name]||0)+1
      return source
    }
    const handle=sound.event.bind(sound)
    sound.event=(e,s,rate)=>{
      if(!['hit','gun','hostileGun'].includes(e.type))events.push([+e.time.toFixed(2),e.type])
      handle(e,s,rate)
    }
    rtc.start()
    const peaks=[]
    const arr=new Float32Array(meters[0].fftSize)
    let prev=performance.now(),start=prev,k=0
    let mark=0,tailUntil=0
    const seconds=optional==='engine'?16:optional==='alerts'||${has('short')}?12:22.4
    while(a.sim.result?performance.now()<tailUntil:a.sim.time<seconds) {
      const now=performance.now(),t=a.sim.time,s=a.sim
      const dt=Math.min(.12,(now-prev)*.001)
      prev=now
      if(!s.result) {
        const input={
          throttle:t<2.44?1:t>4&&t<5.74?-1:0,follow:t>2.03,level:false,
          pitch:0,roll:0,yaw:0,cycle:false,gun:(t>2&&t<3.52)||(t>8&&t<9.55)||(t>14&&t<16.84),
          missile:(t>3.77&&t<4.52)||(t>7.56&&t<8.3)||(t>10.65&&s.locked),
          flare:t>6.1&&t<6.5||!!s.incoming&&s.incoming.distance<1040&&!s.player.flareWait
        }
        a.frame(dt,pilot?pilot(s):input)
        if(s.result)tailUntil=now+Math.min(2800,1000*(seconds-s.time))
        if((alerts.at(-1)?.[1]||'')!==sound.alert)alerts.push([+s.time.toFixed(2),sound.alert])
      }
      if(t>=mark) {
        let peak=0,rms=0
        for(const m of meters) {
          m.getFloatTimeDomainData(arr)
          for(const v of arr){peak=Math.max(peak,Math.abs(v));rms+=v*v}
        }
        peaks.push([+t.toFixed(2),peak,Math.sqrt(rms/(2*arr.length)),sound.limiter.reduction,
          +((now-start)*.001).toFixed(3)])
        mark=t+.077
      }
      k++
      await wait(Math.max(4,33-(performance.now()-now)))
    }
    rtc.stop();await ready
    const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer())
    let raw=''
    for(let j=0;j<bytes.length;j+=4096)raw+=String.fromCharCode(...bytes.subarray(j,j+4096))
    const result={events,alerts,played,rate:c.sampleRate,label:optional,frames:k,peaks,bank:!!sound.mix?.samples,
      max:Math.max(...peaks.map(p=>p[1])),japanese:speechSynthesis.getVoices().filter(v=>v.lang.startsWith('ja')).map(v=>v.name),
      bgm:sound.music?.currentTime,volume:sound.score.current.volume.value,state:c.state}
    sound.suspend(true)
    await c.close()
    return {clip:btoa(raw),result}
  })()`)
  const shots=async()=>{
    if(!has('visible'))return
    if(label==='engine') {
      for(const [time,name] of [[4.2,'boost'],[8.3,'cockpit'],[13,'bank']]) {
        await until("check.app.sim.time>"+time,60000)
        await snap('mix-engine-'+name,80)
      }
      return
    }
    if(label==='alerts') {
      for(const alert of ['stall','low','incoming']) {
        await until("check.app.sound.alert==='"+alert+"'",30000)
        await snap('mix-'+label+'-'+alert,70)
      }
      await until('check.app.sim.stats.evades>0',30000)
      await snap('mix-alerts-evade',70)
      assert.ok(await run("!check.app.hud.radio?.incoming&&check.app.sound.alert===''"),
        'A missile cue survived a successful flare')
      return
    }
    await until("check.app.sim?.time>2.05",60000)
    report('sound window',win.isVisible(),await run('check.info()'))
    await snap('mix-'+label+'-gun',10)
    await until("check.app.sim.stats.fired>0||check.app.sim.time>8.4||check.app.sim.result",30000)
    await snap('mix-'+label+'-missile',80)
    if(label==='cabin'&&!has('short')) {
      await until("check.app.sim.hitFlash>0||check.app.sim.time>16||check.app.sim.result",60000)
      if(await run('check.app.sim.hitFlash>0')) {
        report('impact window',await run('check.info()'))
        await snap('mix-cabin-damage',10)
      }
    }
  }
  const [data]=await Promise.all([task,shots()])
  const target=path.join(output,'mix-'+(label==='baseline'?'before':label))
  fs.writeFileSync(target+'.webm',Buffer.from(data.clip,'base64'))
  fs.writeFileSync(target+'.json',JSON.stringify(data.result,null,2))
  const {peaks,...short}=data.result
  report('audio',short)
  assert.ok(short.max>.05&&short.max<1&&short.bank)
  if(label==='engine')assert.ok(short.events.some(e=>e[1]==='sonic'))
  else assert.ok(short.bgm>2)
  assert.ok(short.frames>100)
  assert.equal(short.state,'running')
  assert.ok(data.result.peaks.every(p=>p.every(Number.isFinite)))
  if(has('visible'))assert.ok(win.isVisible()&&!win.isMinimized())
  if(label==='alerts') {
    assert.deepEqual(short.alerts.map(a=>a[1]).filter(Boolean),['stall','low','incoming'])
    assert.ok(short.events.some(e=>e[1]==='evade'))
  }
}
