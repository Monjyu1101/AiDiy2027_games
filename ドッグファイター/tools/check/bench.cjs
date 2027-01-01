'use strict'
const fs=require('node:fs'),path=require('node:path')
module.exports=async ({run,report,output,has,win,delay,snap})=>{
  const rows=[]
  win.setContentSize(1920,1080)
  await delay(230)
  const cases=has('quick')?[[1,720,0],[2,1080,0]]:[[0,432,0],[0,540,0],[1,720,0],[1,900,0],[2,1080,0],[1,720,1],[1,720,2]]
  for(const [quality,height,caseId] of cases) {
    const n=has('quick')?24:60
    const row=await run(`(async()=>{
      const {view,app}=check
      const scenario=${caseId}
      const race=scenario===2
      app.start({mode:race?'trial':'battle',difficulty:1,stage:0,sky:scenario===1?2:0,count:8,paint:0,assist:0})
      if(scenario===1)app.director.reset(1)
      const limit=${height}
      view.quality=${quality}
      view.resize(1920,1080,limit)
      const stamps=[],calls=[],tris=[],land=[],tiles=[0,0,0,0,0]
      const gl=view.renderer.getContext(),pixel=new Uint8Array(4)
      const forced={pitch:0,roll:0,yaw:0,throttle:0,follow:true,level:false,gun:true,missile:false,flare:false,cycle:false}
      for(let i=0;i<${n}+12;i++) {
        const t=performance.now()
        const s=app.sim
        forced.missile=s.locked
        forced.gun=!race&&s.time>1
        forced.flare=!race&&i===36
        app.frame(1/30,forced)
        // Explicit readback includes the GPU wait. These timings do not
        // include the desktop compositor/presentation and are not FPS.
        gl.readPixels(3,3,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        const elapsed=performance.now()-t
        if(i>=12) {
          stamps.push(elapsed)
          const f=view.stats()
          calls.push(f.calls);tris.push(f.triangles);land.push(f.land)
          f.tiles.forEach((v,j)=>tiles[j]+=v)
        }
        if(i%5===0)await new Promise(r=>setTimeout(r,1))
      }
      if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL error')
      const samples=stamps.sort((a,b)=>a-b)
      const mean=a=>+(a.reduce((a,b)=>a+b,0)/a.length).toFixed(1)
      const q=v=>+samples[Math.floor((samples.length-1)*v)].toFixed(1)
      const ground=mean(land),total=tiles.reduce((a,b)=>a+b,0)
      return {scene:['combat','cockpit','race'][scenario],quality:view.quality,frames:samples.length,resolution:view.stats().resolution,
        avgCalls:mean(calls),avgPolygons:mean(tris),maxPolygons:Math.max(...tris),avgGround:ground,tiles:tiles.map(v=>+(v/samples.length).toFixed(1)),
        meshSaving:+(100*(1-ground/(total*2048/samples.length))).toFixed(2),ms:mean(stamps),median:q(.5),p95:q(.95)}
    })()`)
    report('measurement',row)
    if(has('screens')&&height===720)await snap('bench-'+(has('no-msaa')?'fast-':'msaa-')+row.scene,320)
    rows.push(row)
  }
  fs.writeFileSync(path.join(output,has('no-msaa')?'fast-bench.json':'game-bench.json'),JSON.stringify({at:new Date().toISOString(),rows},null,2))
}
