import {RATE} from '../../src/audio/effects.js'
import {stream, sat, TAU} from '../../src/math.js'
import {Sample, normalize, note, sine, tick} from './synth.mjs'

// Time is in eighth notes. A short tail after key release is folded back to
// the head of the track, so that the reverberation survives a loop point.
const shape={
  harp:[.002,.579], celesta:[.004,.555], flute:[.038,.163], reed:[.027,.118],
  marimba:[.003,.191], viola:[.092,.393], violins:[.132,.502], horn:[.041,.185],
  air:[.24,.639], bass:[.004,.25], pluck:[.004,.179], pipe:[.031,.17]
}

function instrument(name,key,hold) {
  const [attack,release]=shape[name]
  const length=tick(hold+release)
  const y=new Float32Array(length), grand=stream(4107+key*317)
  const hz=note(key), step=hz/RATE
  const rate=4.72+grand()*1.49
  const offset=grand()*.08
  let t=0, phase=0, f1=0, f2=0, f3=0
  const wet=['flute','reed','pipe','viola','violins','horn'].includes(name)
  for(let i=0;i<length;i++){
    t=i/RATE
    const vibrato=wet?.0035*sine(t*rate)*sat((t-.12)*4.8):0
    const bend=wet?-.019*Math.exp(-72*t):.0052*Math.exp(-67*t)
    phase+=step*(1+vibrato+bend)
    const p=phase
    const d=Math.exp(-11*t)
    const w=grand()*2-1
    f1+=(w-f1)*.084
    f2+=(w-f2)*.47
    const air=f2-f1
    let v=0
    switch (name) {
      case 'harp':{
        const fir=1.75+hz/680
        v=(sine(p)+sine(1.0017*p)*.37)*Math.exp(-fir*t)
        v+=.56*sine(2.003*p)*Math.exp(-4.32*t)+.39*sine(3.009*p)*Math.exp(-6.6*t)
        v+=.19*d*sine(5.019*p)+.16*d*sine(6.063*p)+.91*air*Math.exp(-215*t)
        break
      }
      case 'celesta':{
        const f=hz>900?3.075:4.068
        v=sine(p+.054*d*sine(f*p))*Math.exp(-t*2.71)+.22*sine(2.006*p)*Math.exp(-t*3.68)
        v+=.26*sine(p*f)*Math.exp(-t*10.1)+.07*sine(p*5.602)*Math.exp(-t*15.4)
        v+=.16*sine(.5*p)*Math.exp(-t*2.8)
        break
      }
      case 'flute':
        v=sine(p)+sine(2*p+.03)*(.205+.037*d)+.06*sine(p*3)+.033*sine(p*4)
        v*=.89+.041*sine(t*rate+.16)
        v+=air*(.061+.26*d)
        break
      case 'pipe':
        v=sine(p)+.158*sine(2*p)+.19*sine(3*p+.012)+.04*sine(5*p)
        v+=.018*air+.21*d*air
        break
      case 'reed':
        v=.92*sine(p)+.16*sine(2*p+.45)+.35*sine(3*p)+.101*sine(5*p)+.068*sine(7*p)
        v=.88*v+.026*air+.11*air*d
        break
      case 'marimba':
        v=sine(p)*Math.exp(-4.3*t)+.31*sine(3.992*p)*Math.exp(-9.59*t)+.16*sine(8.11*p)*Math.exp(-17*t)
        v+=.48*air*Math.exp(-141*t)
        break
      case 'viola':
      case 'violins':{
        const violin=name==='violins', raw=violin?.080:.114
        const sa=x=>2*(x-Math.floor(x)) -1
        const sum=.37*sa(p*.9961)+.42*sa(p*1.0028+.193)+.43*sa(p*1.0065+offset)+.34*sa(p*.9984+.382)
        f3+=(sum-f3)*(.185+.024*sine(t*1.369+offset))
        v=f3+.092*sine(p*2.001)+raw*sine(p*.9954)+.018*air
        v*=.92+.055*sine(t*2.1+key*.11)
        break
      }
      case 'horn':
        v=sine(p)+.69*sine(2.002*p)+.481*sine(2.998*p)+.258*sine(4.005*p)+.123*sine(4.995*p)
        v=Math.tanh(v*.98)*(.84+.16*d)
        break
      case 'air':
        v=.51*sine(p*.996)+.58*sine(p*1.004)+.31*sine(p*1.0073+.23)+.11*sine(p*2.008)
        v*=.8+.14*sine(t*.643+key)
        break
      case 'bass':
        v=(sine(p)+.41*sine(p*2.001)*Math.exp(-t*2.54)+.154*sine(p*3.003)*d+.24*d*sine(p*4.008))
        v=v*Math.exp(-t*1.33)+.37*air*Math.exp(-t*184)
        break
      case 'pluck':
        v=(sine(p)+.72*sine(p*2.003)*Math.exp(-t*5.54)+.32*sine(p*3.009)*d+.26*d*sine(p*4.012))
        v=v*Math.exp(-t*6.89)+.51*air*Math.exp(-t*139)
        break
    }
    const edge=sat(t/attack)*sat((hold+release-t)/release)**2
    y[i]=v*edge
  }
  return normalize(y,.94)
}
export function kit(){
  return {
    boom:new Sample(.82,312).ping(0,64,1.4,.112,152,.001,.02)
      .noise(0,1.33,.024,272,3818).ping(0,135,.48,.143,73).ping(.003,216,.23,.061,99)
      .noise(.031,.82,.111,48,930).finish(),
    drum:new Sample(.53,12).noise(.002,2,.045,650,4784).ping(.002,154,.96,.069,224)
      .ping(.009,196,.71,.087,97).ping(0,331,.4,.049,104).smear(.03,.11).finish(),
    brush:new Sample(.234,821).noise(.001,1,.053,2914,9537).noise(.012,.4,.061,3818,12741).finish(),
    wood:new Sample(.312).noise(0,.43,.018,360,6400).ping(.002,762,.74,.021,139)
      .ping(0,1273,.47,.027,86).ping(.005,963,.17,.024).finish(),
    jingle:new Sample(.469,41).noise(.013,.46,.079,3716,11562)
      .modes(.002,[4621,5371,6684,7723],[.16,.12,.11,.097],.05).finish(),
    roll:new Sample(1.27,317).noise(.001,.76,.264,275,4120).noise(.018,.36,.262,846,9371)
      .ping(.002,123,.34,.252,57).finish(),
  }
}
const stereo=n=>[new Float32Array(n),new Float32Array(n)]
export class Music {
  constructor(bpm,meter,bars,swing=0){
    this.meter=meter
    this.unit=30/bpm
    this.n=tick(this.unit*meter*bars)
    this.band=stereo(this.n)
    this.room=stereo(this.n)
    this.cache=new Map()
    this.swing=swing
    this.drum=kit()
  }
  mix(a,start,gain,pan,send) {
    const swung=Math.round(start)%2===1?this.swing:0
    const begin=(this.n+tick((start+swung)*this.unit))%this.n
    const l=Math.sqrt(1-pan)*gain,r=Math.sqrt(1+pan)*gain
    const [left,right]=this.band, [el,er]=this.room
    for(let i=0,j=begin;i<a.length;i++,j++) {
      if(j>=this.n)j=0
      left[j]+=a[i]*l
      right[j]+=a[i]*r
      el[j]+=a[i]*l*send
      er[j]+=a[i]*r*send
    }
  }
  play(name,key,at,dur,amp,pan=0,send=.3) {
    const id=name+'/'+key+'/'+dur
    if(!this.cache.has(id))this.cache.set(id,instrument(name,key,dur*this.unit))
    this.mix(this.cache.get(id),at,amp,pan,send)
  }
  beat(name,at,amp,pan=0,send=.17) {
    this.mix(this.drum[name],at,amp,pan,send)
  }
  render(volume=1) {
    // A pair of early wall reflections and six diffused, damped returns.
    // Prime delay lengths avoid a common flutter period in the tails.
    const n=this.n,[left,right]=this.band,[el,er]=this.room
    const scatter=(src,dst,samples,gain=.687)=>{
      const ring=new Float32Array(samples)
      let lp=0
      for(let j=-Math.floor(RATE*1.45),k=0;j<n;j++,k++){
        if(k===samples)k=0
        const v=ring[k]
        lp+=.456*(v-lp)
        ring[k]=src[j<0?j+n:j]+gain*lp
        if(j>=0)dst[j]+=lp*.158
      }
    }
    scatter(el,right,2179)
    scatter(er,left,2333)
    scatter(el,left,3457,.62)
    scatter(er,right,3749,.63)
    scatter(er,left,4417,.57)
    scatter(el,right,4871,.58)
    const a=new Float32Array(n*2)
    const early=tick(.034), late=tick(this.unit*1.53)
    let dl=0,dr=0,energy=0,peak=0
    for(let j=0;j<n;j++){
      const k=j<early?j+n-early:j-early,q=j<late?j+n-late:j-late
      const l=left[j]+.291*er[k]+.29*er[q],r=right[j]+.269*el[k]+.29*el[q]
      dl+=.00263*(l-dl)
      dr+=.00263*(r-dr)
      const x=Math.tanh((l-dl)*1.31), y=Math.tanh((r-dr)*1.31)
      a[j*2]=x;a[j*2+1]=y
      energy+=x*x+y*y
      peak=Math.max(peak,Math.abs(x),Math.abs(y))
    }
    const gain=Math.min(.914/peak,volume*.187/Math.sqrt(energy/a.length))
    for(let i=0;i<a.length;i++)a[i]*=gain
    return a
  }
}
