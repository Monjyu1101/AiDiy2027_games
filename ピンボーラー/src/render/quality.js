// HUD resolution is independent of this scale. Reduce reflections first
// under sustained pressure. Catch a severe slowdown within the first launch.
const steps = [[432, 0], [540, 0], [624, 0], [720, 0], [720, 1], [900, 1], [1080, 2], [1440, 2]]

export class Quality {
  constructor(view, mode) {
    this.view = view
    this.mode = mode
    this.auto = 4
    this.resize()
  }
  resize() {
    const index = this.mode ? [0, 1, 5, 7][this.mode] : this.auto
    const [height, level] = steps[index]
    this.view.resize(innerWidth, innerHeight, height, level)
    this.restart()
  }
  restart() {
    this.cool = .92
    this.seconds = this.count = this.pressure = this.quick = 0
  }
  sample(dt) {
    if (this.mode || dt <= 0 || dt > .35) return
    if (this.cool > 0) {
      this.cool -= dt
      return
    }
    this.seconds += dt
    this.count++
    if (this.seconds < .82) return
    const fps = this.count / this.seconds
    this.count = this.seconds = 0
    this.quick = fps > 57.7 ? this.quick + 1 : 0
    this.pressure = fps < 49 ? this.pressure + 1 : 0
    const cap = Math.min(innerHeight * devicePixelRatio, 2400 * innerHeight / innerWidth)
    let next = this.auto
    if (this.pressure >= 2 || fps < 38) {
      next = Math.max(0, next - (fps < 38 && next >= 3 ? 2 : 1))
      while (next && steps[next][0]>=cap && steps[next][1]===steps[this.auto][1]) next--
    } else if (this.quick >= 10 && next < 6 && (next === 3 || cap > steps[next][0])) next++
    if (this.auto === next) return
    this.auto = next
    this.resize()
    this.cool = .59
  }
}
