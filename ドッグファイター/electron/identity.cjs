'use strict'
const {app,nativeImage}=require('electron')
const path=require('node:path')
const root = path.resolve(__dirname, '..')
const {productName, game} = require('../package.json')
const has = flag => process.argv.includes('--' + flag)
const debug = !app.isPackaged && !has('verify') && !has('bench') && !has('playtest') &&
  (has('game-debug') || has('dogfighter-debug'))
const id = game.appId + (debug ? '.debug' : '')
const name = productName + (debug ? ' [Debug]' : '')
const file = path.join(root, 'assets', 'icons', 'icon.png')
const iconFile = path.join(root, 'assets', 'icons', 'icon.ico')

function register(){
  if(process.platform==='win32')app.setAppUserModelId(id)
}

function applyIcon(win){
  if(process.platform!=='win32')return
  const icon=nativeImage.createFromPath(file)
  if(icon.isEmpty())throw Error('Application icon was not loaded')
  const packaged=app.isPackaged
  // A single-file build extracts Electron to a temporary folder. Shell links
  // must keep pointing at the original executable after that folder is gone.
  const launcher=packaged&&process.env.GAME_LAUNCHER
  const exe=launcher&&path.isAbsolute(launcher)&&/\.exe$/i.test(launcher)&&require('node:fs').existsSync(launcher)?launcher:process.execPath
  const args=packaged?'':' "'+root+'"'+(debug?' --game-debug':'')
  win.setAppDetails({
    appId:id,appIconPath:packaged?exe:iconFile,appIconIndex:0,
    relaunchCommand:'"'+exe+'"'+args,relaunchDisplayName:name
  })
  win.setIcon(icon)
  win.setSkipTaskbar(false)
  return {id,name,size:icon.getSize(),packaged}
}
module.exports={register,applyIcon,file,debug,root}
