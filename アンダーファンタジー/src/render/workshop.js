import * as T from '../three.js'
import {describeCave} from './cave.js'

export function fromBuffers(arrays,bound) {
  const [position,ink,glaze,normal,indices]=arrays
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(position,3))
  g.setAttribute('ink',new T.BufferAttribute(ink,3,true))
  g.setAttribute('glaze',new T.BufferAttribute(glaze,2))
  g.setAttribute('normal',new T.BufferAttribute(normal,3))
  g.setIndex(new T.BufferAttribute(indices,1))
  g.boundingSphere=new T.Sphere(new T.Vector3().copy(bound.center),bound.radius)
  return g
}

// Keep at most the current stage and one candidate in memory. Each task has
// a fresh ticket, including two visits to the same cave in quick succession.
export class Workshop {
  constructor(){
    this.seq=0
    this.pending=new Map()
    this.prepared=0
    this.disabled=typeof Worker==='undefined'
  }
  connect(){
    if(this.worker||this.disabled)return
    try {
      const worker=this.worker=new Worker(new URL('./sculpt.js',import.meta.url),{type:'module',name:'cave-geometry'})
      worker.onmessage=e=>this.receive(e.data)
      worker.onerror=()=>this.stop()
      worker.onmessageerror=()=>this.stop()
    } catch {this.stop()}
  }
  stop(){
    this.worker?.terminate()
    this.worker=null
    this.disabled=true
    for(const job of this.pending.values()){job.resolve(false);job.entrance(false)}
    this.pending.clear()
  }
  receive({ticket,id,arrays,bound,done}){
    const job=this.pending.get(ticket)
    if(!job)return
    if(done){
      this.pending.delete(ticket)
      job.entrance(true)
      job.resolve(true)
      return
    }
    const part=job.pieces[id]
    if(!part.mesh){
      part.geometry=fromBuffers(arrays,bound)
      this.prepared++
    }
    if(--job.near===0)job.entrance(true)
  }
  forget(job){
    if(!job)return
    this.pending.delete(job.ticket)
    job.entrance(false)
    job.resolve(false)
  }
  preview(map,x=2.6){
    if(this.active?.index===map.index)return this.active
    if(this.next?.index===map.index)return this.next
    this.forget(this.next)
    const pieces=describeCave(map)
    const job=this.next={index:map.index,ticket:++this.seq,pieces}
    job.ready=new Promise(r=>job.resolve=r)
    job.firstView=new Promise(r=>job.entrance=r)
    this.connect()
    if(!this.worker){job.resolve(false);job.entrance(false);return job}
    this.pending.set(job.ticket,job)
    const dist=t=>Math.max(0,x-t.b,t.a-x)/t.depth
    job.near=pieces.filter(t=>dist(t)<=14).length
    const order=pieces.map((_,i)=>i).sort((i,j)=>dist(pieces[i])-dist(pieces[j]))
    try {this.worker.postMessage({pieces,ticket:job.ticket,order})}
    catch {this.stop()}
    return job
  }
  enter(map,x){
    const job=this.preview(map,x)
    if(this.active!==job) {
      this.forget(this.active)
      this.active=job
      this.next=null
    }
    return job.pieces
  }
}
