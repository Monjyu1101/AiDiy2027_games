import {clamp} from './sim/track.js'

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
    back:!!buttons[5]
  }}
}
