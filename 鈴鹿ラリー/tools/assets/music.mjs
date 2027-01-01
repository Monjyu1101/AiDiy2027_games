// "Asahi", a 64-bar original instrumental. Generate the master with
// node tools/assets/music.mjs. All notes and drums are synthesized here.
import {mkdirSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const root=fileURLToPath(new URL('../../',import.meta.url))
const rate=48000,unit=5000,bar=unit*16,n=bar*64
const {exp,sin,cos,PI,tanh,round,min,max}=Math,tau=PI*2
const hz=m=>440*2**((m-69)/12)
const step=t=>round(t*unit)
const channels=()=>[new Float32Array(n),new Float32Array(n)]
const drums=channels(),notes=channels(),echo=channels(),room=channels()
const pump=new Float32Array(n)
let seed=47673
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1)
const wave=(k,fn)=>{
  const tab=new Float32Array(8192)
  for(let i=0;i<tab.length;i++)for(let j=1;j<=k;j++)tab[i]+=fn(j)*sin(tau*j*i/tab.length)
  return tab
}
const saw=wave(17,j=>.64*(1-j/18)/j)
const warm=wave(7,j=>.66*Math.pow(.61,j-1))
const hollow=wave(15,j=>j%2?.88*Math.pow(.83,j-1)/j:0)
const sine=wave(1,()=>1)
const at=(a,phase)=>a[(phase*8192)&8191]
function patch(name,seconds){
  const pcm=new Float32Array(rate*seconds)
  let low=0,mid=0,top=0,p=0
  for(let i=0;i<pcm.length;i++){
    const t=i/rate,x=rand()
    low+=.09*(x-low);mid+=.27*(x-mid);top+=.68*(x-top)
    const bright=x-top,noise=mid-low
    let y
    if(name==='kick'){
      p+=(47+105*exp(-55*t)+570*exp(-610*t))/rate
      y=tanh(1.53*sin(tau*p)*exp(-10*t)+(.96*x+.67*sin(15500*t))*exp(-660*t))
      y*=min(1,t*5000)*min(1,(seconds-t)*25)
    }else if(name==='snare'){
      p+=(192+152*exp(-113*t))/rate
      const skin=(sin(tau*p)+.43*sin(1.49*tau*p))*exp(-24*t)
      const clap=t<.039?exp(-(t%.012)*140):0
      y=tanh(.83*skin+2.15*(noise+.41*bright)*(exp(-14*t)+.52*clap)+.66*bright*exp(-90*t))
    }else if(name==='tom'){
      p+=(131+82*exp(-67*t))/rate
      y=(sin(tau*p)+.44*sin(1.405*tau*p)+1.6*noise)*exp(-14*t)
    }else{
      const shimmer=sin(t*37213)*sin(t*17933)+sin(t*61882)*sin(t*10319)
      const shape=name==='crash'?.58*exp(-3.6*t)+exp(-58*t):exp(-(name==='open'?22:78)*t)
      y=(bright*1.63+(x-mid)*.34+.28*shimmer)*shape
    }
    pcm[i]=y
  }
  return pcm
}
const kick=patch('kick',.32),snare=patch('snare',.42),tom=patch('tom',.38)
const hat=patch('hat',.088),open=patch('open',.24),crash=patch('crash',1.94)
function hit(when,wave,level,pan=0,speed=1,wet=0){
  let k=step(when)%n
  for(let i=0;Math.floor(i)<wave.length;i+=speed){
    const y=wave[i|0]*level
    drums[0][k]+=y*(1-pan);drums[1][k]+=y*(1+pan)
    if(wet){room[0][k]+=y*wet*(1+.4*pan);room[1][k]+=y*wet*(1-.4*pan)}
    if(wave===kick)pump[k]=max(pump[k],exp(-i/3700))
    if(++k>=n)k=0
  }
}
function tone(kind,when,len,key,level,pan=0,from=key){
  const f=hz(key)/rate,glide=hz(from)/rate-f
  const bass=kind==='bass',pad=kind==='pad',lead=kind==='lead',bell=kind==='bell'
  const release=pad?.43:bell?.27:lead?.073:bass?.018:.086
  const attack=pad?.082:lead?.008:bell?.002:.003
  const dur=len*unit/rate,steps=round((dur+release)*rate)
  const delay=lead?.32:bell?.23:0
  const space=lead?.21:bell?.35:pad?.32:bass?0:.18
  let phase=0,k=step(when)%n
  const detune=rand()*.0009,offset=rand()
  for(let i=0;i<steps;i++){
    const t=i/rate
    const vib=lead?.0047*min(1,t*4)*sin(33*t):0
    phase+=f*(1+detune+vib)+(glide?glide*exp(-36*t):0)
    const amp=level*min(1,t/attack)*max(0,min(1,1-(t-dur)/release))**2
    let l,r
    if(bass){
      const sharp=exp(-11*t)
      l=r=tanh(1.16*at(sine,phase)+(.3+.52*sharp)*at(warm,2.006*phase)+.36*at(saw,phase+.04))
    }else if(bell){
      const fm=(.45*exp(-5*t)+.822*exp(-39*t))*at(sine,phase*2.002)
      const y=exp(-4*t)*at(sine,phase+fm*.21)
      l=y+.18*at(sine,phase*.999)*exp(-6*t)
      r=y+.18*at(sine,phase*1.002)*exp(-6*t)
    }else if(pad){
      const swell=.7+.27*sin(3*t+offset)
      l=swell*(at(warm,phase*.997)+.56*at(saw,phase*1.007+offset))
      r=swell*(at(warm,phase*1.002)+.56*at(saw,phase*.994+offset))
    }else if(lead){
      const core=.45*at(hollow,phase)+.18*at(sine,phase*.5)+.13*at(saw,phase*2)
      const edge=.73+.25*exp(-16*t)
      l=core+edge*(.73*at(saw,phase*.995)+.34*at(saw,phase*1.009+.13))
      r=core+edge*(.73*at(saw,phase*1.004)+.34*at(saw,phase*.992+.13))
    }else{
      const env=exp(-5*t)
      l=env*(at(warm,phase)+.74*at(saw,phase*.992+offset))
      r=env*(at(warm,phase)+.74*at(saw,phase*1.008+offset))
    }
    l*=amp*(1-pan);r*=amp*(1+pan)
    notes[0][k]+=l;notes[1][k]+=r
    room[0][k]+=l*space;room[1][k]+=r*space
    echo[0][k]+=l*delay;echo[1][k]+=r*delay
    if(++k>=n)k=0
  }
}
// D minor. A four-bar pickup, octave answer, quieter turnaround, final refrain.
const chords={
  D:[38,53,57,60,64,69],B:[34,53,57,60,62,65],F:[29,53,57,60,65,67],
  C:[36,52,55,60,62,67],A:[33,52,55,57,60,64],G:[31,53,55,58,62,69],
  E:[40,52,55,60,62,67],X:[33,52,57,61,64,67]
}
const chart=['DBFCBAGX','BCDA BGDX','DBFCDGAX','BCDA BGDX','GADFBAGX','BCDA BGAX','BCDA BGDX','BCDA BGAX'].join('').replaceAll(' ','')
const melody=[
  [[0,3,69],[3,1,72],[4,2,74],[7,1,72],[8,2,69],[11,2,65],[14,2,69]],
  [[0,3,67],[3,1,69],[4,3,72],[8,2,76],[11,2,74],[14,2,72]],
  [[0,6,74],[7,1,76],[8,3,77],[11,2,76],[14,2,72]],
  [[0,4,69],[5,1,67],[6,2,69],[9,2,72],[12,1,69],[14,1.8,65]],
  [[0,3,69],[3,1,72],[4,2,74],[7,3,77],[11,1,76],[12,2,74],[14,2,72]],
  [[0,5,70],[6,2,69],[8,3,67],[11,2,65],[14,2,67]],
  [[0,2,69],[3,1,72],[4,4,74],[9,2,69],[12,3,65]],
  [[0,4,64],[5,2,65],[7,2,64],[10,3,61],[14,1.7,64]]
]
for(let b=0;b<64;b++){
  const start=b*16,j=b&7,m=b>>3
  const [root,...chord]=chords[chart[b]]
  const hook=[1,3,6,7].includes(m)
  const broken=m===4,building=m===5
  const end=j===7,breakbeat=broken||building&&j<4
  const cut=end&&(m===0||m===5||m===7)
  const next=chords[chart[(b+1)%64]][0]
  if(!j&&m!==5)hit(start,crash,.147,-.28,1.05,.47)
  if(!breakbeat){
    for(const i of cut?[0,4,8]:[0,4,8,12])hit(start+i,kick,.84)
  }else if(j>0){
    for(const i of j%2?[0,7,10]:[0,6])hit(start+i,kick,.71)
  }
  if(!broken||j>1){
    for(const i of breakbeat?[8]:[4,12]){
      if(cut&&i===12)continue
      hit(start+i+.023,snare,.52,-.02,1,.32)
      hit(start+i+.131,snare,.138,.39,1.16,.39)
    }
    for(let i=0;i<(cut?12:16);i+=2){
      const off=i%4===2
      hit(start+i+.024,off?open:hat,off?.228:.11,off?.18:-.25,.98+.05*rand(),.14)
      if((hook||m===2)&&i%8!==0)hit(start+i+1.047,hat,.067+.025*rand(),-.35,1.15,.1)
    }
    if(j%4===3){
      hit(start+10.5,snare,.17,.22,1.12,.19)
      for(let i=0;i<3;i++)hit(start+13+i,i===1?snare:tom,.26+i*.03,.38*(1-i),1.13-i*.178,.33)
    }
  }
  if(building&&j>=4)for(let i=0;i<(cut?14:16);i+=j===7?.5:j===6?1:2){
    hit(start+i,snare,.058+(j-4)*.049+.003*i,-.23,.77+(j-4)*.123+.01*i,.32)
  }
  for(let c=0;c<chord.length;c++){
    const key=chord[c],pan=(c-2)*.19
    tone('pad',start,15.8,key,broken?.075:.053,pan)
    if(!broken&&!(building&&j<3)){
      for(const i of j%2?[0,3,6,10,14]:[0,3,6,9,12]){
        if(cut&&i>=12)continue
        tone('chord',start+i+c*.009,i===0?2.56:1.62,key,(i===0?.086:.064)*(hook?.89:1),-pan*.95)
      }
    }else tone('bell',start+.08*c,6+c*.5,key,.12,-pan*.87)
  }
  if(!broken){
    for(const [i,d,o] of [[0,1.72,0],[2,1.75,0],[4,.88,12],[5,1.89,0],[7,.75,12],[8,1.71,0],[10,1.85,0],[12,1.7,12],[14,1.22,0]]){
      if(cut&&i>=12)continue
      const note=i===14&&j%2?next-1:root+o
      tone('bass',start+i,d,note,building&&j<4?.199:.355)
    }
  }else tone('bass',start,11.5,root,.187)
  if(!hook){
    const riff=m===2?[2,4,0,3,1,2,4,2]:[0,3,2,1,3,4,2,3]
    for(let i=0;i<8;i++){
      const k=riff[i]
      tone('bell',start+i*2+.015,1.76,chord[k]+12,.104+(i%3===0?.044:0),.38*cos(i*1.8))
    }
  }else{
    let prev=0
    for(const [i,len,note] of melody[j]){
      const pitch=note+(m===7&&j===6&&i<8?3:0)
      tone('lead',start+i,len*.94,pitch,.227,0,prev&&Math.abs(prev-pitch)<6?prev:pitch)
      if(m>=6&&len>=2)tone('bell',start+i+.045,len,pitch+12,.069,.21)
      prev=pitch
    }
  }
  if(end&&m!==4){
    let prev=0
    for(let i=0;i<bar;i++){
      const t=i/bar,x=rand()
      prev+=.44*(x-prev)
      const y=.139*t**3*(x-prev)*min(1,(1-t)*52)
      notes[0][start*unit+i]+=y*(1.2-.6*t)
      notes[1][start*unit+i]+=y*(.6+.6*t)
    }
  }
}
// Delays are folded back into the start to preserve the tails at the loop.
for(let c=0;c<2;c++){
  for(let tap=1;tap<=4;tap++){
    const delta=unit*3*tap,level=.51**(tap-1)
    const voice=echo[c^(tap&1)]
    let low=0
    for(let i=0;i<n;i++){
      low+=.29*(voice[i]-low)
      notes[c][(i+delta)%n]+=low*level
    }
  }
  for(const delay of [1321,1753,2129,2539]){
    const length=delay+c*86
    const tail=new Float32Array(length)
    let low=0
    for(let i=0;i<n+rate*2;i++){
      const pos=i%length,wet=tail[pos]
      low+=.34*(wet-low)
      tail[pos]=(i<n?room[c][i]:0)+low*.716
      notes[c][i%n]+=.22*wet
    }
  }
}
const data=Buffer.alloc(n*4+44)
data.write('RIFF');data.writeUInt32LE(data.length-8,4)
data.write('WAVEfmt ',8);data.writeUInt32LE(16,16);data.writeUInt16LE(1,20)
data.writeUInt16LE(2,22);data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*4,28)
data.writeUInt16LE(4,32);data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(4*n,40)
let peak=0,power=0
for(let c=0;c<2;c++)for(let i=0;i<n;i++){
  // Ease the two sides of the loop through zero. Keep all 64 bars and
  // their tempo intact when the decoder wraps to the first kick.
  const edge=min(1,i/(rate*.002),(n-1-i)/(rate*.004))
  const v=.864*tanh(1.19*(drums[c][i]+notes[c][i]*(1-.64*pump[i])))*(.5-.5*cos(PI*edge))
  peak=max(peak,Math.abs(v));power+=v*v
  data.writeInt16LE(round(32767*v),44+i*4+2*c)
}
const folder=join(root,'.check','audio-lab')
mkdirSync(folder,{recursive:true})
const file=join(folder,'theme.wav')
writeFileSync(file,data)
console.log({file,bars:chart.length,seconds:n/rate,peak,rms:Math.sqrt(power/(n*2))})
if(process.argv.includes('--encode')){
  mkdirSync(join(root,'assets','audio'),{recursive:true})
  execFileSync('ffmpeg.exe',['-loglevel','error','-nostdin','-y','-i',file,'-c:a','libvorbis','-q:a','6',
    '-metadata','title=Asahi','-metadata','album=鈴鹿ラリー',join(root,'assets','audio','asahi.ogg')],{windowsHide:true})
}
