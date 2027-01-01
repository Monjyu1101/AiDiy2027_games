import {clamp} from './sim/track.js'

// Remote and on-screen keyboards can omit the physical scan code. Preserve
// normal physical WASD controls, then fall back to the logical key or VK.
export function keyName(e){
  if(e.code==='NumpadEnter')return 'Enter'
  if(e.code&&e.code!=='Unidentified')return e.code
  const k=e.key
  if(k===' '||k==='Spacebar')return 'Space'
  if(k==='Esc')return 'Escape'
  if(k==='Shift')return e.location===2?'ShiftRight':'ShiftLeft'
  if(k&&/^[a-z]$/i.test(k))return 'Key'+k.toUpperCase()
  if(k&&k!=='Unidentified'&&k!=='Process')return k
  const n=e.keyCode
  if(n>=65&&n<=90)return 'Key'+String.fromCharCode(n)
  return ({9:'Tab',13:'Enter',16:'ShiftLeft',27:'Escape',32:'Space',37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown'})[n]||''
}

const controls={0:'Enter',1:'Escape',2:'KeyR',3:'KeyV',4:'KeyE',9:'Escape',
  12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight'}

// Translate standard pad edges once. Triggers and steering are continuous.
export function padState(device,previous=[],driving=false,practice=false){
  if(!device?.connected||device.mapping!=='standard')return {buttons:[],keys:[],input:{}}
  const buttons=device.buttons.map(b=>b.pressed)
  const keys=[]
  for(const code in controls){
    if(!buttons[code]||previous[code])continue
    if(code==='4'&&practice)keys.push('KeyQ')
    else if(code==='12'&&driving)keys.push('KeyH')
    else keys.push(controls[code])
  }
  const x=device.axes[0]||0
  return {buttons,keys,input:{
    steer:Math.sign(x)*clamp((Math.abs(x)-.12)/.88,0,1),
    gas:clamp(device.buttons[7]?.value||0,0,1),
    brake:clamp(device.buttons[6]?.value||0,0,1),
    handbrake:driving&&!!buttons[0],
    back:!!buttons[5]
  }}
}
