// Visible, wall-clock endurance check. The isolated profile never writes player records.
const {app,BrowserWindow,Menu,ipcMain,powerSaveBlocker,screen}=require('electron')
const fs=require('node:fs')
const path=require('node:path')
const root=path.resolve(__dirname,'../..')
const identity=require('../../electron/identity.cjs')
identity.register()
require('../../electron/music.cjs')(root)
const arg=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1]
const seconds=Number(arg('seconds')||10800)
const audible=process.argv.includes('--audible')
const audio=audible||process.argv.includes('--audio')
const name=arg('session')||'endurance-'+new Date().toISOString().replace(/[:.]/g,'-')
if(!/^[A-Za-z0-9_-]+$/.test(name)||!(seconds>0&&Number.isFinite(seconds)))throw Error('Invalid session name or time')
const dir=path.join(root,'.check',name)
const profile=path.join(dir,'profile')
const shots=path.join(dir,'shots')
fs.mkdirSync(profile,{recursive:true})
fs.mkdirSync(shots,{recursive:true})
app.setPath('userData',profile)
app.setPath('sessionData',profile)
const log=(event,data={})=>fs.appendFileSync(path.join(dir,'run.jsonl'),JSON.stringify({time:new Date(),event,...data})+'\n')
const planFile=path.join(dir,'plan.json')
if(!fs.existsSync(planFile)){
  fs.writeFileSync(planFile,JSON.stringify({version:'initial',seconds,menus:true,shotSeconds:35,
    audio,mixer:audio,volume:audible?15:undefined},null,2))
}
const getPlan=()=>JSON.parse(fs.readFileSync(planFile,'utf8'))
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
let win,active=0,epoch=0,pending=false,lastShot=0,plan={},lastStage='',prevActive=0,frameBase=0
const checkpoint=path.join(dir,'active.json')
if(fs.existsSync(checkpoint))active=JSON.parse(fs.readFileSync(checkpoint)).seconds
if(active>=getPlan().seconds)throw Error('This run is complete. Use a new --session name.')
const run=s=>win.webContents.executeJavaScript(s,true)
async function capture(label){
  // A menu/pause transition is reported before the compositor may have
  // presented it. Wait for the next frame before recording that screen.
  await pause(220)
  const im=await win.webContents.capturePage()
  if(!im.getSize().width)throw Error('No pixels')
  const name=new Date().toISOString().replace(/[:.]/g,'-')+'_'+label.replace(/[^a-zA-Z0-9_-]/g,'_')+'.jpg'
  fs.writeFileSync(path.join(shots,name),im.resize({width:1120}).toJPEG(90))
  log('frame',{name,active})
  lastShot=Date.now()
}
async function load(next){
  epoch++
  plan=next
  prevActive=0;frameBase=0;lastStage=''
  const {width,height}=screen.getPrimaryDisplay().workAreaSize
  const w=Math.min(width-36,next.width||1088),h=Math.min(height-82,next.height||612)
  win.setContentSize(w,h)
  win.center()
  log('load',{plan,active,w,h})
  await win.loadFile(path.join(root,'index.html'),{query:{verify:'1',roadtest:String(epoch)}})
  for(let i=0;i<300&&!(await run('!!window.ready'));i++)await pause(200)
  if(!await run('!!window.ready'))throw Error(await run('document.body.innerText'))
  await run('import("./tools/check/ride.js").then(m=>{window.ride=m.start(test,'+JSON.stringify(plan)+')})')
  log('running',{active,version:plan.version,webgl:app.getGPUFeatureStatus().webgl,graphics:(await app.getGPUInfo('basic')).gpuDevice[0]?.deviceString})
}
async function sample(){
  if(pending||!win||win.isDestroyed())return
  pending=true
  try{
    const next=getPlan()
    if(next.stop){log('stop',{active});return app.quit()}
    if(plan.version!==next.version){await load(next);return}
    const r=await run('window.ride?.read()')
    if(!r)return
    const visible=win.isVisible()&&!win.isMinimized()&&r.visible
    const seconds=Math.max(0,r.active-prevActive)
    const count=r.frames-frameBase
    if(visible&&count>0)active+=seconds
    prevActive=r.active;frameBase=r.frames
    const stage=r.stage+'-'+r.status
    const change=lastStage!==stage
    lastStage=stage
    const sample={...r,version:plan.version,seg:r.active,active,visible,focused:win.isFocused(),
      audible:win.webContents.isCurrentlyAudible(),seconds:visible?seconds:0,count}
    if(r.events.length||change||Date.now()-lastShot>=(plan.shotSeconds||35)*1000||next.shot!==plan.shot){
      if(visible)await capture(stage)
      plan.shot=next.shot
    }
    fs.writeFileSync(checkpoint,JSON.stringify({seconds:active,version:plan.version,time:new Date()}))
    log('sample',sample)
    if(active>=(next.seconds||10860)){log('complete',{active});app.quit()}
  }catch(error){log('error',{message:error.stack,active})}
  finally{pending=false}
}
app.whenReady().then(async()=>{
  Menu.setApplicationMenu(null)
  win=new BrowserWindow({width:1088,height:612,show:true,useContentSize:true,backgroundColor:'#0a1120',
    title:'鈴鹿ライダー　走行テスト',icon:identity.file,skipTaskbar:false,
    webPreferences:{preload:path.join(root,'electron','preload.cjs'),sandbox:true,webSecurity:true,contextIsolation:true,nodeIntegration:false}})
  win.webContents.setAudioMuted(!audible)
  log('icon',identity.applyIcon(win))
  if(app.isPackaged&&process.platform==='win32'){
    app.getFileIcon(process.execPath,{size:'normal'}).then(icon=>{
      fs.writeFileSync(path.join(dir,'shell-icon.png'),icon.toPNG())
      log('file-icon',{size:icon.getSize()})
    }).catch(e=>log('error',{message:e.message}))
  }
  win.webContents.on('before-input-event',(e,input)=>{
    if(input.type==='keyDown'&&input.key==='Escape'){e.preventDefault();log('stop',{active});app.quit()}
  })
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',e=>e.preventDefault())
  win.webContents.session.setPermissionRequestHandler((_c,_p,cb)=>cb(false))
  win.on('page-title-updated',e=>e.preventDefault())
  win.on('closed',()=>{log('close',{active});app.quit()})
  win.webContents.on('render-process-gone',(_,details)=>{log('crash',details);app.exit(2)})
  win.webContents.on('console-message',d=>{if(d.level==='error'||d.level==='warning')log('console',{level:d.level,message:d.message,line:d.lineNumber})})
  ipcMain.on('quit',()=>app.quit())
  ipcMain.on('fullscreen',()=>win.setFullScreen(!win.isFullScreen()))
  powerSaveBlocker.start('prevent-display-sleep')
  log('start',{active,audible:!win.webContents.isAudioMuted()})
  setInterval(sample,3200)
  await sample()
})
