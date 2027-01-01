// Development-only tap on the game's own post-limiter output. Send levels
// (never sound data) to the road test, even when OS playback is disabled.
class Meter extends AudioWorkletProcessor {
  constructor(){
    super()
    this.frames=0
    this.peak=this.power=this.invalid=0
  }
  process([channels]){
    if(!channels.length)return true
    for(const channel of channels){
      for(let i=0;i<channel.length;i++){
        const v=channel[i]
        if(!Number.isFinite(v)){this.invalid++;continue}
        this.peak=Math.max(this.peak,Math.abs(v))
        this.power+=v*v
      }
    }
    this.frames+=channels[0].length
    if(this.frames>=sampleRate*.1){
      this.port.postMessage({peak:this.peak,rms:Math.sqrt(this.power/(this.frames*channels.length)),
        invalid:this.invalid,seconds:this.frames/sampleRate})
      this.frames=this.peak=this.power=this.invalid=0
    }
    return true
  }
}

registerProcessor('game-meter',Meter)
