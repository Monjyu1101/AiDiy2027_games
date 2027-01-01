import {HZ,NEUTRAL,Battle} from './battle.js'
import {clamp} from '../math.js'

const keys=['follow','gun','missile','flare','cycle','level']
const axes=['pitch','roll','yaw','throttle']
const MAX_TICKS=HZ*60*15
const pack=a=>Math.round((a||0)*127)+127

// A six-byte run encodes 1–255 identical control samples. World state and
// seeded randomness are reconstructed by the same fixed-rate simulation.
export class Recorder {
  constructor(config) {
    this.config={supply:true,...config}
    this.ticks=0
    this.bytes=[]
    this.truncated=false
  }
  push(input) {
    if(this.ticks===MAX_TICKS){this.truncated=true;return}
    this.ticks++
    let bits=0
    for(let i=0;i<keys.length;i++) if(input[keys[i]]) bits|=1<<i
    const a=this.bytes,j=a.length-6
    if(j>=0&&a[j]<255&&bits===a[j+5]&&
      a[j+1]===pack(input.pitch)&&a[j+2]===pack(input.roll)&&
      a[j+3]===pack(input.yaw)&&a[j+4]===pack(input.throttle)) {
      a[j]++
    } else a.push(1,pack(input.pitch),pack(input.roll),pack(input.yaw),pack(input.throttle),bits)
  }
  tape() {
    let data=''
    for(let i=0;i<this.bytes.length;i+=8192) data+=String.fromCharCode(...this.bytes.slice(i,i+8192))
    return {version:1,config:this.config,ticks:this.ticks,truncated:this.truncated,stream:btoa(data)}
  }
}

export class Playback {
  constructor(field,tape,listener=()=>{}) {
    if(tape.version!==1||typeof tape.stream!=='string'||tape.stream.length>MAX_TICKS*8||
      !(tape.ticks>0&&tape.ticks<=MAX_TICKS)) throw Error('リプレイの形式が違います。')
    this.data=Uint8Array.from(atob(tape.stream),c=>c.charCodeAt(0))
    if(!this.data.length||this.data.length%6!==0)throw Error('記録の一部が失われています。')
    let n=0
    for(let j=0;j<this.data.length;j+=6) {
      if(!this.data[j]||this.data[j+5]>63||this.data.subarray(j+1,j+5).includes(255))throw Error('入力データが不正です。')
      n+=this.data[j]
    }
    if(n!==tape.ticks)throw Error('再生時間を確認できません。')
    this.field=field
    this.tape=tape
    this.listener=listener
    this.duration=n/HZ
    this.reset()
  }
  reset() {
    this.i=0
    this.run=0
    this.input=NEUTRAL
    this.done=false
    // Older recordings were flown without supply gates.
    this.sim=new Battle(this.field,{supply:false,...this.tape.config},this.listener)
  }
  step() {
    if(this.done) return
    if(this.run===0) {
      const j=this.i,a=this.data,bits=a[j+5]
      this.run=a[j]
      const input={}
      for(let i=0;i<axes.length;i++)input[axes[i]]=(a[j+i+1]-127)/127
      for(let i=0;i<keys.length;i++)input[keys[i]]=!!(bits&(1<<i))
      this.input=input
      this.i+=6
    }
    this.run--
    this.sim.step(this.input)
    this.done=this.sim.ticks>=this.tape.ticks||!!this.sim.result
  }
  seek(t) {
    const end=clamp(Math.round(t*HZ),0,this.tape.ticks)
    if (end<this.sim.ticks) this.reset()
    this.sim.onEvent=()=>{}
    while(!this.done&&this.sim.ticks<end) this.step()
    this.sim.onEvent=this.listener
    return this.sim
  }
}
