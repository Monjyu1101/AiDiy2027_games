'use strict'
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const fs = require('node:fs')
const path = require('node:path')
const {writeWav} = require('./sound.cjs')

function ffmpeg(args, pipe = false) {
  const process = spawn('ffmpeg.exe', ['-nostdin','-loglevel','error','-y', ...args],
    {windowsHide:true, stdio:[pipe ? 'pipe' : 'ignore','ignore','pipe']})
  let errors = ''
  process.stderr.on('data', chunk => { errors += chunk.toString().slice(-512) })
  const done = once(process,'close')
  return {
    async feed(buffer) {
      if (!process.stdin.write(buffer)) await once(process.stdin, 'drain')
    },
    async close() {
      process.stdin?.end()
      const [code] = await done
      if (code !== 0) throw Error('FFmpeg failed ' + code + ' ' + errors)
    },
    stop() { if (process.exitCode === null) process.kill() }
  }
}

module.exports = async ({run,win,has,until,delay,output,report}) => {
  const quick = has('quick'), fps = quick ? 30 : 60
  const width = quick ? 960 : has('hires') ? 1600 : 1280
  const height = width * 9 / 16
  const prefix = has('calm') ? 'calm' : has('table-only') ? 'overhead' :
    has('aboard') ? 'aboard' : quick ? 'review' : 'preview'
  const first = Math.round(fps * 5 / 3)
  // 22 bars at the table's 144 bpm after the title. Leave the final
  // jackpot and its three moving balls in the wide shot before fading.
  const frames = quick ? fps*26 : first + Math.round(fps*22*4*60/144)
  const params = {width,height,fps,frames,first,calm:has('calm'),tableOnly:has('table-only'),aboard:has('aboard')}
  const file = extension => path.join(output, prefix + extension)
  win.setContentSize(width,height)
  await until('innerWidth===' + width + ' && innerHeight===' + height, 7500)
  await run('check.clean(); check.app.resize();document.fonts.ready.then(()=>true)')
  await delay(620)
  const title = await win.webContents.capturePage(undefined,{stayHidden:true})
  if (title.isEmpty() || title.getSize().width !== width || title.getSize().height !== height) throw Error('Size mismatch')
  const firstFrame = title.toJPEG(98)
  await run("import('./tools/check/film.js').then(m=>m.capture(check.app," + JSON.stringify(params) + '))')
  const codec = ffmpeg(['-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
    '-filter_threads','1','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,fade=out:st=' +
      ((frames / fps) - .41) + ':d=0.4',
    '-an','-vcodec','libx264','-threads','2','-preset',quick ? 'veryfast' : 'faster','-crf',quick ? '18' : '16',
    '-g',String(2*fps),'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',file('-picture.mp4')], true)
  const start = Date.now()
  try {
    for (let i = 0; i < first; i++) await codec.feed(firstFrame)
    for (let i = first; i < frames; i++) {
      const data = await run('captureGame.frame(' + i + ')')
      await codec.feed(Buffer.from(data, 'base64'))
      if (i % (4 * fps) === 0) {
        const msg = 'Movie ' + i + '/' + frames + ' (' + ((Date.now()-start)/1000).toFixed(1) + ' s)'
        console.log(msg)
        report(msg)
      }
    }
    await codec.close()
    const {data, ...details} = await run('captureGame.finish()')
    writeWav(file('.wav'), data)
    fs.writeFileSync(file('.json'), JSON.stringify({...params,...details},null,2))
    const mux = ffmpeg(['-i',file('-picture.mp4'),'-i',file('.wav'),'-map','0:v:0','-map','1:a:0',
      '-c:v','copy','-c:a','aac','-b:a','192k','-af','afade=t=out:st=' + (frames/fps - .6) + ':d=0.57',
      '-metadata','title=ピンボーラー   DRAGON ORBIT','-movflags','+faststart',file('.mp4')])
    await mux.close()
    report('captured',file('.mp4'),params,details.stats,details.audio)
    console.log(file('.mp4'),details.score)
  } finally {
    codec.stop()
  }
}
