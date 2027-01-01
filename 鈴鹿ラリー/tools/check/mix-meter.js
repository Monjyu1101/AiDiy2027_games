// The meter is a separate branch, so monitoring cannot change the game mix.
export async function mixMeter(ctx){
  await ctx.audioWorklet.addModule(new URL('./mix-processor.js',import.meta.url))
  return new AudioWorkletNode(ctx,'rally-mix-meter',{
    numberOfOutputs:0,channelCount:2,channelCountMode:'explicit'
  })
}
