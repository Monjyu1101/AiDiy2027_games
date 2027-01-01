// Fixed event positions and times. Isolate weapon audio without a microphone,
// music, engine or warning pulses and render through the game's output stage.
import {Sound} from '../../src/audio/sound.js'
import {Mixer} from '../../src/audio/mixer.js'
import {DEFAULTS} from '../../src/profile.js'
import {Vector3} from '../../src/three.js'
import {Battle} from '../../src/sim/battle.js'
import {fire,launch} from '../../src/sim/weapons.js'
import {level} from './audio.js'

function wave(audio) {
  const frames=audio.length,rate=audio.sampleRate
  const bytes=new Uint8Array(44+4*frames)
  const view=new DataView(bytes.buffer)
  const tag=(offset,id)=>bytes.set(new TextEncoder().encode(id),offset)
  tag(0,'RIFF')
  tag(8,'WAVEfmt ')
  tag(36,'data')
  for(const [offset,n] of [[4,bytes.length-8],[16,16],[24,rate],[28,4*rate],[40,4*frames]])view.setUint32(offset,n,true)
  for(const [offset,n] of [[20,1],[22,2],[32,4],[34,16]])view.setUint16(offset,n,true)
  for(let k=0;k<2;k++) {
    const ch=audio.getChannelData(k)
    for(let i=0;i<frames;i++)view.setInt16(44+4*i+2*k,Math.round(ch[i]*32767),true)
  }
  let raw=''
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(raw)
}

export async function combat(bank) {
  const rate=48000,duration=16
  const c=new OfflineAudioContext(2,duration*rate,rate)
  const s=new Sound({...DEFAULTS,alarm:0,music:0,engine:0,voice:0},true)
  s.ctx=c
  s.mix=new Mixer(c,s.settings,bank)
  s.master=s.mix.master
  s.mute=false
  const sim=new Battle({at:()=>0},{mode:'campaign',stage:1},(e,battle)=>s.event(e,battle))
  const p=sim.player,enemy=sim.enemies[0]
  const relative=(x,z)=>p.pos.clone().add(new Vector3(x,0,z))
  const place=(x,z)=>{
    enemy.pos.copy(relative(x,z))
    enemy.range=enemy.pos.distanceTo(p.pos)
    enemy.forward.subVectors(p.pos,enemy.pos).normalize()
  }
  const at=async time=>{
    await c.suspend(time)
    sim.time=time
  }
  // Calling fire, launch and damage also catches missing simulation events.
  async function sequence() {
    for(const [start,x,z] of [[.12,-1008,-756],[1.62,336,-252]]) {
      place(x,z)
      for(let i=0;i<4;i++) {
        await at(start+i/6)
        fire(sim,enemy,enemy.forward,814,6,0)
        await c.resume()
      }
    }
    for(const [i,x] of [-17,-51,27].entries()) {
      await at(3.12+.31*i)
      sim.emit('whiz',{pos:relative(x,0),dir:new Vector3(0,0,814)})
      await c.resume()
    }
    for(const [i,x] of [8,6,-9].entries()) {
      await at(4.48+[0,.18,.89][i])
      sim.damage(p,6,'gun',{pos:relative(x,-2),v:new Vector3(-80*x,0,390)})
      await c.resume()
    }
    place(-175,-570)
    for(let i=0;i<4;i++) {
      await at(6.42+i*7/90)
      sim.damage(enemy,13,'gun')
      await c.resume()
    }
    await at(7.87)
    place(-1380,-840)
    launch(sim,enemy,p)
    await c.resume()
    await at(9.93)
    sim.damage(p,23,'missile',{pos:relative(-18,-1),dir:enemy.forward})
    await c.resume()
    place(162,-467)
    enemy.hp=100
    for(let i=0;i<14;i++) {
      await at(12.95+i*7/90)
      fire(sim,p,p.forward,1080,13,0)
      if(i>=6)sim.damage(enemy,13,'gun')
      await c.resume()
    }
  }
  const steps=sequence()
  const result=await c.startRendering()
  await steps
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bank))
  const bankSha256=Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('')
  const metrics={rate,bankSha256,samples:Object.keys(s.mix.samples).length,all:level(result,0,duration)}
  for(const [name,a,b] of [['far',0,1.5],['near',1.5,3],['pass',3,4.35],['hull',4.35,6.3],
    ['hit',6.3,7.75],['launch',7.75,9.8],['blast',9.8,12.8],['duel',12.8,duration]]) {
    metrics[name]={from:a,to:b,...level(result,a,b),left:level(result,a,b,0).rms,right:level(result,a,b,1).rms}
  }
  return {metrics,clip:wave(result)}
}
