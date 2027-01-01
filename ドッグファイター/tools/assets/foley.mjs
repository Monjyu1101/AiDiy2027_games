// Deterministic stereo effects bank, synthesized from scratch. Each sound
// is assembled from low-end impact, pressure/noise layers and small early
// reflections. No samples or audio encoder required to rebuild it.
import {readFileSync,writeFileSync} from 'node:fs'
import {crc32} from 'node:zlib'
import {deepEqual} from 'node:assert/strict'
import {randomSource,clamp,TAU} from '../../src/math.js'
import {effects} from '../../src/audio/effects.js'
import {buildCombat,gunStop} from './combat.mjs'
let random=randomSource(7037351)
const rate=32000
const frame=t=>Math.round(t*rate)
const exp=Math.exp
const sin=Math.sin
const noise=()=>random()*2-1
const chunks=[]
const index={}
let total=0
function pan(gain,p,side) {return gain*Math.sqrt(1+p*(side?1:-1))}
function shape(t,a,d,len) {
  return Math.min(1,t/a)*Math.min(1,Math.max(0,(len-t)/Math.min(len*.19,.12)))*exp(-t*d)
}
function make(name,duration,mix,volume=.91) {
  const n=frame(duration),channels=[new Float32Array(n),new Float32Array(n)]
  function add(at,sec,f,level=1,position=0) {
    const start=frame(at),count=Math.min(n-start,frame(sec))
    const l=pan(level,position,0),r=pan(level,position,1)
    for(let j=0;j<count;j++){
      const a=f(j/rate,j,count),i=start+j
      channels[0][i]+=a*l
      channels[1][i]+=a*r
    }
  }
  function pitch(at,sec,from,to,speed,gain,attack=.002,decay=6,position=0,saturation=0) {
    let phase=0
    add(at,sec,t=>{
      phase+=TAU/rate*(to+(from-to)*exp(-speed*t))
      const y=sin(phase)
      return (saturation?Math.tanh(y*saturation):y)*shape(t,attack,decay,sec)
    },gain,position)
  }
  // Filtered signed pressure wave. Normalization compensates for the
  // narrower bandwidth of sub bass. Each stereo side has its own wind.
  function band(at,sec,lo,hi,gain,attack,decay,position=0,width=.53,mod=null) {
    const up=1-exp(-TAU*hi/rate),down=1-exp(-TAU*lo/rate)
    const boost=1.32/Math.sqrt(Math.max(.00002,up-down))
    for(let k=0;k<2;k++){
      let top=0,bottom=0,last=0
      const side=clamp(position+(k?width:-width),-.99,.99)
      add(at,sec,t=>{
        const v=noise()
        top+=up*(v-top)
        bottom+=down*(v-bottom)
        const y=top-bottom
        last+=up*(y-last)
        return last*boost*shape(t,attack,decay,sec)*(mod?mod(t):1)
      },gain*.676,side)
    }
  }
  function taps(list) {
    const src=channels.map(a=>a.slice())
    for(const [delay,amount,side,cut] of list){
      let z=0
      const k=frame(delay)
      for(let i=k;i<n;i++){
        z+=(src[1-side][i-k]-z)*cut
        channels[side][i]+=amount*z
      }
    }
  }
  function metal(at,base,size,level,p=0) {
    for(const [offset,pitchRatio,l]of [[0,1,1],[.006,1.52,.74],[.013,2.81,.43],[.004,4.23,.36],[.019,5.17,.22]]) {
      const f=base*pitchRatio
      pitch(at+offset,size,f*1.052,f,72,l*level,.0015,4.7/size,clamp(p+.29*noise(),-.99,.99))
    }
  }
  mix({band,pitch,metal,taps,add,n,channels,random,noise,rate})
  // Remove DC and inaudible frequencies before soft clipping, avoiding a
  // constant limiter load from summing long low-frequency envelopes.
  const output=Buffer.alloc(n*4)
  let peak=0,power=0
  for(const c of channels) {
    let dc=0
    for(let i=0;i<n;i++){
      dc+=.0043*(c[i]-dc)
      c[i]=Math.tanh(c[i]-dc)*Math.min(1,i/40,(n-i-1)/132)
      peak=Math.max(peak,Math.abs(c[i]))
      power+=c[i]**2
    }
  }
  for(let i=0;i<n;i++)for(let k=0;k<2;k++)
    output.writeInt16LE(Math.round(channels[k][i]*volume*31410/peak),4*i+2*k)
  index[name]=[total,n]
  chunks.push(output)
  total+=n
  console.log(name,duration.toFixed(2),(20*Math.log10(Math.sqrt(power/(n*2))*volume/peak)).toFixed(2)+' dB RMS')
}

for(let i=0;i<3;i++)make('gun'+i,.42,({band,pitch,metal,taps})=>{
  const d=.94+i*.05
  pitch(0,.21,235*d,65*d,55,.58,.0019,26,0,1.6)
  pitch(.008,.28,97*d,53,32,.45,.012,16)
  band(0,.094,2300,12600,.62,.001,48,0,.15)
  band(.004,.19,450,3100,.66,.006,27)
  band(.003,.29,86,623,.81,.004,17)
  band(.044,.35,160,1250,.14,.025,11)
  metal(.03,510*d,.105,.119,(i-1)*.3)
  band(.059,.051,1258,7196,.26,.003,88,.22)
  taps([[.019,.15,0,.73],[.025,.19,1,.71],[.118,.086,0,.34],[.155,.055,1,.31]])
},.94)
make('clack',.36,gunStop,.71)
// The weapon mechanism and the launch plume have separate noise streams.
random=randomSource(3602443037)
make('rocket',2.13,({band,pitch,metal,taps})=>{
  metal(.003,173,.23,.24,.42)
  band(.002,.123,510,9710,.58,.005,34,.05)
  pitch(.018,.36,158,46,32,.78,.012,9,0,1.36)
  pitch(.059,.88,88,39,12,.48,.052,4.76)
  const chuff=t=>.86+.06*sin(237*t)+.05*sin(36*t)+.04*sin(93*t)
  band(.016,.981,54,594,1.02,.066,3.83,0,.65,chuff)
  band(.048,1.782,243,3700,.59,.079,3.21,0,.91,chuff)
  band(.043,1.23,1752,10761,.31,.086,2.61,0,.8)
  band(.054,1.98,27,249,.51,.091,2.78,0,.52,chuff)
  pitch(.087,1.173,873,265,3.6,.075,.111,3.95,-.14)
  taps([[.077,.24,1,.35],[.12,.2,0,.3],[.34,.13,0,.26],[.42,.11,1,.27]])
})
for(let i=0;i<2;i++)make('boom'+i,3.68,({band,pitch,add,taps})=>{
  const f=i?1.15:1
  pitch(0,.362,162*f,48,22,.959,.008,9.1,0,1.31)
  pitch(.029,1.56,78*f,32,7,.735,.055,3.22)
  pitch(.123,1.17,94*f,32,6,.41,.068,3.17,.09,1.29)
  band(0,.65,638,9881,.953,.002,14,0,.92)
  band(.011,.9,158,1725,1.12,.021,5.92)
  band(.049,2.11,32,497,.84,.117,2.31,0,.87)
  band(.101,3.37,25,137,.92,.203,1.59)
  for(let j=0;j<12;j++){
    const d=.071+random()**2*1.17,gain=.62*exp(-d*1.31),p=noise()*.93
    band(d,.68,63,1520*exp(-d*.62),gain,.024,6.8,p,.25)
    pitch(d,.61,97+random()*46,41,14,gain*.82,.008,6.21,p)
  }
  for(let j=0;j<52;j++) {
    const d=.069+random()**2*1.5
    band(d,.082,810,7684,exp(-d*1.65)*.36,.001,56,noise()*.9,.14)
  }
  taps([[.052,.39,1,.35],[.084,.33,0,.25],[.182,.24,1,.21],[.279,.21,0,.184],
    [.365,.19,1,.124],[.422,.18,0,.14],[.615,.15,1,.072],[.834,.144,0,.09],[1.133,.09,1,.087],[1.246,.078,0,.069]])
},.97)

// Preserve the original noise streams when replacing the old hit and zip.
random=randomSource(2595069808)
make('pass',2.11,({band,pitch,add,taps})=>{
  const doppler=t=>1/(1+exp(-(t-.81)*13))
  const level=t=>.38/(.31+Math.abs(t-.81)*3)
  for(const k of [1,1.035,1.97,.51,3.45]) {
    let phase=0
    add(0,1.93,t=>{
      phase+=TAU/rate*(483-243*doppler(t))*k
      return sin(phase)*level(t)*shape(t,.44,.39,1.93)
    },k>1.2?.043:.118,0)
  }
  band(0,2.06,56,448,.73,.44,.14,0,.61,level)
  band(.025,2.07,321,6905,.65,.35,.16,0,.9,level)
  band(.631,.96,42,136,.84,.15,3.3,0,.43)
  pitch(.687,.47,145,51,17,.58,.018,6.3)
  taps([[.103,.26,1,.37],[.149,.24,0,.41]])
})
random=randomSource(354478832)
make('flare',1.035,({band,pitch})=>{
  for(let i=0;i<6;i++){
    const t=i*.052,p=i%2?.81:-.81
    band(t,.32,925,6640,.42,.006,13,p)
    band(t,.28,95,607,.56,.002,19,p)
    pitch(t,.19,376,89,41,.47,.003,19,p)
  }
  band(.031,1,1200,10639,.17,.11,3.62,0,.92)
})
make('sonic',2.21,({band,pitch,taps})=>{
  for (let t of [0,.147]) {
    pitch(t,.64,104,37,14,.903,.007,6.3)
    band(t,.52,365,9203,.84,.003,18.2)
    band(t,1.82,38,540,.81,.027,2.75,0,.83)
  }
  band(.08,1.91,106,3818,.43,.14,2.21,0,.95)
  taps([[.116,.37,0,.19],[.176,.42,1,.31],[.4,.23,0,.17],[.51,.25,1,.12]])
})
make('thunder',4.97,({band,pitch,taps})=>{
  band(0,1.28,248,4511,.67,.026,5.6)
  for(let j=0;j<14;j++){
    const t=random()**2*2.9
    const p=.67*noise()
    band(t,1.87,36,346,.79*exp(-t*.47),.17,2.58,p,.78)
    pitch(t,1.63,71+random()*45,31,8,.63*exp(-t*.74),.085,3.25,p)
  }
  taps([[.34,.25,0,.38],[.51,.31,1,.24],[.74,.25,0,.11]])
})
// Each take has its own noise stream. Editing a near miss cannot change
// the way the next panel rings, or any other sample in the bank.
buildCombat((name,...args)=>{
  random=randomSource(crc32(name))
  make(name,...args)
})
deepEqual(Object.keys(index),effects)
const table=Buffer.from(JSON.stringify({version:1,rate,index}))
const head=Buffer.alloc(4)
head.writeUInt32LE(table.length)
const bank=Buffer.concat([head,table,...chunks])
const file=new URL('../../assets/audio/foley.bin',import.meta.url)
if(process.argv.includes('--check')) {
  if(!bank.equals(readFileSync(file)))throw Error('効果音が未更新です。node tools/assets/foley.mjs を実行してください。')
} else writeFileSync(file,bank)
console.log('FX bank',bank.length,'bytes')
