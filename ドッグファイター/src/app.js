import {loadEnvironment} from './render/assets.js'
import {Skyfield} from './render/skyfield.js'
import {Game} from './controller.js'

const $=id=>document.getElementById(id)
const query=new URLSearchParams(location.search)
const test=query.has('test'),live=query.has('playtest')

function fail(error) {
  console.error(error?.stack||error)
  $('boot').hidden=false
  $('progress').hidden=true
  $('loading').textContent='起動に失敗しました。WebGL 2 と同梱ファイルをご確認ください。\n'+(error?.message||error)
}
async function init() {
  const [assets,bank]=await Promise.all([
    loadEnvironment(f=>{$('progress').value=f*.87}),
    window.desktop.effects().catch(()=>null)
  ])
  const view=new Skyfield($('world'),assets,{msaa:!query.has('nomsa')})
  const app=new Game(view,{test,live,demo:query.has('demo')})
  app.sound.bank=bank
  $('progress').value=1
  await document.fonts.ready
  $('boot').hidden=true
  if(test||live) {
    const {install}=await import('../tools/check/lab.js')
    await install(app,{test,live})
  }
  if(!test) {
    function tick(t) {
      app.animate(t)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }
}
window.addEventListener('error',ev=>{if(ev.error)fail(ev.error)})
init().catch(fail)
