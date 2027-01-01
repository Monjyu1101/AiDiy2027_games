'use strict'
// Drive the title demo through the actual renderer and all shop transitions.
// Fast-forward inputs in 120 Hz steps. Yield between groups for the GPU,
// geometry worker, audio decoder and main process to finish their work.
const assert=require('node:assert/strict')
module.exports=async ({run,report,has,snap})=>{
  const saved=await run(`(()=>{
    check.clean()
    check.page('play')
    const a=check.app
    a.act('home')
    const original=JSON.stringify(a.profile.read())
    a.demoStart()
    return original
  })()`)
  const rows=[]
  let ending=false, total=0
  for(let i=0;i<700;i++){
    const info=await run(`(()=>{
      const a=check.app
      const renderer=a.view.renderer,gl=renderer.getContext()
      const rows=[]
      let page=a.page,stage=a.game?.data.stage
      const count=${has('quick')?8:12},dt=${has('quick')?.54:.21}
      for(let k=0;k<count&&a.demo;k++){
        const g=a.game
        if(!g.predicted&&g.time>1.25){
          a.prepareNext(g)
          g.predicted=true
        }
        a.demo.update(dt)
        const p=a.game?.data
        if(p&&!check.validSave(p))throw Error('not restorable in '+a.page+' at '+p.stage+' t='+p.run.time)
        if(a.page!==page||p?.stage!==stage){
          if(a.page==='lost')throw Error('unexpected demo loss on '+stage)
          page=a.page
          stage=p?.stage
          if(page==='result'||page==='ending'){
            rows.push({page,stage,clear:p.cleared.length,gold:p.gold,
              time:+p.run.time.toFixed(2),stars:p.stars.slice(),complete:p.complete,
              stats:{...p.stats},memory:{...renderer.info.memory}})
            break
          }
        }
      }
      if(gl.isContextLost()||gl.getError()) throw Error('WebGL error')
      if(a.view.studio.top)throw Error('open transform')
      return {rows,page,stage,done:!a.demo,active:!!a.game}
    })()`)
    for(const row of info.rows){
      if(row.page==='ending'){
        ending=true
        assert.equal(row.complete,true)
        assert.equal(row.stats.bosses,4)
        assert.ok(row.stats.purchases>=9)
        assert.equal(row.stats.gold,row.gold+row.stats.spent)
        assert.deepEqual(row.stars,Array.from({length:12},(_,j)=>j%3===2?0:7))
        report('ending',row.stats)
      }else{
        assert.equal(row.stage,rows.length)
        rows.push(row)
        total+=row.time
        report('course',row.stage+1,row.time,'s',row.gold,'G',row.stats.purchases,'purchases',row.memory)
      }
      if(has('screens') && (row.page==='ending'||row.stage%3===2))await snap('tour-'+row.page+'-'+row.stage,350)
    }
    if(info.done){
      assert.equal(info.page,'home')
      assert.equal(info.active,false)
      break
    }
  }
  assert.ok(ending,'the full demo reached its ending')
  assert.equal(rows.length,12)
  assert.equal(await run('check.app.page'),'home')
  assert.equal(await run('JSON.stringify(check.app.profile.read())'),saved,'original adventure remains untouched')
  report('full title demo',total.toFixed(2),'simulation seconds, all shards, original save intact')
}
