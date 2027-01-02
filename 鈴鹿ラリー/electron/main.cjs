'use strict'
const {app,BrowserWindow,ipcMain,Menu,powerSaveBlocker}=require('electron')
const path=require('node:path')
const fs=require('node:fs')

const identity=require('./identity.cjs')
const {debug,root}=identity
require('./music.cjs')(root)
const check=process.argv.includes('--verify')
const showCheck=check&&process.argv.includes('--visible')
const output=path.join(process.cwd(),'.check')
if(debug){
  const profile=path.join(output,'debug-profile')
  fs.mkdirSync(profile,{recursive:true})
  app.setPath('userData',profile)
  app.setPath('sessionData',profile)
}
if(check){
  const profile=path.join(output,'profile')
  fs.mkdirSync(profile,{recursive:true})
  app.setPath('userData',profile)
  app.setPath('sessionData',app.getPath('userData'))
  app.commandLine.appendSwitch('disable-background-timer-throttling')
  app.commandLine.appendSwitch('disable-renderer-backgrounding')
  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
  if(process.argv.includes('--software')){
    app.commandLine.appendSwitch('use-angle','swiftshader')
    app.commandLine.appendSwitch('enable-unsafe-swiftshader')
  }
}
identity.register()
const log=(...args)=>{
  if(!check)return
  const str=args.map(a=>typeof a==='object'?JSON.stringify(a):a).join(' ')
  fs.appendFileSync(path.join(output,'run.log'),str+'\n')
}
if(check)process.on('uncaughtException',err=>{
  try{log(err.stack)}finally{app.exit(1)}
})
let win,awake
function toggleFullscreen(){
  win.setFullScreen(!win.isFullScreen())
}
function create(){
  Menu.setApplicationMenu(null)
  win=new BrowserWindow({
    width:1440,height:810,minWidth:900,minHeight:540,
    useContentSize:true,backgroundColor:'#10191f',show:false,
    title:app.getName()+(debug?' [Debug]':''),autoHideMenuBar:true,
    icon:identity.file,skipTaskbar:false,
    webPreferences:{
      preload:path.join(__dirname,'preload.cjs'),
      sandbox:true,webSecurity:true,nodeIntegration:false,contextIsolation:true,
      backgroundThrottling:!check
    }
  })
  log('Windows icon',identity.applyIcon(win))
  if(debug){
    win.on('page-title-updated',e=>e.preventDefault())
    win.webContents.on('console-message',d=>console.log('[renderer]',d.message,d.sourceId,d.lineNumber))
    win.webContents.on('devtools-opened',()=>console.log('[鈴鹿ラリー] DevTools ready'))
    win.webContents.on('did-finish-load',()=>console.log('[鈴鹿ラリー] Loaded',win.webContents.getURL()))
  }
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',e=>e.preventDefault())
  win.webContents.session.setPermissionRequestHandler((_c,_p,cb)=>cb(false))
  win.webContents.on('before-input-event',(e,input)=>{
    if(input.type!=='keyDown'||input.isAutoRepeat)return
    if(debug&&input.control&&input.shift&&input.code==='KeyI'){
      e.preventDefault()
      if(win.webContents.isDevToolsOpened())win.webContents.closeDevTools()
      else win.webContents.openDevTools({mode:'detach'})
      return
    }
    if(debug&&input.control&&input.code==='KeyR'){
      e.preventDefault()
      win.webContents.reloadIgnoringCache()
      return
    }
    if(input.key==='F11'||(input.alt&&input.key==='Enter')){
      e.preventDefault()
      toggleFullscreen()
    }
  })
  win.on('focus',()=>{if(!awake)awake=powerSaveBlocker.start('prevent-display-sleep')})
  win.on('blur',()=>{if(awake)powerSaveBlocker.stop(awake);awake=null})
  win.webContents.on('render-process-gone',(_,d)=>{log('renderer gone',d);app.exit(1)})
  if(check){
    win.webContents.setAudioMuted(true)
    if(showCheck)win.once('ready-to-show',()=>win.showInactive())
    win.webContents.on('console-message',d=>log(d.level,d.message,d.sourceId,d.lineNumber))
    win.webContents.on('did-fail-load',(_e,n,msg)=>{log(n,msg);app.exit(1)})
    win.webContents.on('did-finish-load',verify)
    setTimeout(()=>{log('Test timeout');app.exit(2)},!app.isPackaged&&process.argv.includes('--film')?900000:240000).unref()
  }else win.once('ready-to-show',()=>{
    win.show()
    if(process.argv.includes('--fullscreen'))win.setFullScreen(true)
    if(debug&&!process.argv.includes('--no-devtools'))win.webContents.openDevTools({mode:'detach',activate:false})
  })
  win.loadFile(path.join(root,'index.html'),{query:check?{verify:'1'}:process.argv.includes('--demo')?{demo:'1'}:{}})
}
async function verify(){
  const run=script=>win.webContents.executeJavaScript(script,true)
  const delay=ms=>new Promise(r=>setTimeout(r,ms))
  const snap=async(name,previous=null)=>{
    if(showCheck)await run(`new Promise(done=>{
      requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))
      setTimeout(()=>done(false),1200)
    })`)
    // The first new frame can lag behind the simulation while shaders compile.
    for(let i=0;i<24;i++){
      await delay(175)
      const im=await win.webContents.capturePage(undefined,{stayHidden:!showCheck})
      if(im.isEmpty())continue
      const sample=im.resize({width:80}).toBitmap()
      if(previous?.equals(sample))continue
      fs.writeFileSync(path.join(output,name+'.png'),im.toPNG())
      fs.writeFileSync(path.join(output,name+'-s.png'),im.resize({width:1080}).toPNG())
      log(name,im.getSize())
      return sample
    }
    throw Error('No new frame for '+name)
  }
  try{
    log('GPU',app.getGPUFeatureStatus())
    log((await app.getGPUInfo('basic')).gpuDevice)
    for(let i=0;i<160&&!(await run('!!window.ready'));i++)await delay(200)
    if(!(await run('!!window.ready')))throw Error(await run('document.body.innerText'))
    const names=await run(`[document.title,document.querySelector('#loading em')?.textContent,document.querySelector('.wordmark')?.textContent]`)
    if([win.getTitle(),...names].some(name=>name!==app.getName()))throw Error('Title mismatch: '+JSON.stringify(names))
    log('Title',app.getName())
    if(app.isPackaged&&process.platform==='win32'){
      const icon=await app.getFileIcon(process.execPath,{size:'normal'})
      if(icon.isEmpty())throw Error('Windows returned an empty file icon')
      fs.writeFileSync(path.join(output,'shell-icon.png'),icon.toPNG())
      log('Windows file icon',icon.getSize())
    }
    await win.webContents.insertCSS('*{transition:none!important;animation:none!important}')
    await run('document.fonts.ready.then(()=>true)')
    const checkPath=path.join(root,'tools','check','verify.cjs')
    if(fs.existsSync(checkPath)){
      await require(checkPath)({win,run,delay,snap,log})
    }else{
      await run('test.app.frame(1/60)')
      await delay(750)
      const title=await snap('standalone')
      // Exercise the packaged audio files and the same master bus as gameplay.
      await run('test.app.action("options");test.app.action("mix");test.app.frame(.02)')
      for(let i=0;i<40;i++){
        if(await run('test.app.audio.music.track?.currentTime>0 && test.app.state.audioMode!=="waiting"'))break
        await delay(200)
      }
      const music=await run('test.app.audio.music.track?.currentTime || 0')
      if(!music)throw Error('Menu track did not start')
      const song=await run('test.app.audio.music.track?.source?.buffer?.duration || 0')
      if(Math.abs(song-320/3)>.01)throw Error('Menu track duration mismatch')
      const mode=await run('test.app.state.audioMode')
      if(mode==='waiting')throw Error('Engine did not start')
      log('Packaged audio',mode,music,'of',song)
      await run('test.app.key("KeyV");test.app.action("listen");test.app.frame(2.35)')
      if(!await run('test.app.state.preview>2 && !test.app.audio.music.playing'))throw Error('Preview did not replace music')
      await snap('standalone-sound',title)
      await run('test.app.key("Escape");test.app.key("Escape");test.app.frame(.02)')
      if(!await run('test.app.state.status==="title" && test.app.state.preview===null'))throw Error('Preview did not stop')
      await run('test.app.key("Enter");test.app.setTestSeed(416);test.app.key("Enter");test.app.frame(3.25);window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyW"}));test.app.frame(3.9)')
      if(!await run('test.app.state.s>10 && test.app.state.status==="driving"'))throw Error('No forward motion')
      // 単体 EXE にも走行曲が入り、カウントダウン後に正しい区間で再生されることを確認。
      const track='test.app.audio.roadMusic.track'
      for(let i=0;i<80&&!await run(track+'.source?.buffer?.duration');i++)await delay(100)
      const loop=await run('(()=>{const s='+track+'.source;return s&&[s.loop,s.loopStart,s.loopEnd]})()')
      if(!loop?.[0]||loop[1]!==0||Math.abs(loop[2]-200/3)>.01)throw Error('Packaged race music missing or invalid')
      log('Packaged race music',loop)
      const race=await snap('standalone-race',title)
      await run('test.app.frame(3.6)')
      if(!await run('test.app.race.me.air>1 && test.app.race.me.flight>.2'))throw Error('No launch')
      await snap('standalone-jump',race)
      await run('for(let i=0;i<29;i++)test.app.frame(1/30)')
      if(!await run('test.app.race.me.air===0 && test.app.race.me.jump>40'))throw Error('No landing')
      log('First jump (m)',await run('test.app.race.me.jump'))
      const before=await run('test.app.state.o.view')
      await run('test.app.key("KeyV");test.app.frame(.02)')
      if(await run('test.app.state.o.view')===before)throw Error('View did not change')
      await snap('standalone-view',race)
    }
    log('PASS')
    app.exit(0)
  }catch(e){log(e.stack);app.exit(1)}
}
ipcMain.on('fullscreen',toggleFullscreen)
ipcMain.on('quit',()=>app.quit())
app.whenReady().then(create)
app.on('window-all-closed',()=>app.quit())
