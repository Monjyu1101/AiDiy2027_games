// Windows speech goes directly to the output device, outside Web Audio.
// Request only installed Japanese voices and manage their lifetime here.
export class Radio {
  constructor(synthesis) {
    this.synthesis=synthesis
    this.line=null
    this.kind=null
    this.voice=null
    if(!synthesis)return
    const refresh=()=>{
      this.voice=synthesis.getVoices().find(v=>v.localService&&/^ja(?:-|$)/i.test(v.lang))||null
    }
    refresh()
    synthesis.addEventListener('voiceschanged',refresh)
  }
  stop() {
    if(!this.line)return
    this.line=null
    this.kind=null
    this.synthesis.cancel()
    this.mix.release('voice')
  }
  speak(text,mix,kind='radio') {
    const v=mix.settings
    if(!text||!this.voice||!v.voice||!v.volume)return
    this.stop()
    const line=new SpeechSynthesisUtterance(text)
    this.line=line
    this.mix=mix
    this.kind=kind
    line.lang=this.voice.lang
    line.voice=this.voice
    line.rate=1.12
    line.volume=.81*(v.volume/10)*(v.range===2?.58:1)
    // A cancelled utterance may finish after the next one has started.
    line.onstart=()=>{
      if(this.line===line)mix.duck(Math.min(12,1.6+text.length*.25),.39,'voice')
    }
    line.onend=line.onerror=()=>{
      if(this.line!==line)return
      this.line=null
      this.kind=null
      mix.release('voice')
    }
    try {this.synthesis.speak(line)}
    catch {line.onerror()}
    return line
  }
}
