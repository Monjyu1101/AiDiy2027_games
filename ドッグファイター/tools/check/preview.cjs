// Development only. The input pipe receives only the game's two canvas
// buffers. Nothing is captured from the desktop or from a microphone.
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
module.exports=async({win,run,delay,output,report,has})=>{
  win.webContents.setAudioMuted(true)
  const low=has('draft')
  const w=low?960:1600,h=low?540:900
  win.setContentSize(w,h)
  await delay(270)
  const {fps,length}=await run(`(async()=>{
    const {preview}=await import('./tools/check/footage.js')
    const p=window.preview=preview(check.app,${w},${h})
    return {fps:p.fps,length:p.length}
  })()`)
  report('preview',w,h,fps,length)
  const music=fs.readFileSync(path.join(__dirname,'../../assets/audio/skyline.ogg')).toString('base64')
  const {data,peak,events}=await run("window.preview.track('"+music+"')")
  report('preview audio',peak,events)
  const file=path.join(output,'preview.pcm')
  const track=Buffer.from(data,'base64')
  assert.equal(track.length,length*48000/fps*4)
  assert.ok(peak>.1&&peak<1)
  fs.writeFileSync(file,track)
  fs.writeFileSync(path.join(output,'preview-markers.json'),JSON.stringify({fps,length,peak,events}))
  if(has('audio-only'))return
  const seconds=length/fps
  const movie=path.join(output,low?'draft.mp4':'preview.mp4')
  const encoder=spawn('ffmpeg',[
    '-nostdin','-y','-v','error','-threads','1','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','pipe:0',
    '-f','s16le','-ar','48000','-ac','2','-i',file,
    '-vf','scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,fade=in:d=0.22,fade=out:st='+(seconds-.6)+':d=0.6',
    '-af','afade=in:d=0.2,afade=out:st='+(seconds-.88)+':d=0.87',
    '-c:v','libx264','-crf',low?'20':'16','-threads','2','-preset','veryfast',
    '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-c:a','aac','-b:a','224k','-movflags','+faststart',movie
  ],{windowsHide:true,stdio:['pipe','ignore','pipe']})
  let message='',error=null
  encoder.stderr.on('data',b=>message+=String(b))
  encoder.stdin.on('error',e=>error=e)
  const result=once(encoder,'close')
  const frames=[20,69,95,164,212,261,358,438,504,551,648,688,752,805,844,886,940,994]
  const start=Date.now()
  try {
    for(let i=0;i<length;i+=6) {
      if(error)throw Error(error.message+' '+message)
      const images=await run('preview.capture(6)')
      for(let j=0;j<images.length;j++){
        const buf=Buffer.from(images[j],'base64')
        if(frames.includes(i+j))fs.writeFileSync(path.join(output,'still-'+(i+j)+'.jpg'),buf)
        if(buf.length<10000)throw Error('Empty frame '+(i+j))
        if(!encoder.stdin.write(buf))await once(encoder.stdin,'drain')
      }
      if(i%120===0)report('preview frames',i+images.length,Math.round((Date.now()-start)/1000))
    }
    encoder.stdin.end()
    const [exit]=await result
    if(exit!==0)throw Error(message||error?.message||'Encoding failed')
    report('movie',movie,seconds,fs.statSync(movie).size)
  } finally {
    if(encoder.exitCode==null)encoder.kill()
  }
}
