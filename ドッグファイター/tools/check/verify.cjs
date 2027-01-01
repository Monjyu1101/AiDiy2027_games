module.exports=async({run,delay,report,snap,win,has})=>{
  const shot=async name=>{
    await run('void document.body.offsetHeight')
    win.webContents.invalidate()
    await delay(120)
    await win.webContents.capturePage(undefined,{stayHidden:true})
    await snap(name,270)
  }
  const cmd=async code=>{
    const v=await run(code+';check.info()')
    report(v)
    return v
  }
  await win.webContents.insertCSS('*,:before,:after{transition:none!important;animation:none!important}')
  if(has('coast')) {
    for(const [id,x,z,agl,yaw,pitch,radius,sky] of [
      ['sea',0,3000,16,-.57,1.13,46,0],
      ['airport',-2380,3370,18,-1.15,1.04,60,0],
      ['city',-3340,4850,580,.27,1.05,48,0],
      ['bridge',-211,7000,118,.052,.21,31,1],
      ['old-town',2431,6994,250,.21,.375,38,3],
      ['high',0,4800,7780,.31,.25,32,0]
    ]) {
      await cmd('check.app.start({mode:"flight",stage:0,sky:'+sky+'});check.app.director.reset(2);'+
        'check.app.quality.set(3);{const s=check.app.sim,p=s.player;p.agl='+agl+';p.pos.set('+x+',s.terrain.at('+x+','+z+')+p.agl,'+z+');'+
        'check.app.director.show(s,0,{yaw:'+yaw+',pitch:'+pitch+',radius:'+radius+',level:1,shake:false});check.app.hud.clear()}')
      await shot('coast-'+id)
    }
    return
  }
  if(has('paint')) {
    await cmd('check.app.home();check.app.action("campaign");check.step(1.6)')
    await shot('paint-brief')
    for(const [id,yaw,pitch,radius,paint]of [
      ['left',-Math.PI/2,.068,14.1,0],['right',Math.PI/2,.077,14.1,0],
      ['recon',2.19,.296,17.7,0],['above',.018,1.398,23.4,0],
      ['night',1.748,.034,14.8,1],['blaze',-2.02,.121,15.3,2]
    ]) {
      await cmd('check.app.start({mode:"flight",stage:0,sky:0,paint:'+paint+'});check.app.director.reset(2);'+
        'check.app.quality.set(3);check.app.director.show(check.app.sim,0,{yaw:'+yaw+',pitch:'+pitch+
        ',radius:'+radius+',level:1,shake:false});check.app.hud.clear()')
      await shot('paint-'+id)
    }
    await cmd('check.app.start({mode:"campaign",stage:0});check.step(1.67);check.step(.13,{missile:true});check.app.director.reset(3,true);check.app.showHud=false;check.step(.62)')
    await shot('pursuit')
    await cmd('check.step(.74)')
    await shot('pursuit-close')
    return
  }
  await run("new Promise(r=>{const i=new Image();i.src='assets/images/title.png';i.decode().then(()=>r(true))})")
  await delay(350)
  await shot('home')
  await cmd('check.key("Enter");check.step(.5)')
  await shot('launch')
  await cmd('check.key("Enter");check.step(1.6)')
  await shot('contact')
  await cmd('check.step(.33,{missile:true});check.step(.88,{follow:true})')
  await shot('fox')
  await cmd('check.key("KeyV");check.step(.73,{follow:true})')
  await shot('cabin')
  await cmd('check.key("Escape")')
  await shot('pause')
  await cmd('check.app.action("settings")')
  await shot('settings')
  await cmd('check.app.action("home");check.app.action("controls")')
  await shot('help')
  await cmd('check.app.action("home");check.app.action("battle");check.step(1)')
  await shot('battle')
  await cmd('check.app.action("home");check.app.action("flight");check.app.adjust("flight",1,2);check.app.action("launch");check.step(1.81)')
  await shot('trial')
  await cmd('check.app.action("home");check.app.action("school");check.app.action("launch");check.step(.38)')
  await shot('lesson')
  await cmd('check.control({config:{mode:"flight",sky:1,stage:1,area:1,paint:1,assist:0}});check.step(2.30,{throttle:1})')
  await shot('sonic')
  await cmd('check.control({config:{mode:"battle",sky:2,stage:2,count:8,paint:2,assist:0}});check.step(1.24,{roll:.32})')
  await shot('shower')
  await cmd('check.step(10.32,{follow:true})')
  await shot('storm')
  await cmd('check.app.action("home");check.app.action("settings");check.app.tab=2;check.app.menu.render("set-range")')
  await shot('mixer')
}
