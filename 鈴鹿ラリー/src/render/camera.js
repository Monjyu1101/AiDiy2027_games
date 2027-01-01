import {clamp,ease,frame,locate} from '../sim/track.js'

// Chase, cockpit, wide and rear view. Roll is measured in radians about the
// view axis. The camera follows the lateral weight transfer through a bend.
export const bankRatios=[
  [.49,.90,.31,.48],
  [.27,.6,.16,.31],
  [.084,.26,.04,.16],
  [0,0,0,0]
]
export function cameraBank(lean,bank,view,strength=0,back=false){
  const ratio=(bankRatios[strength]||bankRatios[0])[back?3:view]
  // Looking behind the car reverses the screen axes. Keep "up" aligned
  // with the car, including when the road surface itself is banked.
  return clamp((Math.atan(bank)-lean)*ratio*(back?-1:1),-1.02,1.02)
}
export function followLean(from,to,dt,cut=false){
  if(cut)return to
  return ease(from,to,14,dt)
}

export function jumpEye(b,side=1){
  return locate(b.s+5.8,side*(frame(b.s).width+.54),1.27+(b.air||0)*.38)
}
