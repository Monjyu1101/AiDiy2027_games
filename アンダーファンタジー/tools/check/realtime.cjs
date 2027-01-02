'use strict'
// A real-time check of the production page without the laboratory, frame
// stepping or synthetic clocks. This window always owns a blank profile.
const {app,BrowserWindow,ipcMain}=require('electron')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'../..'),out=path.join(root,'.check')
const name=require('../../package.json').productName
const game=process.argv.includes('--dist')?path.join(root,'dist',name,'resources/app'):root
fs.mkdirSync(out,{recursive:true})
const profile=fs.mkdtempSync(path.join(out,'realtime-'))
app.setPath('userData',profile)
app.setPath('sessionData',profile)
for(const key of ['disable-renderer-backgrounding','disable-background-timer-throttling','disable-backgrounding-occluded-windows'])
  app.commandLine.appendSwitch(key)
const file=path.join(out,'realtime.log')
const begin=Date.now()
const report=(...args)=>fs.appendFileSync(file,[(Date.now()-begin)/1000,...args].join(' ')+'\n')
fs.writeFileSync(file,'')
app.whenReady().then(async()=>{
  const win=new BrowserWindow({width:960,height:540,useContentSize:true,show:false,webPreferences:{
    offscreen:true,backgroundThrottling:false,sandbox:true,nodeIntegration:false,contextIsolation:true,
    preload:path.join(game,'electron/preload.cjs')}})
  win.removeMenu()
  const wc=win.webContents
  wc.setFrameRate(30)
  wc.setAudioMuted(true)
  const audio=async f=>{
    const a=await fs.promises.readFile(path.join(game,'assets','audio',f))
    return a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength)
  }
  ipcMain.handle('audio-bank',()=>audio('foley.bin'))
  ipcMain.handle('score-music',(_,k)=>/^(dew|title|honey|chime|luna|boss|starweave|shop|dawn)$/.test(k)?audio(k+'.ogg'):null)
  wc.on('console-message',d=>{if(d.level==='error')report('console',d.message)})
  const run=s=>wc.executeJavaScript(s,true)
  const wait=ms=>new Promise(r=>setTimeout(r,ms))
  await win.loadFile(path.join(game,'index.html'))
  const page=()=>run('document.getElementById("ui").dataset.page')
  for(let i=0;i<180&&await page()!=='home';i++)await wait(100)
  assert.equal(await page(),'home')
  assert.equal(await run('!!window.check'),false)
  report('home')
  for(const type of ['keyDown','keyUp'])wc.sendInputEvent({keyCode:'D',type})
  let last='home',rooms=0,orders=0,won=false
  while(Date.now()-begin<420000){
    await wait(185)
    const [id,label]=await run('[document.getElementById("ui").dataset.page,document.querySelector(".letter h1,#regional")?.innerText]')
    if(id===last)continue
    last=id
    report(id,String(label||'').replace(/\s+/g,' '))
    if(id==='result')rooms++
    if(id==='shop')orders++
    if(id==='lost')throw Error('unexpected loss')
    if(id==='ending'){
      won=true
      assert.equal(await run('document.querySelector(".letter h1").textContent'),'夜明けの羽')
      await wait(600)
      const picture=await wc.capturePage(undefined,{stayHidden:true})
      fs.writeFileSync(path.join(out,'realtime-ending.png'),picture.toPNG())
    }
    if(id==='home')break
  }
  assert.equal(rooms,12)
  assert.equal(orders,27)
  assert.ok(won&&await page()==='home')
  assert.equal(await run('Object.keys(localStorage).filter(k=>k.includes(".book.")).length'),0)
  report('PASS',rooms,orders)
  app.exit(0)
}).catch(e=>{report(e.stack);app.exit(1)})
