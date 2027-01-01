import {tint,GOLD,PEARL} from './forge.js'
import {clamp} from '../math.js'
import {OUTFITS} from '../sim/lands.js'

// Two curved, closed bands with woven edging. Update the existing mesh in
// place, so joins do not open when the loose ends lift in a gust of air.
const N=19
const section=[
  [-1,0],[-.91,.71],[-.79,.92],[-.72,.98],[0,1.23],[.72,.98],[.79,.92],[.91,.71],[1,0],
  [.85,-.72],[0,-1],[-.85,-.72]
]
const rim=section.length
function weave(s,o) {
  const {scarf}=OUTFITS[o]
  const light=tint(scarf,0xffdeb8,.49)
  const shade=tint(scarf,0x984062,.34)
  s.piece('streamer'+o,b=>{
    b.finish(0,.12)
    for(const strand of [0,1]) {
      const base=b.count
      for(let i=0;i<=N;i++) {
        for(const [j,[a,z]] of section.entries()){
          const stripe=j===2||j===6
          const color=i===N-2?light:stripe?light:j===4?scarf:shade
          b.pt(color,-i*.021,a*.1,z*.018-strand*.07)
        }
        if(i>0)b.link(base+(i-1)*rim,rim)
      }
    }
  },1)
  s.piece('stitch',b=>b.finish(.4,.083).star(PEARL,0,0,0,.039,.006,4,.33),4)
}
export function cloth(s,o,hero,t,walk,dash) {
  const key='streamer'+o
  if(!s.library.has(key))weave(s,o)
  const geo=s.library.get(key).geo
  const position=geo.getAttribute('position')
  const stream=clamp(.39+walk*.522+dash*.428,0,1)
  let ptr=0
  for(const strand of [0,1]){
    let x=-.246,y=1.04,z=-.1-strand*.055
    const step=(strand?1.003:1.304)/N
    for(let i=0;i<=N;i++){
      const u=i/N
      const phase=t*(4.73+walk*2.757)-u*5.183+strand*1.396
      const wave=.198*Math.cos(phase)+.08*Math.sin(phase*1.47)
      const angle=wave+.738*(1-stream)+.15+(strand?.197:-.273)+clamp(hero.vy*.048,-.693,.597)*(u*.71+.242)
      const ca=Math.cos(angle),sa=Math.sin(angle)
      if(i>0){
        x-=ca*step;y-=sa*step;z+=step*(-.088+Math.cos(phase)*.153)
      }
      const half=(strand?.084:.115)*(1+u*.143)*(1-.35*Math.max(0,u-.88)/.12)
      const twist=.38*Math.sin(phase+.73)
      for(const [a,h] of section) {
        const side=a*half, back=h*.023+side*twist
        const notch=i===N?.083*(1-Math.abs(a)):0
        position.setXYZ(ptr++,x-sa*side+ca*notch,y+ca*side+sa*notch,z+back)
      }
      if(i===N-4||i===N-7)s.add('stitch',x,y,z+.032,0,0,angle,i===N-7?.64:1)
    }
  }
  position.needsUpdate=true
  geo.computeVertexNormals()
  s.add(key)
}
