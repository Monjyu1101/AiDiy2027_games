// Redline Bloom（192 BPM）。メニューは16小節、走行は64小節を同じ音源からループ再生する。
const tracks={
  menu:{file:'redline',from:0,to:20,gain:.8,attack:.12},
  race:{file:'redline',from:20,to:100,gain:3.1,attack:.038},
}
// 単一 HTML に埋め込んだ曲はスピーカーをオンにするまで展開しない。
async function readMusic(file){
  const raw=atob(RACE_THEME),bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  return bytes.buffer
}

// 音源の読み込みは初回だけ。デコード中に一時停止や画面切替があっても再生を始めない。
const buffers=new Map()
export function prepareMusic(id='menu'){
  const {file}=tracks[id]
  if(!buffers.has(file)){
    const job=readMusic(file).then(data=>new OfflineAudioContext(2,1,48000).decodeAudioData(data))
      .catch(error=>{buffers.delete(file);throw error})
    buffers.set(file,job)
  }
  return buffers.get(file)
}

class Loop {
  constructor(ctx,destination,id){
    this.ctx=ctx
    this.destination=destination
    this.id=id
    this.offset=0
    this.requested=false
  }
  get paused(){return !this.source}
  get currentTime(){
    return this.paused?this.offset:(this.ctx.currentTime-this.started+this.offset)%this.duration
  }
  async play(){
    this.requested=true
    if(this.source)return
    const buffer=await prepareMusic(this.id)
    if(!this.requested||this.source)return
    const {from=0,to=buffer.duration}=tracks[this.id]
    if(to>buffer.duration+.001||to<=from)throw Error('BGM の再生範囲が不正です')
    const source=this.ctx.createBufferSource()
    source.buffer=buffer
    source.loop=true
    source.loopStart=from
    source.loopEnd=to
    source.connect(this.destination)
    this.started=this.ctx.currentTime
    this.duration=to-from
    source.start(this.started,from+this.offset)
    this.source=source
  }
  pause(){
    this.requested=false
    if(!this.source)return
    this.offset=this.currentTime
    this.source.stop()
    this.source.disconnect()
    this.source=null
  }
}

// メニューと走行は別々に位置を記録し、音量の変更はゲームのミキサーに任せる。
export class LoopMusic {
  constructor(ctx,destination,id='menu'){
    this.ctx=ctx
    this.id=id
    this.fade=ctx.createGain()
    this.fade.gain.value=0
    this.fade.connect(destination)
    this.track=new Loop(ctx,this.fade,id)
    this.playing=false
  }
  play(active){
    if(active===this.playing)return
    this.playing=active
    clearTimeout(this.stopTimer)
    if(active){
      return this.track.play().then(()=>{
        const {gain,attack}=tracks[this.id]
        if(this.playing)this.fade.gain.setTargetAtTime(gain,this.ctx.currentTime,attack)
      }).catch(error=>{
        this.error=error
        console.warn('BGM を再生できません',this.id,error.message)
      })
    }
    this.fade.gain.setTargetAtTime(0,this.ctx.currentTime,.034)
    if(this.track.paused)this.track.pause()
    else this.stopTimer=setTimeout(()=>this.track.pause(),260)
  }
  close(){
    clearTimeout(this.stopTimer)
    this.playing=false
    this.track.pause()
    this.fade.disconnect()
  }
}
