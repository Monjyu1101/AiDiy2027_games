// Two original loop scores, synthesized offline. Only the Ogg files ship.
// node tools/assets/music.mjs  (requires ffmpeg with libvorbis)
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {randomSource,clamp} from '../../src/math.js'

const S=44100, size=16384, mask=size-1, TAU=2*Math.PI
const lut=f=>Float32Array.from({length:size},(_,i)=>f(i*TAU/size))
const sin=lut(Math.sin)
const tri=lut(x=>2/Math.PI*Math.asin(Math.sin(x)))
const brass=lut(x=>{
  let a=0
  for(let h=1;h<=18;h++)a+=Math.sin(x*h)*Math.cos(.39*h)/(h**1.32)
  return Math.tanh(a*1.56)
})
const fuzz=lut(x=>Math.tanh(3.1*Math.sin(x)+1.18*Math.sin(2*x)+1.28*Math.sin(3*x)+.51*Math.sin(4*x)+.52*Math.sin(6*x))*.81)
const electric=lut(x=>.78*Math.sin(x)+.14*Math.sin(2*x)+.095*Math.sin(3*x)+.07*Math.sin(5*x))
const hz=n=>440*2**((n-69)/12)
const env=(a,r,s,w,d)=>Math.min(1,s/a)*Math.min(1,(w-s)/r)*Math.exp(-s*d)
const types={
  // attack, release, decay, oscillator, overtone, relative level, detune
  strings:[.39,.92,.076,brass,tri,.56,.0035],
  mist:[.72,1.55,.062,electric,tri,.48,.002],
  bass:[.009,.095,.49,tri,sin,.69,.003],
  key:[.006,.6,1.62,electric,sin,.62,.0008],
  glass:[.008,.46,2.95,sin,electric,.51,.0028],
  pick:[.009,.22,4.31,brass,electric,.53,.005],
  drive:[.005,.055,3.72,fuzz,brass,.56,.008],
  call:[.068,.29,.44,brass,electric,.45,.003],
  pulse:[.019,.29,1.62,tri,electric,.6,.001],
  horn:[.137,.48,.25,brass,sin,.56,.004]
}
function studio(bpm,bars) {
  const rnd=randomSource(315+bpm)
  const beat=60/bpm
  const N=Math.round(S*beat*bars*4)
  const create=()=>new Float32Array(N)
  const dry=[create(),create()],send=[create(),create()]
  const sample=b=>(Math.round(b*beat*S)+N)%N
  function note(name,b,pitch,length,volume,pan=0,wet=.13,slide=0) {
    const [attack,release,decay,wave,harm,mul,detune]=types[name]
    let i=sample(b),w=Math.round(S*(beat*length+release)),z=rnd()*size
    let q=z,v=z*.93
    const lp=Math.sqrt(1-pan),rp=Math.sqrt(1+pan)
    const inc=size*hz(pitch)/S
    const f=name==='key'?3.003:name==='glass'?4.005:name==='bass'?.5:2.002
    const vib=name==='call'||name==='horn'?1:0
    const sign=rnd()<.5?1:-1
    for(let s=0;s<w;s++) {
      const t=s/S
      const step=inc*(1+(vib?.0042*sin[(s*2)&mask]*Math.min(1,t*4):0)+slide*Math.max(0,1-t*9))
      z+=step
      q+=step*(1+detune*sign)
      v+=step*f
      const u=env(attack,release,t,w/S,decay)*volume*mul
      const h=harm[v&mask]*(name==='bass'?.69:.28*Math.max(.32,1-2*t))
      const a=wave[z&mask],c=wave[q&mask]
      const l=(.69*a+.31*c+h)*u*lp,r=(.69*c+.31*a+h)*u*rp
      dry[0][i]+=l; dry[1][i]+=r
      if(wet){send[0][i]+=l*wet;send[1][i]+=r*wet}
      if(++i===N)i=0
    }
  }
  function drum(id,b,volume,pan=0) {
    const duration={kick:.49,snare:.32,hat:.095,open:.31,tom:.58,crash:1.88,sweep:beat*4}[id]
    let i=sample(b),x=0,l=0,z=0,prev=0,q=0
    const len=Math.floor(duration*S),lp=Math.sqrt(1-pan),rp=Math.sqrt(1+pan)
    const k=rnd()
    for(let j=0;j<len;j++) {
      const t=j/S,s=j/len,n=rnd()*2-1
      const low=.35*n+.65*l
      l=low
      z=z*.95+low*.05
      const h=n-2*prev+q
      q=prev;prev=n
      let v=0
      if(id==='kick') {
        x+=size*(46+123*Math.exp(-t*32)+362*Math.exp(-t*337))/S
        v=Math.tanh(1.63*sin[x&mask])*Math.exp(-t*8.8)+.17*n*Math.exp(-t*300)
      } else if(id==='snare') {
        x+=size*(178+148*Math.exp(-t*49))/S
        const splash=(n*.46+low*.52-z)*Math.exp(-t*14)
        const taps=.6+.4*Math.sin(Math.min(1,t*16)*TAU*2.4)
        v=.53*sin[x&mask]*Math.exp(-t*21)+splash*(1+taps)
      } else if(id==='tom') {
        x+=size*(92+30*k+98*Math.exp(-t*37))/S
        v=(.77*sin[x&mask]+.24*l)*Math.exp(-t*9.1)
      } else if(id==='sweep') {
        v=(l-z)*s*s*(.5+s*.72)
      } else {
        const ring=sin[(j*1615)&mask]*sin[(j*2899)&mask]
        v=(.36*h+.36*(n-z)+.28*ring)*Math.exp(-s*5.1)*.61
      }
      v*=volume*Math.min(1,s*350,(1-s)*24)
      dry[0][i]+=v*lp;dry[1][i]+=v*rp
      const fx=id==='kick'?.008:id==='crash'?.51:.16
      send[0][i]+=v*fx*lp;send[1][i]+=v*fx*rp
      if(++i===N)i=0
    }
  }
  function save(name) {
    // Short stereo reflections and a tempo-synced cross delay. Mix modulo
    // the exact loop length so first and last bars share the same tail.
    for(let a=0;a<18;a++) {
      const dt=a<3?beat*(a+1)*.75:.024+Math.pow(a/18,1.8)*1.72
      const v=a<3?.59/(a+1):.29*Math.exp(-dt*1.16)*(a%3?-1:1)
      for(let c=0;c<2;c++) {
        const src=send[(c+a+1)%2],dst=dry[c]
        let j=Math.floor((dt+(a>2?rnd()*.04:0))*S)%N,p=0
        for(let i=0;i<N;i++) {
          p=.67*p+.33*src[i]
          dst[j]+=v*p
          if(++j===N)j=0
        }
      }
    }
    let peak=0,square=0
    const frames=new Float32Array(N*2)
    for(let c=0;c<2;c++) {
      const track=dry[c]
      let dc=0
      for(let j=-3000;j<N;j++) {
        const a=track[j<0?N+j:j]
        dc+=.0035*(a-dc)
        if(j<0)continue
        const y=.86*Math.tanh((a-dc)*1.29)
        peak=Math.max(peak,Math.abs(y))
        square+=y*y
        frames[j*2+c]=y
      }
    }
    const db=a=>(20*Math.log10(a)).toFixed(1)
    console.log(name,N/S,'s  peak',db(peak),'dB  RMS',db(Math.sqrt(square/N/2)),'dB')
    const file=fileURLToPath(new URL('../../assets/audio/'+name+'.ogg',import.meta.url))
    const encode=spawnSync('ffmpeg',['-v','error','-y','-f','f32le','-ar',String(S),'-ac','2','-i','pipe:0','-c:a','libvorbis','-q:a','5','-metadata','title='+name,file],{input:Buffer.from(frames.buffer),windowsHide:true})
    if(encode.status!==0)throw Error(encode.error||String(encode.stderr))
  }
  return {drum,note,save}
}

const Dm=[38,53,57,60,64],Bb=[34,53,57,62,65],F=[41,53,57,60,67],C=[36,52,55,62,64]
const Am=[33,52,57,60,64],Gm=[31,53,58,62,69],As=[33,52,57,61,67],Cs=[36,53,55,60,62]
const theme=[
  [[0,69,1.3],[1.5,72,.36],[2,74,1.45],[3.5,76,.42]],
  [[0,77,.88],[1,76,.42],[1.5,74,.9],[2.5,72,1.46]],
  [[0,69,.83],[1,67,.45],[1.5,65,.92],[2.5,69,.46],[3,72,.81]],
  [[0,67,2.45],[2.75,65,.21],[3,67,.4],[3.5,69,.4]],
  [[0,70,1.39],[1.5,69,.36],[2,67,.92],[3,65,.42],[3.5,62,.38]],
  [[0,64,.39],[.5,65,.88],[1.5,69,.96],[2.5,72,1.15]],
  [[0,74,.86],[1,76,.32],[1.5,77,.44],[2,79,1.47],[3.5,77,.35]],
  [[0,76,1.38],[1.5,72,.86],[2.5,67,.47],[3,64,.85]]
]
function hangar() {
  const {drum,note,save}=studio(88,24)
  const changes=[Dm,Bb,F,C,Gm,Am,Bb,C,Bb,C,Am,Dm,Gm,Bb,C,Cs,Dm,Bb,F,C,Gm,Am,Bb,As]
  for(let bar=0;bar<changes.length;bar++) {
    const b=bar*4,[root,...chord]=changes[bar]
    const swell=bar>=8&&bar<20
    note('mist',b,root+12,3.61,.125,0,.7)
    note('bass',b,root,2.99,.151,0,.03)
    for(let i=0;i<4;i++){
      const pan=(i%2?-.47:.47)
      note('strings',b+.016*i,chord[i],3.65,.086,pan,.5)
      note('key',b+.02*i,chord[i],2.21,.146,pan,.46)
    }
    for(let i=0;i<8;i++) {
      const k=[0,1,2,3,1,2,0,2][i]
      if(!swell&&i%3===1)continue
      note('glass',b+i*.5,chord[k]+12+(i===3&&bar%2?12:0),.49,.137,i%2?.56:-.42,.81)
    }
    if(swell) {
      drum('kick',b,.29)
      drum('kick',b+2.5,.184)
      drum('snare',b+2,.085,-.21)
      for(let i=0;i<4;i++)drum('hat',b+i+.5,.051,i%2?.24:-.24)
      note('bass',b+3,root+12,.71,.145,0,.11)
    }
    if(bar>=16)for(const [start,pitch,d]of theme[bar%8]){
      // The final bar resolves via A major into the first D minor.
      const p=bar===23&&pitch===72?73:pitch
      note('key',b+start,p,d,.24,.03,.76)
    }
    if(bar%8===7)drum('sweep',b,.12,-.21)
    if(bar%8===0)drum('crash',b,.17,.44)
  }
  save('hangar')
}
function skyline(){
  const {drum,note,save}=studio(144,56)
  const turn=[Dm,Bb,F,C,Gm,Am,Bb,C]
  const bridge=[Bb,C,Dm,Am,Bb,C,Am,As]
  const parts=[turn,turn,turn,bridge,bridge,turn,turn]
  for(let bar=0;bar<56;bar++) {
    const b=bar*4,block=bar>>3,m=bar%8,[root,...chord]=parts[block][m]
    const calm=block===3,themeOn=[1,2,5,6].includes(block),rise=block===4
    const hit=m===7&&block!==3
    const punch=block===2||block===6
    if(m===0||m===4&&punch)drum('crash',b,.24,m===0?.51:-.61)
    if(m===7)drum('sweep',b,.28,-.32)
    if(calm) {
      drum('kick',b,.421)
      drum('snare',b+2,.21)
      note('bass',b,root,3.32,.291)
      for(let i=0;i<4;i++)note('key',b+i*.029,chord[i],2.61,.176,i%2?.43:-.46,.59)
    } else {
      for(const a of hit?[0,.75,1.5,2]:m%2?[0,.75,2,2.75,3.5]:[0,1.5,2,2.75])drum('kick',b+a,.57)
      for(const a of [1,3]) {
        drum('snare',b+a,.421)
        drum('snare',b+a+.032,.128,.5)
      }
      for(let j=0;j<8;j++) {
        drum(j===5||j===1&&punch?'open':'hat',b+j*.5,j%2?.122:.061,j%2?.29:-.31)
        if(j===6||punch&&j%4===2)drum('hat',b+j*.5+.25,.061,-.36)
      }
      if(hit||rise&&m>=4) {
        for(let j=0;j<(hit?6:4);j++)drum(j%3===1?'snare':'tom',b+3.75-j*.25,.23+j*.019,j%2?.19:-.34)
      }
      for(let i=0;i<8;i++) {
        const target=root+[0,0,12,0,0,7,0,12][i]
        note('bass',b+i*.5,target,.429,i%2?.263:.335,0,.042)
        if(i%2===0||punch||rise||i===3) {
          for(const side of [-1,1]) {
            const time=b+i*.5+(side+1)*.022
            note('drive',time,root+12,.36,punch?.14:.092,side*.79,.19)
            note('drive',time,root+19,.29,punch?.084:.059,side*.66,.14)
          }
        }
      }
    }
    for(let i=0;i<4;i++) {
      note('strings',b+i*.025,chord[i],3.59,calm?.106:.081,i%2?.46:-.41,.41)
      if(rise)note('horn',b+[0,.75,1.5,2.5][i],chord[i],1.39,.156,.26,.41)
    }
    for(let i=0;i<16;i++) {
      if((calm||themeOn)&&i%2===0)continue
      const p=(chord[[0,1,2,1,3,2,1,2][i%8]]+12)
      note(calm?'glass':'pick',b+i*.25,p,.24,i%4===1?.135:.079,i%4<2?-.55:.55,.42)
    }
    if(themeOn) {
      for(const [start,pitch,d]of theme[m]) {
        const noteNumber=block===6&&m===7&&start>=2.5?pitch+12:pitch
        note('call',b+start,noteNumber,d,.221,.071,.31,start===0?-.047:0)
        note('pulse',b+start,noteNumber-12,d,.225,-.11,.25)
        if(punch)note('horn',b+start+.03,noteNumber+([0,2,4,5,7,9,11].includes((noteNumber-4)%12)?-4:-3),d,.104,-.32,.33)
      }
    }
    if(rise||calm) {
      const p=chord[2]+12
      note(calm?'key':'call',b,p,1.72,.194,-.17,.43)
      note('key',b+2.5,chord[1]+12,.93,.215,.24,.67)
    }
  }
  save('skyline')
}
hangar()
skyline()
