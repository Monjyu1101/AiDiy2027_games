// A temporary reduction changes the 3D buffer only. Menus, the HUD and
// screenshots keep their own sizes, and an explicit preset stays fixed.
const heights=[540,630,720,810,900]
export class Quality {
  constructor() {
    this.level=heights.length-1
    this.fixed=0
    this.since=0
    this.wait=1.45
    this.fps=60
    this.clear()
  }
  clear() {
    this.elapsed=0
    this.samples=0
    this.late=0
  }
  reset(value,height) {
    this.fixed=value
    this.max=Math.max(0,heights.findIndex(n=>n>=height))
    if(height>heights.at(-1))this.max=heights.length-1
    this.level=Math.min(this.level,this.max)
    this.wait=1.16
    this.since=0
    this.clear()
  }
  get limit(){return [heights[this.level],540,810,1280][this.fixed]}
  frame(dt) {
    if(this.fixed || dt<=0 || dt>.125)return false
    if(this.wait>0){this.wait-=dt;return false}
    this.elapsed+=dt
    this.samples++
    if(dt>.024)this.late++
    if(this.elapsed<1.56)return false
    const fps=this.fps=this.samples/this.elapsed
    const miss=this.late/this.samples
    const old=this.level
    this.since+=this.elapsed
    if(fps<46 && miss>.22 && this.level>0) {
      this.level=Math.max(0,old-(fps<31?2:1))
    } else if(this.level<this.max && fps>57 && miss<.041 && this.since>=9.4) {
      this.level++
    } else if(fps<53||miss>.118)this.since=0
    this.clear()
    if(old===this.level)return false
    this.since=0
    this.wait=1.4
    return true
  }
}
