import {Game} from './controller.js'
import {brand} from './ui/brand.js'

const $ = id => document.getElementById(id)
const query = new URLSearchParams(location.search)
const test = query.has('test')
const stages = []

function fail(error) {
  console.error(error?.stack || error)
  $('boot').hidden = false
  $('progress').hidden = true
  $('loading-meters').hidden = true
  $('loading').textContent = '起動に失敗しました。WebGL 2 と同梱ファイルをご確認ください。\n' + (error?.message || error)
}

function loader(fraction, stage) {
  if (test) stages.push([fraction,+performance.now().toFixed(1)])
  $('progress').value = fraction
  $('percent').textContent = Math.round(fraction * 100) + '%'
  if (stage) $('loading').textContent = stage
}

async function init() {
  // The title and the startup screen can coexist in the DOM for a frame.
  $('bootTitle').innerHTML = brand().replace(/(id="|#)(silver|extrude|ignite|pin-title)/g,'$1boot-$2')
  const app = new Game({test, demo: query.has('demo')})
  await app.prepare(loader)
  await document.fonts.ready
  if (test) {
    app.startup = +performance.now().toFixed(1)
    app.stages = stages
  }
  $('boot').hidden = true
  if (test) {
    const {install} = await import('../tools/check/lab.js')
    await install(app)
    return
  }
  function tick(t) {
    app.animate(t)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

window.addEventListener('error', ev => { if (ev.error) fail(ev.error) })
window.addEventListener('unhandledrejection', ev => fail(ev.reason))
init().catch(fail)
