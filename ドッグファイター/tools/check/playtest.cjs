// Development-only visible endurance test. No port, web server or remote API.
// The renderer keeps accepting real keyboard and pointer input throughout.
'use strict'
const fs=require('node:fs')
const path=require('node:path')
module.exports=({win,wc,report,output})=>{
  const root=path.join(output,'live')
  fs.mkdirSync(root,{recursive:true})
  const request=path.join(root,'request.json')
  const stats=path.join(root,'stats.jsonl')
  const started=Date.now()
  let count=0,busy=false,refresh=0,lastImage=0,lastStats=0,loaded=false
  const stamp=()=>new Date().toISOString()
  const run=s=>wc.executeJavaScript(s,true)
  const save=async (name)=>{
    const frame=await wc.capturePage()
    if(frame.isEmpty())throw Error('Empty live window')
    const image=frame.resize({width:1280}).toJPEG(91)
    fs.writeFileSync(path.join(root,'current.jpg'),image)
    const file=stamp().slice(0,19).replace(/[T:]/g,'-')+'-'+name+'.jpg'
    fs.writeFileSync(path.join(root,file),image)
    lastImage=Date.now()
    report(stamp(),'FRAME',file,frame.getSize())
  }
  const record=async ()=>{
    const data=await run('window.live?.info?.()||{waiting:true}')
    const status={at:stamp(),pid:process.pid,visible:win.isVisible(),minimized:win.isMinimized(),
      uptime:Math.round((Date.now()-started)/1000),refresh,...data}
    fs.writeFileSync(path.join(root,'latest.json'),JSON.stringify(status,null,2))
    fs.appendFileSync(stats,JSON.stringify(status)+'\n')
    lastStats=Date.now()
  }
  wc.on('console-message',(event,level,msg,line,source)=>{
    const d=event?.message!=null?event:level?.message!=null?level:{level,message:msg,lineNumber:line,sourceId:source}
    if(['error','warning',2,3].includes(d.level)||String(d.message).includes('LIVE'))report(stamp(),d.level,d.message,d.lineNumber,d.sourceId)
  })
  wc.on('will-navigate',()=>{loaded=false})
  wc.on('did-start-loading',()=>{loaded=false})
  wc.on('did-finish-load',()=>{
    loaded=true
    refresh++
    lastImage=Date.now()-86600
    lastStats=0
    report(stamp(),'READY',process.pid,refresh,win.getContentBounds())
  })
  const timer=setInterval(async()=>{
    if (busy||!loaded||wc.isDestroyed()) return
    busy=true
    try {
      if(fs.existsSync(request)) {
        const req=JSON.parse(fs.readFileSync(request,'utf8'))
        fs.renameSync(request,path.join(root,'request-handled.json'))
        report(stamp(),'REQUEST',req)
        if(req.action==='reload') { loaded=false;wc.reloadIgnoringCache();return }
        if(req.action==='close') { await record();win.close();return }
        if(req.action==='size') win.setContentSize(Math.max(800,Math.min(1600,req.w|0)),Math.max(450,Math.min(900,req.h|0)))
        if(req.action==='key'&&/^[a-z0-9]+$/i.test(req.key)) {
          wc.sendInputEvent({type:'keyDown',keyCode:req.key})
          wc.sendInputEvent({type:'keyUp',keyCode:req.key})
        }
        if(req.action==='show') win.showInactive()
        if(req.action==='test') await run('window.live?.test?.('+JSON.stringify(req.data)+')')
        if(req.action==='shot') await save((req.name||'manual').replace(/[^a-z0-9_-]/ig,''))
        await record()
      }
      if(Date.now()-lastStats>=10000) await record()
      if(!win.isMinimized()&&Date.now()-lastImage>=90000) await save('check'+(++count))
    } catch(e) {
      report(stamp(),'live test',e.message)
    } finally { busy=false }
  },350)
  win.on('closed',()=>{clearInterval(timer);report(stamp(),'CLOSED',process.pid,(Date.now()-started)/1000)})
}
