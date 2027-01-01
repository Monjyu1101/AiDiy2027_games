'use strict'
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')

module.exports=async ({run,report,output,has,win,until})=>{
  const data=[]
  report('benchmark surface',win.webContents.isOffscreen()?'frame capture':'direct')
  const sizes=has('all')?[810,540,1080]:[has('fast')?540:810]
  const n=has('quick')?85:285
  for(const h of sizes) {
    await run('check.clean()')
    const w=Math.round(h*16/9)
    win.setContentSize(w,h)
    await until('innerHeight==='+h+'&&innerWidth==='+w)
    const v=await run(`(async function test(){
      const a=check.app
      a.settings.quality=${h>900?3:0}
      a.resize()
      const begin=performance.now()
      const prime=${!has('cold')}?await a.prime():false
      const warmup=performance.now()-begin
      const ready=a.view.workshop.prepared
      const t0=performance.now()
      a.demoStart()
      const load=performance.now()-t0
      const renderer=a.view.renderer
      const ts=[],cpu=[],calls=[],tris=[],kinds={}
      let last,peak=0
      const goal=${n},warm=36
      for(let frame=-warm;frame<goal;frame++) {
        const now=await new Promise(requestAnimationFrame)
        const before=performance.now()
        if(a.page==='shop'){a.demo.update(1.4);a.demo.update(1.4)}
        a.demo.update(1/60)
        const ms=performance.now()-before
        const v=renderer.info.render
        if(frame>=0) {
          ts.push(now-last)
          peak=Math.max(peak,ms)
          cpu.push(ms)
          calls.push(v.calls)
          tris.push(v.triangles)
          kinds[a.page]=(kinds[a.page]||0)+1
        }
        last=now
      }
      const sum=x=>x.reduce((n,v)=>n+v,0),avg=x=>sum(x)/x.length
      const pct=(x,p)=>x.slice().sort((a,b)=>a-b)[Math.floor(x.length*p)]
      const fmt=n=>+n.toFixed(2)
      const ctx=renderer.getContext()
      return {size:[renderer.domElement.width,renderer.domElement.height],frames:goal,prime,ready,warmup:fmt(warmup),load:fmt(load),fps:fmt(1000/avg(ts)),
        frameP50:fmt(pct(ts,.5)),frameP95:fmt(pct(ts,.95)),slow:ts.filter(t=>t>38).length,cpuAvg:fmt(avg(cpu)),
        cpuP95:fmt(pct(cpu,.95)),max:fmt(peak),draw:Math.round(avg(calls)),triangles:Math.round(avg(tris)),
        buffers:renderer.info.memory.geometries,textures:renderer.info.memory.textures,gpuError:ctx.getError(),kinds}
    })()`)
    data.push(v)
    report('bench',v)
    assert.ok(v.gpuError===0 && v.fps>0 && v.draw>0 && v.triangles>9000)
  }
  fs.writeFileSync(path.join(output,'benchmark.json'),JSON.stringify(data,null,2))
}
