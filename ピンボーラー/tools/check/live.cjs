'use strict'
const fs = require('node:fs')
const path = require('node:path')

async function measure(seconds, mode, profile) {
  const a = check.app, view = a.view
  const canvas = document.querySelector('#world')
  a.settings.quality = a.quality.mode = mode
  a.quality.auto = 4
  a.resize()
  a.unlock()
  a.start(true, 328)
  const detail = [], undo = []
  let frameId = 0
  if (profile) {
    function trace(object,key,label) {
      const fn = object[key]
      object[key] = function(...args) {
        const t = performance.now()
        const result = fn.apply(this,args)
        const elapsed = performance.now() - t
        if (elapsed > 13) detail.push([frameId,a.match.tick,label||key,+elapsed.toFixed(1),
          key.endsWith('Text') ? String(args[0]) : ''])
        return result
      }
      undo.push(() => { object[key] = fn })
    }
    trace(a,'simulate')
    trace(a.sound,'update','sound')
    trace(view,'draw','3d')
    trace(view.renderer,'render')
    trace(a.hud,'paint','hud')
    trace(a.hud,'controls')
    trace(a.hud.radar,'paint','radar')
    for (const key of ['fillText','strokeText','drawImage','clearRect','fillRect','stroke','fill']) trace(a.hud.c,key)
  }
  const raf = () => new Promise(resolve => requestAnimationFrame(resolve))
  const resolutions = []
  const loads = [], spikes = []
  let prevContent = ''
  const trace = []
  const start = await raf()
  let last = start, prev = '', stamp = start
  a.animate(start)
  while (last - start < seconds * 1000 && a.page === 'demo') {
    const t = await raf()
    const begin = performance.now()
    frameId++
    a.animate(t)
    const elapsed = performance.now() - begin
    const resolution = canvas.width + 'x' + canvas.height + '/' + view.detail
    const camera = a.table ? 'table' : a.match.ball.ride ? 'rail' : 'ball'
    const {programs, memory} = view.renderer.info
    const content = [programs.length,memory.geometries,memory.textures].join('/')
    if (content !== prevContent) {
      loads.push([+(t - start).toFixed(1),content,camera,a.match.rush])
      prevContent = content
    }
    if (t-last > 53 || elapsed > 32) {
      spikes.push([+(t-start).toFixed(1),+(t-last).toFixed(1),+elapsed.toFixed(1),camera,a.match.rush])
    }
    if (prev !== resolution || t - stamp > 3050) {
      prev = resolution
      stamp = t
      resolutions.push({t: +((t - start) / 1000).toFixed(2), resolution, camera,
        auto: a.quality.auto, score: a.match.score, ...view.stats()})
    }
    if (t > last) trace.push([+(t - start).toFixed(1), +(t - last).toFixed(2), +elapsed.toFixed(2), resolution, camera])
    last = t
  }
  const summarize = r => {
    const times = r.map(row => row[1]).sort((a,b) => a-b)
    const cost = r.map(row => row[2]).sort((a,b) => a-b)
    const at = (values, p) => values[Math.floor((values.length - 1) * p)]
    if (!r.length) return {}
    return {frames: r.length, fps: +(1000 * times.length / times.reduce((s,v) => s + v)).toFixed(1),
      median: at(times,.5), slow: at(times,.95), worst: times.at(-1),
      cpu: at(cost,.5), cpuSlow: at(cost,.95), stalls: times.filter(t => t > 60).length}
  }
  const group = (rows, col) => Object.fromEntries(Array.from(new Set(rows.map(r => r[col])),
    key => [key, summarize(rows.filter(r => r[col] === key))]))
  const warm = trace.filter(r => r[0] > 1100)
  const tail = trace.filter(r => r[0] > (seconds - 6) * 1000)
  const gl = view.renderer.getContext()
  const err = gl.getError()
  if (err || gl.isContextLost() || !a.match.score || trace.length < 10) throw Error('Live display test failed ' + err)
  const result = {mode, viewport: [innerWidth,innerHeight], ratio: devicePixelRatio, visibility: document.visibilityState,
    overall: summarize(warm), steady: summarize(tail), byScale: group(warm,3), byCamera: group(warm,4),
    tick: a.match.tick, score: a.match.score, voices: a.sound.mixer?.voices.size, startup:a.startup,
    loads, spikes, detail, resolutions, trace}
  for (const reset of undo) reset()
  a.home()
  return result
}

module.exports = async ({run, report, has, win, until, output}) => {
  const targets = has('quick') ? [[1440,810,0,18]] :
    [[1600,900,0,32], [1920,1080,0,24], [1280,720,1,12], [1600,900,2,12]]
  const rows = []
  for (const [w,h,mode,seconds] of targets) {
    win.setContentSize(w,h)
    const [x,y] = win.getContentSize()
    await until('Math.abs(innerWidth-' + x + ') <= 1 && Math.abs(innerHeight-' + y + ') <= 1', 8000)
    const data = await run('(' + measure.toString() + ')(' + (has('trace') ? 9 : seconds) + ',' + mode + ',' + has('trace') + ')')
    const {trace, resolutions, ...summary} = data
    rows.push(data)
    report('live', summary)
    fs.writeFileSync(path.join(output, 'live.json'), JSON.stringify({at: new Date().toISOString(), rows}))
  }
}
