import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {scores} from './scores.mjs'
import {Music} from './music-kit.mjs'
import {RATE} from '../../src/audio/effects.js'
import {stream,mod} from '../../src/math.js'

const scales={
  major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10],lydian:[0,2,4,6,7,9,11]
}
export function compose(name){
  const s=scores[name],m=s.meter,random=stream(812+s.bpm)
  const bars=s.lines.flatMap(line=>line.split('|')).map(v=>v.trim())
  const track=new Music(s.bpm,m,bars.length,s.swing)
  const tone=i=>s.key+Math.floor(i/7)*12+scales[s.mode||'major'][mod(i,7)]
  const song=s.style, march=song==='march',waltz=song==='waltz',swing=song==='swing'
  const soft=song==='veil'||song==='crystal', ternary=m===6
  const play=(kind,key,start,len,gain,pan=0,send=.35)=>
    track.play(kind,key,start+random()*.038,len,gain*(.935+.12*random()),pan,send)
  for(const [bar,measure] of bars.entries()){
    const section=Math.floor(bar/8),end=bar%8===7
    const t=bar*m, lead=s.lead[section]
    const degree=Number(measure[0])-1,root=tone(degree)
    const chord=i=>tone(degree+i)
    const [line,answer]=measure.slice(2).split(' / ')
    const air=section===2&&s.lead.length===4
    const last=section===s.lead.length-1
    function melody(text,part) {
      if(!text)return
      if(text.length!==m) throw Error('meter: '+measure)
      const voice=part?'celesta':lead
      for(let k=0;k<text.length;k++){
        const ch=text[k]
        if(ch==='.'||ch==='-')continue
        const deg='abcdefg1234567ABCDEFG'.indexOf(ch)-7
        if(deg< -7)throw Error('note: '+measure)
        const midi=tone(deg)
        let span=1
        while(text[k+span]==='-')span++
        const at=t+k
        let gain=(voice==='violins'?.268:voice==='celesta'?.214:voice==='reed'?.183:.204)*(span===1?.92:1)
        if(voice==='marimba')gain=.289
        if(voice==='horn')gain=.29
        if(part)gain=.116
        if(swing)gain*=.95
        play(voice,midi,at,span*(swing?.74:.83),gain,part?.49:-.094,part?.68:soft?.615:.365)
        if(!part && (last||march||name==='title') && (k===0||span>1 || march)) {
          const other=march?'viola':voice==='celesta'?'flute':'celesta'
          const delta=march?-12:voice==='celesta'?0:k===0?12:0
          play(other,midi+delta,at+.035,span*.72,march?.144:.065,.163,.56)
        }
        if(!part && soft && span>2 && deg<9)play('air',midi+12,at+.11,span*.55,.041,.22,.68)
        if(!part && swing && k===0)play('pluck',midi-12,at,span*.55,.065,.3,.29)
      }
    }
    melody(line,false)
    melody(answer,true)
    // Bass and soft inner voicings. Keep the third and the fifth nearby
    // when changing harmony, so the texture stays under the solo part.
    const bass=root-24
    const low=chord(4)-24
    const pizz=waltz||swing||song==='spring'
    const pad=soft?'air':'violins'
    const range=k=>k>=s.key+4?k-12:k
    const inside=[range(root),range(chord(2)),range(chord(4))]
    const dynamic=air?.83:1
    const boom=march?.249:soft?.147:.194
    play('bass',bass,t,ternary?2.63:3.74,boom*dynamic,0,.065)
    play('bass',low,t+m/2,ternary?2.24:3.19,boom*.8*dynamic,.04,.064)
    if(swing || march || song==='spring'){
      play('bass',bass+12,t+3,1,.087,.09,.071)
      play('bass',end?low:bass,t+7,.83,.12,-.09,.091)
    }
    if(!pizz || air || last) {
      inside.forEach((key,i)=>{
        play(pad,key,t+.043*i,m-.36,(march?.097:pizz?.046:pad==='air'?.073:.057)*dynamic,
          [-.52,.36,.66][i],soft?.4:.25)
      })
    }
    if(pizz) {
      for(const k of waltz?[1,2,4,5]:swing?[1,3,5,7]:[2,3.5,6]){
        const kind=waltz?'pluck':swing?'harp':'pluck'
        inside.forEach((key,i)=>play(kind,key,t+k+i*.038,.72,(i===1?.124:.073)*dynamic,[-.4,.3,.39][i],.3))
      }
    }
    const arp=ternary?[0,4,7,9,7,4]:bar%2===0?[0,4,7,9,4,7,11,9]:[0,4,9,7,4,9,7,2]
    for(const [i,d] of arp.entries()){
      if(pizz && (i%2===1 && !last || i%2===0 && bar%2)) continue
      const key=chord(d)-(root>=s.key+8?24:12)
      const v=march?.116:soft?.119:pizz?.093:.102
      const pan=(i/arp.length-.5)*1.18
      play(march?'pluck':'harp',key,t+i,1.72,v*dynamic,pan,soft?.48:.27)
      if(march && !air && (i<3||i>=4&&i<7)){
        play('viola',i%2===0?bass+12:low+12,t+i,.71,.135,-.3,.108)
        play('bass',i%2===0?bass:low,t+i,.69,.078,0,.05)
      }
    }
    if((bar%4===3 || song==='crystal'&&bar%2)&&!answer){
      for(const [i,k] of [2,4,7,9].entries())play('celesta',chord(k),t+m-2+i*.5,1.1,.068,.46-i*.22,.61)
    }
    if(soft) {
      if(!air && (section>0 || name==='luna'||name==='chime')) {
        track.beat('boom',t,.13)
        track.beat('brush',t+m/2,.055,.45)
        if(!ternary)track.beat('wood',t+6,.044,-.32)
      }
      if(bar%8===0)track.beat('roll',t,.112,.25,.53)
      if(bar%2===0)track.beat('jingle',t+m-1,.052,-.61,.48)
    } else {
      track.beat('boom',t,march?.334:.16)
      track.beat('boom',t+m/2,march?.26:.11)
      if(march){
        track.beat('drum',t+2,.263,-.146)
        track.beat('drum',t+6,.273,-.122)
        if(bar%2)track.beat('boom',t+3,.19)
        if(end)for(let j=0;j<4;j++)track.beat('drum',t+6+j*.5,.139+j*.036,-.6+.28*j)
        if(bar%4===0)track.beat('roll',t,.172,.42)
      }else {
        track.beat('wood',t+(waltz?2:2),.094,.28)
        track.beat(waltz?'wood':'drum',t+(waltz?5:6),.121,-.31)
        if(end)track.beat('jingle',t+m-1,.124,.46)
      }
      for(let i=0;i<m;i++)if(i%2||march)track.beat(i%4===3?'jingle':'brush',t+i,i%2?.075:.048,.49)
    }
  }
  return track.render(march?1.06:1)
}
// Starweave は同梱の録音を使う。譜面のある8曲だけを書き出す。
for(const name of Object.keys(scores)){
  const args=process.argv.slice(2)
  if(args.length&&!args.includes(name))continue
  const data=compose(name)
  if(!data.every(Number.isFinite))throw Error(name)
  const target=fileURLToPath(new URL('../../assets/audio/'+name+'.ogg',import.meta.url))
  const job=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','f32le','-ar',String(RATE),'-ac','2','-i','pipe:0',
    '-c:a','libvorbis','-q:a','5','-metadata','title='+scores[name].name,'-metadata','album=アンダーファンタジー',
    '-bitexact',target],{input:Buffer.from(data.buffer),windowsHide:true})
  if(job.status!==0)throw Error(String(job.error||job.stderr))
  console.log(name,scores[name].name,(data.length/(2*RATE)).toFixed(2)+' s')
}
