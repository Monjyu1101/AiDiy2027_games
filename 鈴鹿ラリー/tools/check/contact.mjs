import {execFileSync} from 'node:child_process'
import {writeFileSync,existsSync} from 'node:fs'
const images=[]
for(let s=60;s<5821;s+=160){
  const name='lap-'+s+'-s.png'
  if(existsSync('.check/'+name))images.push("file '"+name+"'")
}
console.log(images.length)
writeFileSync('.check/frames.txt',images.join('\n'))
execFileSync('ffmpeg',['-v','error','-y','-f','concat','-i','.check/frames.txt','-vf','scale=345:194,tile=5x8','-frames:v','1','.check/contact.jpg'],{windowsHide:true})
