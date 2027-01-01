import {Color} from '../three.js'
import {liveries} from '../sim/liveries.js'

// Batch geometry contains the paint, decals, lamps, and metal parts together.
// Index only the original paint vertices once, even when switching back and forth.
export function paintwork(root,base=liveries[0]){
  const targets=[]
  const entries=Object.entries(base).filter(([k])=>k==='body'||k==='accent'||k==='stripe')
  const originals=entries.map(([key,css])=>[key,new Color(css)])
  const equal=(a,b)=>Math.abs(a-b)<1e-6
  root.traverse(object=>{
    const attribute=object.geometry?.attributes.color
    if(!attribute)return
    for(const [key,c] of originals){
      const vertices=[]
      for(let i=0;i<attribute.count;i++){
        if(equal(attribute.getX(i),c.r)&&equal(attribute.getY(i),c.g)&&equal(attribute.getZ(i),c.b))vertices.push(i)
      }
      if(vertices.length)targets.push({attribute,key,vertices})
    }
  })
  let current=-1
  return (index=0)=>{
    if(current===index)return
    const paint=liveries[index]||liveries[0]
    for(const {attribute,key,vertices} of targets){
      const c=new Color(index===0?base[key]:paint[key])
      for(const i of vertices)attribute.setXYZ(i,c.r,c.g,c.b)
      attribute.needsUpdate=true
    }
    current=index
  }
}
