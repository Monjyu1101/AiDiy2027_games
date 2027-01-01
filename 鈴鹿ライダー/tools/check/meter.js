// Only attach when requested. No microphone, screen capture or loopback.
export function meter(sound){
  let attached=false,node,error,latest,peak=0,invalid=0,seconds=0,quiet=0
  async function attach(){
    const ctx=sound.ctx
    try{
      await ctx.audioWorklet.addModule(new URL('./meter-processor.js',import.meta.url))
      node=new AudioWorkletNode(ctx,'game-meter',{numberOfInputs:1,numberOfOutputs:0})
      node.onprocessorerror=()=>{error='meter processor error'}
      node.port.onmessage=({data})=>{
        latest=data.rms
        peak=Math.max(peak,data.peak)
        seconds+=data.seconds
        invalid+=data.invalid
        if(data.rms<1e-6)quiet+=data.seconds
      }
      sound.mixer.output.connect(node)
    }catch(e){error=String(e)}
  }
  return ()=>{
    if(!sound?.ctx)return
    if(!attached){attached=true;attach()}
    const {sampleRate,currentTime,state}=sound.ctx
    const reading={state,sampleRate,currentTime,seconds,quiet,peak,invalid,latest,error:error||sound.motor?.workletError}
    seconds=quiet=peak=invalid=0
    return reading
  }
}
