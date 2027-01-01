import fs from 'node:fs'
import {Sample,sine,note} from './synth.mjs'
import {RATE,cues,readBank} from '../../src/audio/effects.js'
import {TAU,sat} from '../../src/math.js'

const data={}
const sound=(name,length,run,drive=1.04)=>{
  const v=new Sample(length,56257+name.length*16)
  run(v)
  data[name]=v.finish(.89,drive)
}
// Continuous chirps for jumps, the shopkeeper's chirrup and star spells.
function bubble(s,t0,f1,f2,sec,v=1,curve=2.3) {
  let p=0
  s.voice(t0,sec,t=>{
    const u=t/sec, f=f2+(f1-f2)*Math.pow(1-u,curve)
    p+=f/RATE
    const shape=Math.min(1,t*242)*sat((1-u)*3.1)*(.76+.24*(1-u))
    return v*shape*(sine(p)+sine(p*2.005)*.19+sine(p*3)*.038)
  })
}
function flutter(s,t0,from,to,duration,gain=1,power=1) {
  let lo=0,hi=0,mid=0
  s.voice(t0,duration,t=>{
    const q=t/duration, pos=Math.pow(q,power), f=from+(to-from)*pos
    const w=s.random()*2-1
    lo+=(w-lo)*(1-Math.exp(-TAU*f*.48/RATE))
    hi+=(w-hi)*(1-Math.exp(-TAU*f*1.82/RATE))
    mid+=(hi-lo-mid)*.55
    return gain*(mid*.83+hi-lo)*Math.sin(Math.PI*q)**1.64
  })
}
const jingle=(s,notes,gap=.09,tail=.181,gain=.64)=>{
  s.run(notes,.001,gap,gain,tail)
  notes.forEach((n,i)=>{
    const t=gap*i
    if(i%2===0)s.ping(t,note(n-12),gain*.51,tail*.98,6,.009)
    s.ping(t,note(n)*3.993,gain*.05,tail*.6,17,.002)
  })
  s.smear(.107,.099)
}
sound('cursor',.125,s=>{bubble(s,0,528,859,.063,.39);s.ping(.024,1320,.22,.022)})
sound('select',.54,s=>jingle(s,[74,81],.063,.091))
sound('cancel',.36,s=>jingle(s,[71,66],.051,.063))
sound('open',.73,s=>{bubble(s,.002,356,1143,.16,.24);jingle(s,[69,76,83],.054,.114)})
sound('depart',1.4,s=>jingle(s,[62,69,76,78,81],.077,.217))
sound('error',.36,s=>{bubble(s,.002,312,197,.107);bubble(s,.128,267,176,.117)})
sound('buy',1.23,s=>{
  bubble(s,.029,525,854,.168,.31)
  bubble(s,.183,939,1181,.123,.34)
  jingle(s,[74,78,81,86,90],.083,.155)
})
sound('step',.148,s=>s.noise(0,1.09,.021,211,2117).noise(.014,.53,.016,1103,4351).ping(.001,98,.29,.013,97))
sound('jump',.405,s=>{
  bubble(s,0,262,733,.182,.57,1.12)
  s.noise(0,.94,.046,360,2140).ping(.009,163,.39,.043,75)
  s.ping(.153,734,.37,.059,128,.009)
})
sound('wing',.571,s=>{
  flutter(s,0,631,5614,.175,.83)
  jingle(s,[76,83,88],.044,.085)
})
sound('land',.24,s=>s.noise(.003,.65,.031,264,5530).noise(.04,.63,.026,151,3218)
  .ping(.001,103,.74,.029,67).ping(.025,179,.24,.023,87))
sound('drop',.336,s=>{flutter(s,.001,2400,430,.205,1.3);bubble(s,.011,504,228,.11,.31)})
sound('dash',.403,s=>{
  flutter(s,.001,325,6212,.21,1.8,.8)
  flutter(s,.081,4100,438,.267,1.24)
  bubble(s,.024,231,82,.172,.47)
  s.ping(.054,682,.25,.062,517)
})
for(const [kind,hz,finish,t,key] of [
  ['cut',2800,340,.183,81],['back',2079,469,.19,83],['round',4610,230,.271,86],
  ['rise',413,3220,.229,88],['dive',1880,141,.241,77]]){
  sound(kind,.47,s=>{
    flutter(s,.002,hz,finish,t,1.84,.77)
    const a=kind==='round'
    bubble(s,.01,a?468:318,kind==='rise'?625:123,t*.89,.26)
    s.ping(t*.46,note(key),.17,.071,18)
    if(a){flutter(s,.102,1930,871,.243,1.31);s.ping(.142,note(key+7),.19,.078)}
  })
}
function boom(s,ratio=1) {
  s.ping(0,73*ratio,1,.14,162).ping(.011,117*ratio,.81,.09,196)
    .noise(.004,2.14,.052,240,6711).noise(.03,2.7,.106,40,1631)
    .modes(.002,[223,347,554,1243],[.47,.26,.27,.193],.047)
}
sound('slam',.771,s=>{boom(s);s.bell(.038,74,.25,.152).smear(.063,.22)})
sound('hit',.363,s=>{
  s.noise(.003,1.95,.027,263,8480).ping(.004,139,1,.05,296,.001,.01)
    .ping(.002,438,.52,.024,721).ping(.003,1352,.36,.047,121)
    .modes(.015,[681,1712,3243],[.22,.19,.17],.051)
},1.34)
sound('block',.48,s=>s.noise(.002,1.38,.028).modes(.001,[265,877,1683,2391,3568],[.85,.64,.45,.41,.15],.079))
sound('parry',.78,s=>{s.noise(0,1.64,.043,178,8407);jingle(s,[88,93,100],.035,.105)})
sound('hurt',.622,s=>{
  s.ping(.001,127,1,.114,131).noise(0,2.17,.062,125,4771)
  bubble(s,.04,756,252,.266,.5,.526)
  bubble(s,.048,536,168,.254,.27,.59)
})
sound('vanish',.61,s=>{bubble(s,.001,554,121,.168,.87);jingle(s,[81,86],.054,.067,.38);flutter(s,.041,1470,280,.261)})
sound('scatter',.72,s=>{
  s.noise(.003,.73,.063,151,5182)
  for(let i=0;i<7;i++)s.bell(i*.031,80+[0,5,3,7,12,9,7][i],.7-i*.054,.047)
})
sound('coin',.375,s=>{s.bell(0,86,.51,.047).bell(.043,93,.8,.062);s.ping(.045,3527,.17,.029)})
sound('clink',.223,s=>s.modes(0,[927,1811,2317,3652],[.39,.62,.27,.14],.039).click(.002,.21))
sound('star',1.625,s=>{
  flutter(s,0,871,4110,.275,.48)
  jingle(s,[74,81,83,86,90,93],.083,.23)
  s.bell(.4,74,.42,.235).smear(.146,.193)
})
sound('lamp',1.55,s=>{s.noise(.014,.43,.17,88,4173);jingle(s,[69,74,78,81],.102,.238);s.ping(.007,293,.47,.26)})
sound('chest',.766,s=>{s.knock(0,.78,1.3).click(.064,.34);bubble(s,.063,249,537,.156,.44);s.bell(.204,81,.42,.114)})
sound('bounce',.665,s=>{
  s.ping(0,103,.87,.102,214)
  bubble(s,.002,150,721,.251,.65,1.03)
  s.bell(.164,86,.38,.087)
})
sound('wind',.86,s=>{flutter(s,0,240,2582,.78,.95);flutter(s,.13,1683,793,.712,.43);s.run([74,81,86],.07,.139,.116,.11)})
sound('splash',.78,s=>{
  flutter(s,0,347,7341,.358,.99)
  s.noise(0,.84,.19,351,3308)
  for(let i=0;i<6;i++)bubble(s,i*.061,231+i*53,411+i*84,.079,.34)
})
sound('return',.69,s=>{jingle(s,[62,69,74],.062,.105);flutter(s,.017,531,1954,.41,.4)})
sound('heal',.89,s=>jingle(s,[76,79,83,88],.084,.136))
sound('magic',.84,s=>{
  flutter(s,.001,4916,538,.363,1.18)
  jingle(s,[81,88,93],.041,.125,.46)
  bubble(s,.009,852,180,.365,.39)
})
sound('empty',.31,s=>{bubble(s,.004,739,349,.06,.46);s.click(.094,.23).ping(.098,391,.68,.021)})
sound('pico',.417,s=>{bubble(s,.009,611,1254,.093,.46);s.bell(.038,90,.45,.056)})
sound('warn',.29,s=>{bubble(s,.004,327,514,.111,.42);s.ping(.037,896,.23,.04)})
sound('spit',.31,s=>{s.noise(0,1,.025,121,2671);bubble(s,.001,469,134,.115,.81)})
sound('hammer',.403,s=>{s.knock(.061,1.14,.88);flutter(s,0,2513,384,.11,.97)})
sound('arena',1.62,s=>{
  boom(s,.75)
  s.run([57,64,69,72],.03,.12,.56,.205).smear(.083,.3)
})
sound('rage',1.21,s=>{bubble(s,0,147,330,.4,.37);boom(s,.79);s.run([62,69,74],.071,.112,.62,.175)})
sound('cast',.91,s=>{flutter(s,.001,674,5836,.33,1.45);s.run([74,72,69,62],0,.06,.36,.139)})
sound('lift',.647,s=>{flutter(s,.001,2790,237,.544,1.81);bubble(s,.01,92,398,.39,.41,.86)})
sound('crash',1.02,s=>{boom(s,.79);s.knock(.039,.84,.63).noise(.076,.81,.164,27,1628).smear(.083,.25)})
sound('victory',2.55,s=>{
  boom(s,.86)
  s.run([50,57,62,66,69],.206,.173,.52,.311)
  jingle(s,[74,78,81,86,90,88,86,93],.121,.224,.84)
  s.smear(.115,.245)
})
sound('lost',1.83,s=>{
  s.run([76,74,69,66],.073,.232,.62,.196)
  s.run([64,62,57,54],.079,.232,.36,.226).smear(.13,.147)
})
sound('clear',1.87,s=>{
  jingle(s,[69,74,78,81,86],.128,.214)
  for(const k of [62,66,69,76])s.bell(.513,k,.34,.234)
})
const parts=[]
const head=Buffer.alloc(12)
head.write('UFFX')
head.writeUInt32LE(RATE,4)
head.writeUInt32LE(cues.length,8)
parts.push(head)
for(const k of cues){
  const pcm=data[k]
  if(!pcm || !pcm.every(Number.isFinite))throw Error(k)
  const length=Buffer.alloc(4)
  length.writeUInt32LE(pcm.length)
  parts.push(length,Buffer.from(Int16Array.from(pcm,x=>Math.round(x*32767)).buffer))
}
const file=Buffer.concat(parts)
readBank(file.buffer.slice(file.byteOffset,file.byteOffset+file.length))
fs.writeFileSync(new URL('../../assets/audio/foley.bin',import.meta.url),file)
console.log('Synthesized',cues.length,'effects,',file.byteLength,'bytes')
