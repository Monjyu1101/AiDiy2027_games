import {execFileSync} from 'node:child_process'
import {mkdirSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import electron from 'electron'

const root=fileURLToPath(new URL('../../',import.meta.url))
const options={cwd:root,stdio:'inherit',windowsHide:true}
const out=join(root,'dist','鈴鹿ラリー-demo.mp4')
if(!process.argv.includes('--encode-only'))execFileSync(electron,['.','--verify','--film'],options)
const seconds=statSync(join(root,'.check','film','audio.pcm')).size/(48000*4)
const frames=Math.round(seconds*30)
if(!frames||!statSync(join(root,'.check','film',String(frames-1).padStart(4,'0')+'.jpg')).size)throw Error('Incomplete video')
mkdirSync(join(root,'dist'),{recursive:true})
execFileSync('ffmpeg.exe',[
  '-v','error','-nostdin','-y','-framerate','30','-start_number','0','-i','.check/film/%04d.jpg',
  '-f','s16le','-ar','48000','-ac','2','-i','.check/film/audio.pcm',
  '-t',String(seconds),'-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
  '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
  '-c:v','libx264','-preset','veryfast','-crf','20','-maxrate','26M','-bufsize','39M','-threads','6',
  '-c:a','aac','-b:a','224k','-af','afade=in:d=0.13,afade=out:st='+(seconds-.41)+':d=0.41',
  '-metadata','title=鈴鹿ラリー　Astra 63','-movflags','+faststart',out
],options)
console.log('Rendered',frames,'frames /',seconds,'s',out)
