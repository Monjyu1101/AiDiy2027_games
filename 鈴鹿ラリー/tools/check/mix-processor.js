// A terminal node in the development player only. Count every sample on
// the audio thread without returning PCM or affecting the audible path.
class MixMeter extends AudioWorkletProcessor {
  constructor(){
    super()
    this.state={first:currentFrame,end:currentFrame,frames:0,clockChanges:0,empty:0,
      silentL:0,silentR:0,peak:0,clipped:0,invalid:0}
    this.next=0
  }
  process([input]){
    const s=this.state
    if(!s.frames)s.first=currentFrame
    // Device timestamps can be corrected while the graph continues to
    // deliver consecutive sample buffers. Track these separately from silence.
    else if(currentFrame!==s.end)s.clockChanges++
    const size=input[0]?.length||128
    if(input.length!==2)s.empty+=size
    for(let ch=0;ch<2;ch++){
      const data=input[ch]
      let peak=0
      if(data)for(let i=0;i<data.length;i++){
        const v=Math.abs(data[i])
        if(!Number.isFinite(v)){s.invalid++;continue}
        if(v>=1)s.clipped++
        if(v>peak)peak=v
      }
      if(peak>s.peak)s.peak=peak
      if(peak<1e-6){
        if(ch===0)s.silentL+=size
        else s.silentR+=size
      }
    }
    s.frames+=size
    s.end=currentFrame+size
    if(s.frames>=this.next){
      this.port.postMessage(s)
      this.next=s.frames+sampleRate/10
    }
    return true
  }
}
registerProcessor('rally-mix-meter',MixMeter)
