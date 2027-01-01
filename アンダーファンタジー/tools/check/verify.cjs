'use strict'
module.exports=async ctx=>{
  const {run,snap,report,has}=ctx
  if(has('tour'))return require('./tour.cjs')(ctx)
  if(has('systems')||has('write-probe')||has('read-probe'))return require('./systems.cjs')(ctx)
  const shots=process.argv.find(s=>s.startsWith('--shots='))?.slice(8).split(',')
  if(has('photo')){
    const fs=require('node:fs'),path=require('node:path'),{nativeImage}=require('electron')
    const assert=require('node:assert/strict')
    const take=async (name,action)=>{
      const file=await run('(async a=>{'+action+';return a.photo.take()})(check.app)')
      assert.ok(file,'failed photo '+name)
      const full=path.join(ctx.output,require('../../package.json').productName,file)
      const frame=nativeImage.createFromPath(full)
      const size=frame.getSize()
      assert.equal(size.width,2560)
      assert.equal(size.height,1440)
      report('camera',name,file,size)
      fs.writeFileSync(path.join(ctx.output,'photo-'+name+'-s.png'),frame.resize({width:1080}).toPNG())
    }
    await run('check.page("play");check.app.photo.enter()')
    await snap('photo-ui')
    await take('hero','a.photo.turn(.132,.068,1)')
    await take('jelly','a.photo.key("Tab")')
    await run('check.app.photo.exit();check.shot(11,21.7,0,{x:24,y:1.89,height:6.35,time:1.84});check.app.photo.enter()')
    await take('boss','a.photo.key("Tab");a.photo.turn(-.183,.184,1)')
    await run('check.app.photo.exit();check.app.pause();check.app.act("photo");check.app.photo.exit()')
    assert.equal(await run('check.app.page'),'pause')
    await snap('photo-pause')
    return
  }
  if(has('ui')) {
    await run('check.clean();check.app.sandbox=true')
    for(const id of (shots||['home','choose','books','play','pause','map','guide','settings','shop','pins','wardrobe','result','ending'])){
      await run('check.page('+JSON.stringify(id)+')')
      await snap('ui-'+id,345)
    }
    return
  }
  for(const [name,...args] of [
    ['entry',0],['hero',0,4,0,{height:3.3,x:4,y:1.16}],['walk',0,11,0,{body:{vx:5.5,step:1.7}}],
    ['below',0,16,0],['through',0,16,.72,{body:{ground:-1,vy:7.5}}],
    ['ledge',0,16,1.65,{body:{ground:7}}],['jump',0,24.8,2.1,{body:{ground:-1,vy:2}}],
    ['wind',6,10.21,4.1,{body:{ground:-1,wind:true}}],['cross',7,114.36,.3],
    ['gate',0,104,0],['hazard',9,47.1,1.3,{body:{ground:-1,vy:-1.67}}],
    ['chest',0,37.6,3.1,{body:{ground:10}}],
    ['merchant',0,47.67,1,{height:3.66,x:49.05,y:2.22,time:1.1}],
    ['lamp',0,47.75,1,{time:1.55}],
    ['mona',2,12,0,{height:3.48,x:13.23,y:1.3,time:1.57}],
    ['counter',1,42.67,0,{time:1.52}],
    ['blade',0,8,0,{height:4.2,x:8.5,y:1.36,body:{span:.245,swing:.175,style:'cut',combo:1}}],
    ['sunrise',9,4.1,0,{height:4.29,x:3.83,y:1.27,outfit:5,levels:{wing:2,blade:5,fairy:3},body:{vx:5,step:1.7}}],
    ['flight',3,10,3.7,{height:4.31,x:10.43,y:4.48,outfit:1,levels:{wing:1,blade:3},body:{vx:5.1,ground:-1,vy:5}}],
    ['berry',3,14,0],['chime',6,17,0],['luna',9,22,1.2],
    ...['koi','sprite','bell','boat'].map((name,i)=>[name,i*3,2.6,0,{time:1.65}]),
    ['pool',3,4.1,0,{x:4.4,height:4.61,y:1.3,pin:'pool',levels:{blade:2,wing:1}}],
    ['bloom',6,4.1,0,{x:3.65,height:4.8,y:1.38,pin:'bloom',outfit:1,body:{vx:13,dash:.11}}],
    ['echo',9,3.55,0,{x:5.24,height:4.61,y:1.28,pin:'echo',outfit:3,levels:{blade:4,wing:2}}],
    ['hour',11,21.7,0,{x:24,y:1.89,height:6.35,time:1.84,pin:'hour',outfit:5,body:{magic:.29}}],
    ...['king','witch','golem','dragon'].map((name,i)=>[name,i*3+2,21.7,0,{x:24,y:1.89,height:6.35,time:1.84}])
  ]){
    if(shots&&!shots.includes(name)) continue
    const r=await run('check.shot(...'+JSON.stringify(args)+')')
    report(name,r)
    if(!has('quick')||shots)await snap(name,100)
  }
  if (await run('check.app.view.renderer.getContext().getError()')) throw Error('WebGL error')
}
