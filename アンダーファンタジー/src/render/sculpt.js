import {carve} from './cave.js'

// No DOM, GPU or dynamic actor state crosses into this worker.
self.onmessage=({data})=>{
  const {ticket,pieces,order}=data
  for(const id of order){
    const g=carve(pieces[id])
    const {position,ink,glaze,normal}=g.attributes
    const arrays=[position.array,ink.array,glaze.array,normal.array,g.index.array]
    self.postMessage({ticket,id,arrays,bound:g.boundingSphere},arrays.map(a=>a.buffer))
  }
  self.postMessage({ticket,done:true})
}
