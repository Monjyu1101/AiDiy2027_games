'use strict'
const {app,BrowserWindow,ipcMain,Menu,powerSaveBlocker}=require('electron')
const path=require('node:path')
const fs=require('node:fs')

const identity=require('./identity.cjs')
const {debug,root}=identity
require('./music.cjs')(root)
const check=process.argv.includes('--verify')
const visibleCheck=check&&process.argv.includes('--visible')
const output=path.join(process.cwd(),'.check')
// Keep existing localStorage (settings, records and ghosts) after the rename.
const legacyProfile=path.join(app.getPath('appData'),'APEX BLOOM')
if(debug){
  const profile=path.join(output,'debug-profile')
  fs.mkdirSync(profile,{recursive:true})
  app.setPath('userData',profile)
  app.setPath('sessionData',profile)
}else if(!check&&fs.existsSync(path.join(legacyProfile,'Local Storage'))){
  app.setPath('userData',legacyProfile)
  app.setPath('sessionData',legacyProfile)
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
    useContentSize:true,backgroundColor:'#10191f',show:visibleCheck,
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
    win.webContents.on('devtools-opened',()=>console.log('[鈴鹿ライダー] DevTools ready'))
    win.webContents.on('did-finish-load',()=>console.log('[鈴鹿ライダー] Loaded',win.webContents.getURL()))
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
    win.webContents.on('console-message',d=>log(d.level,d.message,d.sourceId,d.lineNumber))
    win.webContents.on('did-fail-load',(_e,n,msg)=>{log(n,msg);app.exit(1)})
    win.webContents.on('did-finish-load',verify)
    setTimeout(()=>{log('Test timeout');app.exit(2)},240000).unref()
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
    // The first new frame can lag behind the simulation while shaders compile.
    for(let i=0;i<24;i++){
      await delay(175)
      const im=await win.webContents.capturePage(undefined,{stayHidden:!visibleCheck})
      if(im.isEmpty())continue
      const sample=im.resize({width:80}).toBitmap()
      if(previous?.equals(sample))continue
      fs.writeFileSync(path.join(output,name+'.png'),im.toPNG())
      fs.writeFileSync(path.join(output,name+'-s.png'),im.resize({width:1080}).toPNG())
      log(name,im.getSize(),{visible:win.isVisible()&&!win.isMinimized()})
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
      await run('test.app.key("Enter");test.app.key("Enter");test.app.frame(3.25);window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyW"}));test.app.frame(3.9)')
      if(!await run('test.app.state.s>10 && test.app.state.status==="driving"'))throw Error('No forward motion')
      // 単体 EXE にも走行曲が入り、カウントダウン後に正しい区間で再生されることを確認。
      const track='test.app.sound.roadMusic.track'
      for(let i=0;i<80&&!await run(track+'.source?.buffer?.duration');i++)await delay(100)
      const loop=await run('(()=>{const s='+track+'.source;return s&&[s.loop,s.loopStart,s.loopEnd]})()')
      if(!loop?.[0]||loop[1]!==20||Math.abs(loop[2]-100)>.01)throw Error('Packaged race music missing or invalid')
      log('Packaged race music',loop)
      const race=await snap('standalone-race',title)
      const before=await run('test.app.state.o.view')
      await run('test.app.key("KeyV");test.app.frame(.02)')
      if(await run('test.app.state.o.view')===before)throw Error('View did not change')
      await snap('standalone-view',race)
      // Measure the packaged output after mixing, before Electron's test
      // mute. This also checks that the worklet is present after extraction.
      const audio=await run(`(async()=>{
        const {ctx,mixer}=test.app.sound
        const probe=ctx.createAnalyser()
        const samples=new Float32Array(probe.fftSize)
        mixer.output.connect(probe)
        try{
          for(let i=0;i<50;i++){
            await new Promise(resolve=>setTimeout(resolve,100))
            if(test.app.state.audioMode==='waiting')continue
            probe.getFloatTimeDomainData(samples)
            const peak=samples.reduce((p,v)=>Math.max(p,Math.abs(v)),0)
            if(peak>.001&&peak<1)return {mode:test.app.state.audioMode,rate:ctx.sampleRate,peak}
          }
          throw Error('No valid sound from packaged game')
        }finally{mixer.output.disconnect(probe)}
      })()`)
      log('packaged audio',audio)
    }
    log('PASS')
    app.exit(0)
  }catch(e){log(e.stack);app.exit(1)}
}
ipcMain.on('fullscreen',toggleFullscreen)
ipcMain.on('quit',()=>app.quit())
app.whenReady().then(create)
app.on('window-all-closed',()=>app.quit())
