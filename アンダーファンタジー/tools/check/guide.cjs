'use strict'
const {app,BrowserWindow}=require('electron')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const {productName}=require('../../package.json')
const root=path.resolve(__dirname,'../..')
const out=path.join(root,'.check')
const profile=path.join(out,'guide-profile')
const packaged=process.argv.includes('--dist')
const source=packaged?path.join(root,'dist',productName,'冒険ガイド.html'):path.join(root,'docs','guide.html')
fs.mkdirSync(profile,{recursive:true})
app.setPath('userData',profile)
app.setPath('sessionData',profile)
app.commandLine.appendSwitch('force-device-scale-factor','1')
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-background-timer-throttling')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
setTimeout(()=>app.exit(2),100000).unref()
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,width:1280,height:820,useContentSize:true,
    webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true,offscreen:true,backgroundThrottling:false}})
  win.removeMenu()
  const wc=win.webContents
  const run=s=>wc.executeJavaScript(s)
  const capture=async id=>{
    await run('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
    wc.invalidate()
    await new Promise(r=>setTimeout(r,195))
    const image=await wc.capturePage(undefined,{stayHidden:true})
    fs.writeFileSync(path.join(out,'guide-'+id+'.png'),image.toPNG())
  }
  await win.loadFile(source)
  const files=await run(`(async()=>{
    await document.fonts.ready
    const pictures=[...document.images]
    pictures.forEach(i=>i.loading='eager')
    await Promise.all(pictures.map(i=>i.decode()))
    const refs=[...document.querySelectorAll('use')].map(u=>u.getAttribute('href'))
    if(!refs.every(q=>document.querySelector(q)))throw Error('missing symbol')
    if(!document.styleSheets.length||!document.styleSheets[0].cssRules.length)throw Error('no stylesheet')
    const pick=q=>document.querySelector(q)
    const text=()=>pick('#total').textContent
    const totals=[text()]
    pick('[data-set="explore"]').click()
    totals.push(text())
    pick('#budget').value=100
    pick('#budget').dispatchEvent(new Event('input'))
    totals.push(text())
    pick('[data-key="wing"] [data-step="1"]').click()
    totals.push(text())
    if(!pick('[data-key="wing"] [data-step="1"]').disabled)throw Error('wing over cap')
    pick('[data-key="milk"] [data-step="1"]').click()
    totals.push(text())
    pick('#empty').click()
    totals.push(text())
    pick('[data-set="explore"]').click()
    return {count:pictures.length,totals,icons:refs.length}
  })()`)
  assert.ok(files.count>=11&&files.icons>16)
  assert.deepEqual(files.totals,['合計 8G　残り 0G','合計 48G　あと 40G','合計 48G　残り 52G','合計 153G　あと 53G','合計 160G　あと 60G','合計 0G　残り 100G'])
  for(const [w,h] of [[1280,820],[920,760],[390,844],[320,650]]){
    win.setContentSize(w,h)
    const report=await run(`(async()=>{
      window.scrollTo(0,0)
      for(let i=0;i<75&&innerWidth!==${w};i++)await new Promise(requestAnimationFrame)
      return {width:innerWidth,height:innerHeight,overflow:document.body.scrollWidth-document.documentElement.clientWidth,
        clipped:[...document.querySelectorAll('button,article,nav,.checkout,section,header')].filter(b=>b.scrollWidth>b.clientWidth+3).map(b=>b.className||b.textContent.slice(0,18))}
    })()`)
    console.log(report)
    assert.equal(report.width,w)
    assert.equal(report.overflow,0)
    assert.deepEqual(report.clipped,[])
    if(w===1280||w===390) {
      await capture(w+'-top')
      await run('document.querySelector("#memo").scrollIntoView()')
      assert.ok(await run('window.scrollY>0&&document.querySelector("#memo").getBoundingClientRect().top<30'))
      await capture(w+'-memo')
    }
  }
  console.log('PASS',source,files)
  app.exit(0)
}).catch(e=>{console.error(e);app.exit(1)})
