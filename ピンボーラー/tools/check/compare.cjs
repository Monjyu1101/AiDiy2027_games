'use strict'
const fs = require('node:fs')
const path = require('node:path')

// Interleave paired comparisons to keep changes in clock speed, desktop
// composition and machine load from favouring the first renderer tested.
async function compare(where, passes) {
  const {view, app, shot, surface} = check
  const {renderer, scene, director, tracks, mirror, deck} = view
  const table = where === 'table', rail = where === 'rail'
  shot(table, rail ? 1.43 : 2.395, rail ? 1 : .44)
  view.resize(1280, 720, 720, 1)
  const gl = renderer.getContext(), pixel = new Uint8Array(4)
  const target = surface(1280,720)
  const original = {tracks: tracks.update, mirror: mirror.draw}
  let variant = ''
  const options = ['default','all','fine','no-wires','no-gloss','no-msaa','no-flares','no-deck']
  const samples = new Map(options.map(k => [k, []]))
  const counts = {}, calls = {}
  tracks.update = function(m, table, detail) {
    original.tracks.call(tracks,m,table,variant === 'fine' ? 2 : detail)
    if (variant === 'no-wires') {
      for (const {near,far} of this.rails) near.visible = far.visible = false
      this.lift.visible = false
    }
  }
  mirror.draw = function(world, k) {
    original.mirror.call(mirror,world,variant === 'no-gloss' ? 0 : k)
    renderer.setRenderTarget(variant === 'no-msaa' ? target : null)
  }
  function frame(enabled) {
    view.visibility.enabled = enabled
    view.draw(app.match,0,{table})
    const result = new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
    gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,result)
    return result
  }
  frame(true)
  const base = frame(false), clipped = frame(true)
  let mismatches = 0
  for (let i=0;i<base.length;i++) if (base[i]!==clipped[i]) mismatches++
  if (mismatches) throw Error(where+' differs by '+mismatches+' channels after culling')
  for (let i = 0; i < passes + 4; i++) {
    const n = options.length
    for (let j = 0; j < n; j++) {
      variant = options[(i * 3 + (i % 2 ? n - j : j)) % n]
      view.flares.visible = variant !== 'no-flares'
      view.visibility.enabled = variant !== 'all'
      deck.mesh.visible = variant !== 'no-deck'
      const start = performance.now()
      view.draw(app.match, 0, {table})
      gl.readPixels(1,4,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      const ms = performance.now() - start
      if (i >= 4) samples.get(variant).push(ms)
      counts[variant] = view.stats().triangles
      calls[variant] = view.stats().calls
    }
    if (i % 2 === 0) await new Promise(resolve => setTimeout(resolve, 1))
  }
  tracks.update = original.tracks
  view.visibility.enabled = true
  mirror.draw = original.mirror
  deck.mesh.visible = view.flares.visible = true
  renderer.setRenderTarget(null)
  target.dispose()
  if (gl.getError() || gl.isContextLost()) throw Error('WebGL error during comparison')
  return Object.fromEntries(options.map(key => {
    const data = samples.get(key).sort((a,b) => a-b)
    const at = p => +data[Math.floor((data.length - 1) * p)].toFixed(2)
    return [key, {tris: counts[key], calls:calls[key], p25:at(.25), median:at(.5), p75:at(.75)}]
  }))
}

// Verify moving contacts, both tracks and the portrait probe. Invalidate
// all six cached faces so the second photograph cannot reuse the first.
async function coverage() {
  const {view,app,trajectory} = check
  const gl = view.renderer.getContext()
  app.start(false,51)
  view.resize(1280,720,720,2)
  const pixels = gl.drawingBufferWidth*gl.drawingBufferHeight
  const first = new Uint8Array(pixels*4), second = new Uint8Array(pixels*4)
  const rows = []
  function draw(enabled,buffer) {
    view.visibility.enabled = enabled
    if (view.balls.probe) view.balls.probe.last = null
    app.draw(0)
    gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
  }
  for (const [tick,subject] of [[642],[1055],[2683],[3098],[4650],[4968],[6793],
    [1083,2],[3147,2],[4650,5],[6793,4]]) {
    trajectory(tick,false,tick===4968)
    if (subject!==undefined) {
      app.key('F2')
      if (!app.photo.poses[subject]) throw Error('Missing photo subject '+subject+' at '+tick)
      app.photo.index = subject
    }
    app.draw(0)
    draw(false,first)
    draw(true,second)
    let changed = 0
    for (let i=0;i<first.length;i++) if (first[i]!==second[i]) changed++
    if (changed) throw Error(tick+' lens '+subject+': '+changed+' channel differences')
    if (gl.getError() || gl.isContextLost()) throw Error('WebGL lost at '+tick)
    rows.push([tick,subject??'game'])
    if (app.photo) {
      app.key('Escape')
      app.resume()
    }
    await new Promise(resolve=>setTimeout(resolve,1))
  }
  return {rows,pixels:pixels*rows.length}
}

module.exports = async ({run,report,output,has}) => {
  const rows = {}
  for (const name of ['table', 'ball', 'rail']) {
    rows[name] = await run('(' + compare.toString() + ')("' + name + '",' + (has('quick') ? 9 : 27) + ')')
    report('paired ' + name, rows[name])
  }
  fs.writeFileSync(path.join(output, 'compare.json'), JSON.stringify(rows, null, 2))
  if (!has('quick')) report('pixel match', await run('('+coverage.toString()+')()'))
}
