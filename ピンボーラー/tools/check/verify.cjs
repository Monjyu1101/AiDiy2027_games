'use strict'
module.exports = async context => {
  const {run, report, snap, has} = context
  const shots = process.argv.find(arg => arg.startsWith('--shots='))?.slice(8).split(',')
  if (has('boot')) {
    await run('document.getElementById("boot").hidden=false;document.getElementById("progress").value=.88;' +
      'document.getElementById("percent").textContent="88%";document.getElementById("loading").textContent="ボール視点を準備中…"')
    await snap('boot',160)
    await run('document.getElementById("boot").hidden=true')
  }
  if (has('write-probe') || has('read-probe')) {
    report('profile', await run('check.persistence(' + has('write-probe') + ')'))
    context.win.webContents.session.flushStorageData()
    await context.delay(500)
    return
  }
  if (has('systems')) await require('./systems.cjs')(context)
  if (has('photo')) {
    await run('check.app.start(false,51)')
    const times = shots || ['275','358','696','1066','1201','2683','3098','4129','4624','6793']
    for (const value of times) {
      const [tick,index] = value.split('-').map(Number)
      if (!Number.isInteger(tick) || tick < 1 || tick > 20000) throw Error('Bad photo time')
      await run('check.trajectory('+tick+');check.app.key("F2")')
      const poses = await run('check.app.photo.poses.map(p=>p.name)')
      report('photo-'+tick,poses)
      for (const [i] of poses.entries()) {
        if (index!==undefined && i!==index) continue
        report('lens',await run('(()=>{const p=check.app.photo; p.index='+i+';p.hidden='+has('clean')+
          ';p.current.zoom='+(has('zoom')?2.5:1)+';const t=performance.now();check.app.draw(0);return [performance.now()-t,p.current.angle,p.current.tilt]})()'))
        await snap('photo-'+tick+'-'+i,155)
      }
      await run('check.app.key("F2");check.app.resume()')
    }
    if (await run('check.view.renderer.getContext().getError()')) throw Error('Photo WebGL error')
    return
  }
  if (has('eyes')) {
    await run('check.app.start(false,51)')
    const times = shots || [819,868,1155,1180,1228,1797,1921,2800,3727,4129,5993]
    for (const value of times) {
      const tick = Number(value)
      if (!Number.isInteger(tick) || tick < 1 || tick > 20000) throw Error('Bad trajectory time')
      report('tick',await run('check.trajectory(' + [tick,has('calm'),has('table-only')].join(',') + ')'))
      await snap('eye-' + tick,125)
    }
    if (await run('check.view.renderer.getContext().getError()')) throw Error('Trajectory WebGL error')
    return
  }
  if (has('dragon')) {
    await run('check.app.start(false,51)')
    for (const [id,args] of [
      ['front',[1,true,[.15,1,17]]], ['profile',[1.4,true,[16,2,4]]],
      ['roar',[.91,true,[11,4,13]]], ['dive',[2,true,[-9,12,10]]],
      ...[.62,1.4,2.5,3.5,4.5,5.6,7.25,8.6,10,11.9,13.2,15,17,19].map(t => ['rush-'+t,[t]]),
      ...[.42,1.84,4.55,4.78,5.48,5.61,5.75].map(t => ['sky-'+t,[t,false]])
    ]) {
      if (shots && !shots.includes(id)) continue
      report(id,await run('check.rush(...' + JSON.stringify(args) + ')'))
      await snap('dragon-' + id, 142)
    }
    if (await run('check.view.renderer.getContext().getError()')) throw Error('Dragon WebGL error')
    return
  }
  await run('check.app.home()')
  if (!has('quick')) {
    await snap('home', 520)
    await run("check.app.action('guide')")
    await snap('help', 120)
    await run("check.app.back();check.app.action('options')")
    await snap('settings', 120)
    await run("check.app.back();check.app.action('records')")
    await snap('records', 120)
  }
  await run("check.app.home();check.app.start(false,42)")
  const rows = [
    ['table', true], ['ready', false], ['max', false, 0, 1], ['skill', false, 0, .3], ['pull', false, 0, .71],
    ['board', true, 1.58, 1], ['near', true, 2.9, 1],
    ['helix', false, 1.28, 1], ['return', false, 2.8, 1], ['up', false, 2.76, .34],
    ['left', false, 0, 0, 0, .402], ['top', false, 0, 0, 0, .553],
    ['strike', false, 3.024, 1], ['timing', true, 3.024, 1],
    ['rescue', false, 3.283, 1], ['save', false, 3.569, 1], ['drain', false, 11.49, .54]
  ]
  for (const [name, ...args] of rows) {
    report(name, await run('check.shot(' + args.join(',') + ')'))
    if (shots ? shots.includes(name) : !has('quick')) await snap(name, name === 'table' ? 525 : 110)
  }
  report('rush', await run('check.rush(2.83)'))
  if (shots ? shots.includes('rush') : !has('quick')) await snap('rush', 184)
  if (await run('check.view.renderer.getContext().getError()')) throw Error('WebGL error')
}
