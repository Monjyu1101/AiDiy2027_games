import {prepareMusic} from './audio/music.js'
import {read} from './profile.js'

const params=new URLSearchParams(location.search)
try {
  const checking=params.has('verify'),restore=!checking||params.has('roadtest')
  const saved=restore?read('settings'):{}
  if(!params.has('demo')&&saved.volume!==0&&saved.musicVolume!==0){
    // Playback retries if a speculative read fails.
    prepareMusic()?.catch(()=>{})
  }
  const [{createWorld},{play}]=await Promise.all([import('./render/world.js'),import('./controller.js')])
  const world=createWorld(document.getElementById('scene'))
  document.getElementById('loading').style.display='none'
  const game=play(world,params.has('demo'),checking,restore)
  if(checking){
    window.test={app:game,stats:()=>world.renderer.info.render,world}
    game.frame(1/60)
  }
  window.ready=true
}catch(error){
  const panel=document.getElementById('loading')
  panel.style.display='grid'
  panel.textContent='起動できませんでした。WebGL 2 の動作環境とゲームのファイルをご確認ください。 '+error.message
  console.error(error)
}
