const fs=require('node:fs'),path=require('node:path')
module.exports=async ({run,report,output})=>{
  const rows=[]
  for (const [quality,height] of [[0,540],[1,720],[1,900],[2,1080],[2,1350]]) {
    const row=await run(`(async()=>{
      const {view,portrait}=check
      view.quality=${quality}
      view.resize(1600,900,${height})
      const stamps=[]
      const gl=view.renderer.getContext(),pixel=new Uint8Array(4)
      for(let i=0;i<54;i++) {
        const t=performance.now()
        const theta=i*.014
        portrait(Math.sin(theta)*12,5.7,Math.cos(theta)*21,-.38+Math.sin(theta)*.56,0)
        gl.readPixels(3,3,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        if(i>=4) stamps.push(performance.now()-t)
        if(i%6===0) await new Promise(r=>setTimeout(r,0))
      }
      const samples=stamps.sort((a,b)=>a-b)
      return {quality:view.quality,...view.stats(),ms:Math.round(10*stamps.reduce((a,b)=>a+b,0)/stamps.length)/10,median:samples[25].toFixed(1),p95:samples[47].toFixed(1)}
    })()`)
    rows.push(row)
    report('measurement',row)
  }
  fs.writeFileSync(path.join(output,'land-bench.json'),JSON.stringify(rows,null,2))
}
