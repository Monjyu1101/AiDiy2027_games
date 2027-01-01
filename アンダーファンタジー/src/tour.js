import {Guide,want} from './sim/guide.js'

// Demonstration stops at real menu transitions. Its clock is measured in
// seconds, but every move still goes through the same 120 Hz game step.
export class Tour {
  constructor(app) {
    this.app=app
    this.age=0
    this.last=null
    this.id=''
  }
  play(g) {
    if(this.last!==g) {
      this.last=g
      this.guide=new Guide()
      this.farthest=0
      this.checkTime=0
    }
    g.step(this.guide.drive(g))
    if(g.state!=='play') {
      this.age=0
      return
    }
    if(g.h.x>this.farthest+1 || g.arena) {
      this.farthest=Math.max(this.farthest,g.h.x)
      this.checkTime=g.time
    }
    // If a future level edit invalidates a direction, exit the demo cleanly.
    this.finished=g.time-this.checkTime>18 || g.time>106
    const id=want(g.data)
    if(!id)return
    this.age=0
    this.first=g.data.stats.purchases===0
    this.bought=false
    this.id='item-'+id
  }
  order() {
    const a=this.app
    a.cue('open')
    a.push('shop',this.id)
    this.id=''
  }
  update(dt) {
    const a=this.app
    if(this.finished)return a.home()
    if(a.page==='play')return a.advance(dt)
    this.age+=dt
    if(a.page==='shop') {
      if(!this.bought && this.age>(this.first?1.15:.54)) {
        a.purchase()
        this.bought=true
      } else if(this.age>(this.first?2.49:1.28))a.back()
    } else if(a.page==='lost' && this.age>2.2) {
      a.act('retry')
      this.last=null
    } else if(a.page==='result' && this.age>2.45) {
      this.age=0
      a.act('next')
    } else if(a.page==='ending' && this.age>6)a.home()
  }
}
