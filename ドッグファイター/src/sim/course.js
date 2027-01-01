import {Quaternion,Vector3} from '../three.js'
import {clamp} from '../math.js'

// A ghost is a position and orientation at 10 Hz. It has no velocity,
// collision, weapons or AI and cannot change the flight being recorded.
const FIELDS=7,MAX_SAMPLES=9001
const v=new Vector3(),r=new Quaternion()
const toInt=n=>Math.round(clamp(n,-32767,32767))
function record(samples,p) {
  if(samples.length>=MAX_SAMPLES*FIELDS)return
  samples.push(toInt(p.pos.x),toInt(p.pos.y),toInt(p.pos.z))
  for(const key of ['x','y','z','w'])samples.push(toInt(p.q[key]*32767))
}

export class Ghost {
  constructor(data) {
    if(data?.v!==1||!Array.isArray(data.splits)||data.splits.length!==22||
       typeof data.frames!=='string'||data.frames.length>MAX_SAMPLES*FIELDS*2.7)throw Error('Invalid ghost')
    let last=0
    for(const t of data.splits) {
      if(!Number.isInteger(t)||t<=last||t>1200000)throw Error('Invalid gate split')
      last=t
    }
    const raw=atob(data.frames)
    if(raw.length%(2*FIELDS)!==0||raw.length<2*FIELDS*2)throw Error('Invalid ghost frames')
    this.data=new Int16Array(Uint8Array.from(raw,s=>s.charCodeAt(0)).buffer)
    this.splits=data.splits
    this.pos=new Vector3()
    this.q=new Quaternion()
    this.visible=false
  }
  update(time) {
    const frame=time*10,idx=Math.floor(frame)*FIELDS
    const a=this.data
    this.visible=idx>=0&&idx+FIELDS*2<=a.length
    if(!this.visible)return
    const f=frame-Math.floor(frame),next=idx+FIELDS
    this.pos.fromArray(a,idx).lerp(v.fromArray(a,next),f)
    this.q.fromArray(a,idx+3).normalize().slerp(r.fromArray(a,next+3).normalize(),f)
  }
}
export class Course {
  constructor(p) {
    this.splits=[]
    this.colors=[]
    this.samples=[]
    this.ghost=null
    this.splitDiff=null
    this.guidance=0
    this.goal={pos:new Vector3(),velocity:new Vector3()}
    this.returning=false
    record(this.samples,p)
  }
  compare(data) {
    try {
      this.ghost=new Ghost(data)
      this.ghost.update(0)
    } catch {this.ghost=null}
  }
  plan(p,gate,dt) {
    // Regain the approach side when a large miss leaves a hoop behind.
    const delta=v.subVectors(p.pos,gate.pos)
    const past=delta.dot(gate.dir),distance=delta.length()
    if(past>=0&&distance>750)this.returning=true
    if(past< -530||distance<240)this.returning=false
    const lead=this.returning?-1040:clamp(384-distance*.42,0,175)
    this.goal.pos.copy(gate.pos).addScaledVector(gate.dir,lead)
    this.guidance+=dt
    return this.goal
  }
  update(sim) {
    if(sim.ticks%9===0)record(this.samples,sim.player)
    this.ghost?.update(sim.time)
  }
  split(sim,passed) {
    const ms=Math.round((sim.time+sim.penalty)*1000)
    this.splits.push(ms)
    this.colors.push(passed)
    if(this.ghost)this.splitDiff=ms-this.ghost.splits[this.splits.length-1]
  }
  export() {
    if(this.splits.length!==22||this.samples.length>=MAX_SAMPLES*FIELDS)return null
    const bytes=new Uint8Array(Int16Array.from(this.samples).buffer)
    let s=''
    for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
    return {v:1,splits:this.splits,frames:btoa(s)}
  }
}
