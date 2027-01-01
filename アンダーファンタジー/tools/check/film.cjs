'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {spawn,execFileSync}=require('node:child_process')
const {once}=require('node:events')
const assert=require('node:assert/strict')
const {writeWav}=require('./sound.cjs')
const {productName}=require('../../package.json')

module.exports=async ({win,run,until,report,output,has})=>{
  const wc=win.webContents,draft=has('draft')||has('quick')
  const [w,h,fps]=has('quick')?[960,540,10]:draft?[1280,720,30]:has('hd')?[1600,900,60]:[1920,1080,60]
  const name=draft?'draft':'film'
  const raw=path.join(output,name+'-silent.mp4'),wave=path.join(output,name+'.wav')
  const file=path.join(output,name+'.mp4'),summary=path.join(output,name+'.json')
  const ffmpeg='ffmpeg.exe',opt={windowsHide:true,encoding:'utf8'}
  execFileSync(ffmpeg,['-version'],opt)
  win.setContentSize(w,h+2)
  await until('innerWidth==='+w+'&&innerHeight==='+String(h+2))
  assert.ok(wc.isOffscreen())
  wc.setFrameRate(60)
  wc.startPainting()
  const {total,chapters}=await run('(async()=>{const r=await import("./tools/check/reel.js");const s=check.reel=await r.prepareReel(check,'+fps+');return {total:s.total,chapters:s.chapters}})()')
  const duration=total/fps
  report('capture',w,h,fps,total,duration)
  const begin=Date.now()
  const vf=['crop='+w+':'+h+':0:0','scale=in_range=full:out_range=tv:out_color_matrix=bt709','format=yuv420p',
    'fade=t=in:st=0:d=0.18','fade=t=out:st='+(duration-.32).toFixed(3)+':d=0.32'].join(',')
  const child=spawn(ffmpeg,['-y','-nostdin','-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','bgra',
    '-framerate',String(fps),'-video_size',w+'x'+(h+2),'-i','pipe:0','-an','-vf',vf,
    '-c:v','libx264','-preset',draft?'ultrafast':'veryfast','-threads','3','-crf',draft?'18':'16',
    '-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',raw],
    {windowsHide:true,stdio:['pipe','ignore','pipe']})
  let errors='',failure=null
  child.stderr.on('data',x=>{errors+=x})
  child.stdin.on('error',e=>{failure=e})
  const finished=once(child,'close')
  let next=null,missed=0,lastId=0,painted=0
  const onPaint=(_event,_dirty,image)=>{
    if(!next||!image)return
    const size=image.getSize()
    if(w!==size.width||h+2!==size.height)return
    const bytes=image.toBitmap()
    let id=0
    for(let j=0;j<16;j++)id|=Number(bytes[((h+1)*w+j)*4]>126)<<j
    lastId=id
    painted++
    if(id!==next.target){missed++;return}
    next.resolve(bytes)
    next=null
  }
  wc.on('paint',onPaint)
  try {
    for(let i=0;i<total;i++){
      if(failure)throw Error(failure.message+' '+errors)
      let timer,poke
      const stamp=new Promise((resolve,reject)=>{
        next={target:i+1,resolve}
        poke=setInterval(()=>wc.invalidate(),215)
        timer=setTimeout(()=>reject(Error('Frame '+i+' missing, last stamp '+lastId+', paints '+painted)),9800)
      })
      try {
        const [pixels,label]=await Promise.all([stamp,run('check.reel.render('+i+')')])
        if(label)report('scene',label,'elapsed',((Date.now()-begin)*.001).toFixed(1))
        if(!child.stdin.write(pixels))await once(child.stdin,'drain')
      } finally {clearInterval(poke);clearTimeout(timer)}
      if(i>0&&i%240===0)report('frame',i,total,'skipped stale paints',missed)
    }
    child.stdin.end()
    const [exit]=await finished
    if(exit!==0)throw Error('ffmpeg '+exit+' '+errors)
  } finally {
    wc.removeListener('paint',onPaint)
    if(child.exitCode===null)child.kill()
  }
  const {data,...sound}=await run('check.reel.mix()')
  writeWav(wave,data)
  assert.ok(sound.peak>.18&&sound.rms>.018&&sound.clipped===0,'audio level')
  assert.ok(sound.log.some(e=>e[1]==='second'&&e[2]==='hit'&&e[3]===11),'stronger sword')
  assert.ok(sound.log.some(e=>e[1]==='try'&&e[2]==='wing'),'boots used in a preview')
  assert.ok(sound.log.some(e=>e[2]==='arena')&&sound.log.some(e=>e[2]==='star'),'guardian and shards')
  const args=['-y','-hide_banner','-loglevel','error','-i',raw,'-i',wave,'-map','0:v:0','-map','1:a:0',
    '-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart','-shortest','-metadata','title='+productName,file]
  execFileSync(ffmpeg,args,opt)
  const meta=JSON.parse(execFileSync('ffprobe.exe',['-v','error','-show_entries','format=duration,size:stream=codec_name,width,height,nb_frames,r_frame_rate','-of','json',file],opt))
  assert.equal(+meta.streams[0].nb_frames,total)
  assert.equal(meta.streams[1].codec_name,'aac')
  const elapsed=(Date.now()-begin)*.001
  fs.writeFileSync(summary,JSON.stringify({total,w,h,fps,chapters,elapsed,painted,missed,meta,...sound},null,2))
  if(!draft){
    const dist=path.resolve(output,'..','dist')
    fs.mkdirSync(dist,{recursive:true})
    fs.copyFileSync(file,path.join(dist,productName+'-プレイ動画.mp4'))
  }
  report('reel',meta,'seconds rendering',elapsed,'peak',sound.peak,'rms',sound.rms)
}
