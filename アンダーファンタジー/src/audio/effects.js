export const RATE=44100
export const TRACKS=['title','dew','honey','chime','luna','boss','starweave','shop','dawn']

// Gains are relative, before the player's sliders. Delay rejects duplicates
// such as several pickups landing together in the same simulation step.
export const FX={
  cursor:[.22,.045],select:[.43,.06],cancel:[.31],open:[.42],depart:[.58],error:[.32,.1],
  buy:[.66],step:[.063,.107],jump:[.34],wing:[.39],land:[.19],drop:[.19],dash:[.37],
  cut:[.25,.1],back:[.24,.1],round:[.36,.1],rise:[.34,.1],dive:[.27],slam:[.56],
  hit:[.42,.059],block:[.32,.06],parry:[.55,.04],hurt:[.47],vanish:[.37,.06],
  scatter:[.31,.06],coin:[.35,.048],clink:[.11,.084],star:[.66],lamp:[.63],chest:[.46],
  bounce:[.43],wind:[.27,.8],splash:[.41],return:[.33],heal:[.42],magic:[.36,.07],
  empty:[.26,.45],pico:[.22,.18],warn:[.14,.22],spit:[.25,.14],hammer:[.36],
  arena:[.54],rage:[.49],cast:[.45],lift:[.52],crash:[.55],victory:[.67],
  lost:[.6],clear:[.7]
}
export const cues=Object.keys(FX)
const borrowed={bloom:'wing',ward:'parry',pin:'buy',freeze:'lamp',echo:'magic'}
export const effectKey=e=>e.type==='swing'?e.style:borrowed[e.type]||e.type

export function readBank(bytes) {
  const view=new DataView(bytes)
  if(view.getUint32(0)!==0x55464658||view.getUint32(4,true)!==RATE||view.getUint32(8,true)!==cues.length)
    throw new Error('Wrong sound bank')
  const a={}
  let pos=12
  for(const cue of cues) {
    const n=view.getUint32(pos,true)
    pos+=4
    if(n<=0 || n>RATE*8 || pos+n*2>bytes.byteLength)throw new RangeError(cue)
    const data=new Int16Array(bytes,pos,n)
    a[cue]=Float32Array.from(data,x=>x/32768)
    pos+=n*2
  }
  if(pos!==bytes.byteLength)throw new RangeError('Extra samples')
  return a
}
