'use strict'
const fs = require('node:fs')
const path = require('node:path')

module.exports = async context => {
  const {run, report, has, output, snap} = context
  if (has('live')) return require('./live.cjs')(context)
  if (has('compare')) return require('./compare.cjs')(context)
  const rows = []
  const sizes = has('quick') ? [[540, 0], [720, 1], [810, 2]] :
    [[432, 0], [540, 0], [720, 0], [720, 1], [900, 1], [1080, 2]]
  for (const [limit, detail] of sizes) {
    for (const where of ['table', 'ball', 'rail']) {
      const row = await run(`(async()=>{
        const {view, shot} = check
        const table = '${where}' === 'table'
        const rail = '${where}' === 'rail'
        shot(table, rail ? .68 : 2.42, rail ? 1 : .44)
        view.resize(1920,1080,${limit},${detail})
        const gl = view.renderer.getContext()
        const pixel = new Uint8Array(4), durations=[]
        const m = check.app.match
        for(let i=0;i<${has('quick') ? 16 : 42};i++){
          const start=performance.now()
          for(let k=0;k<4;k++) check.app.simulate(0)
          view.draw(m,1/60,{table})
          gl.readPixels(3,4,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
          const duration=performance.now()-start
          if(i>=5) durations.push(duration)
          if(i%6===0) await new Promise(ok=>setTimeout(ok,1))
        }
        if(gl.isContextLost() || gl.getError()) throw Error('WebGL failure')
        durations.sort((a,b)=>a-b)
        const percentile=p=>+durations[Math.floor((durations.length-1)*p)].toFixed(1)
        return {where:'${where}',quality:${detail},...view.stats(),frames:durations.length,median:percentile(.5),p95:percentile(.95)}
      })()`)
      rows.push(row)
      report('frame timings (ms)', row)
      if (has('screens') && limit === 720 && detail === 1) await snap('bench-' + where)
    }
  }
  fs.writeFileSync(path.join(output, 'game-bench.json'), JSON.stringify({at: new Date().toISOString(), rows}, null, 2))
}
