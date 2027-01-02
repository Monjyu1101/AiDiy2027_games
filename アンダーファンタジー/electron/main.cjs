'use strict'
const {app, BrowserWindow, Menu, ipcMain, nativeImage, powerSaveBlocker, screen} = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const has = name => process.argv.includes('--' + name)
const testing = has('verify') || has('bench')
const filming = !app.isPackaged && has('film') && has('verify')
const {productName} = require('../package.json')
const identity = require('./identity.cjs')
const {debug, root} = identity
const output = path.join(process.cwd(), '.check')
const report = (...args) => {
  if (!testing) return
  const s = args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ')
  fs.appendFileSync(path.join(output,'run.log'), s + '\n')
}

if (debug) {
  const profile = path.join(output, 'debug-profile')
  fs.mkdirSync(profile, {recursive:true})
  app.setPath('userData', profile)
  app.setPath('sessionData', profile)
}

if (testing) {
  const profile = path.join(output,'profile')
  fs.mkdirSync(profile, {recursive: true})
  app.setPath('userData', profile)
  app.setPath('sessionData', profile)
  if(testing&&!has('hidpi'))app.commandLine.appendSwitch('force-device-scale-factor','1')
  for (const key of ['disable-renderer-backgrounding', 'disable-background-timer-throttling',
    'disable-backgrounding-occluded-windows']) app.commandLine.appendSwitch(key)
  if (has('software')) {
    app.commandLine.appendSwitch('use-angle', 'swiftshader')
    app.commandLine.appendSwitch('enable-unsafe-swiftshader')
  }
  process.on('uncaughtException', e => { report(e.stack); app.exit(1) })
  process.on('unhandledRejection', e => { report(e.stack || String(e)); app.exit(1) })
  report(new Date().toISOString(), app.getVersion(), process.argv.slice(1))
}

let win, awake, capturing = false
function fullscreen() { win.setFullScreen(!win.isFullScreen()) }
function readPhoto(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength<32 || bytes.byteLength>32*1024*1024) return
  const png = Buffer.from(bytes)
  if (png.toString('hex',0,8)!=='89504e470d0a1a0a' || png.toString('ascii',12,16)!=='IHDR') return
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20)
  if (!w || !h || Math.max(w,h)>2880 || w*h>4608000) return
  return nativeImage.createFromBuffer(png)
}
async function savePicture(bytes = null) {
  if (capturing || !win || win.isDestroyed()) return ''
  capturing = true
  try {
    const photo = bytes===null ? await win.webContents.capturePage(undefined, {stayHidden: testing}) : readPhoto(bytes)
    if (!photo || photo.isEmpty()) return ''
    const folder = path.join(testing ? output : app.getPath('pictures'), productName)
    await fs.promises.mkdir(folder, {recursive:true})
    const name = new Date().toISOString().replace(/[:.]/g, '-') + '.png'
    await fs.promises.writeFile(path.join(folder, name), photo.toPNG(), {flag:'wx'})
    return name
  } catch (e) {
    report('screenshot error', e.message)
    return ''
  } finally {
    capturing = false
  }
}
async function create() {
  Menu.setApplicationMenu(null)
  const {width, height} = screen.getPrimaryDisplay().workAreaSize
  const w = testing ? 1440 : Math.min(1600, Math.floor(width * .92), Math.floor((height - 65) * 16 / 9))
  win = new BrowserWindow({
    width: Math.max(800, w), height: Math.max(450, Math.round(w * 9 / 16)),
    minWidth: 800, minHeight: 486, useContentSize: true, show: false,
    backgroundColor: '#cef4fd', title: productName + (debug ? ' [Debug]' : ''), autoHideMenuBar: true,
    icon: identity.file,
    webPreferences: {
      sandbox: true, contextIsolation: true, webSecurity: true, nodeIntegration: false,
      offscreen: testing && !has('visible') && (has('bench') || has('sizes') ||
        has('live') || has('screens') || filming || (!has('quick') && !has('sound'))),
      preload: path.join(__dirname, 'preload.cjs'), backgroundThrottling: !testing
    }
  })
  identity.applyIcon(win)
  const wc = win.webContents
  if (debug) {
    win.on('page-title-updated', e => e.preventDefault())
    wc.on('console-message', details => {
      console.log('[renderer]', details.message, details.sourceId, details.lineNumber)
    })
    wc.on('devtools-opened', () => console.log('[' + productName + '] DevTools ready'))
    wc.on('did-finish-load', () => console.log('[' + productName + '] Loaded', wc.getURL()))
  }
  wc.setWindowOpenHandler(() => ({action:'deny'}))
  wc.on('will-navigate', e => e.preventDefault())
  wc.session.setPermissionRequestHandler((_contents, _permission, reply) => reply(false))
  wc.session.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},
    (_info, reply) => reply({cancel:true}))
  wc.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown' || input.isAutoRepeat) return
    if (debug && input.control && input.shift && input.code === 'KeyI') {
      e.preventDefault()
      if (wc.isDevToolsOpened()) wc.closeDevTools()
      else wc.openDevTools({mode:'detach'})
      return
    }
    if (debug && input.control && input.code === 'KeyR') {
      e.preventDefault()
      wc.reloadIgnoringCache()
      return
    }
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
      e.preventDefault()
      fullscreen()
    }
  })
  win.on('focus', () => {
    if (awake == null) awake = powerSaveBlocker.start('prevent-display-sleep')
  })
  win.on('blur', () => {
    if (awake != null) powerSaveBlocker.stop(awake)
    awake = null
  })
  win.on('closed', () => { win = null })
  wc.on('render-process-gone', (_e,d) => {report('renderer gone',d); app.exit(1)})
  if (testing) {
    if (wc.isOffscreen()) wc.setFrameRate(60)
    wc.setAudioMuted(!has('listen'))
    if (has('visible')) win.once('ready-to-show', () => win.showInactive())
    wc.on('console-message', d => report(d.level, d.message, d.sourceId, d.lineNumber))
    wc.on('did-fail-load', (_e, n, msg) => { report(n, msg); app.exit(1) })
    wc.once('did-finish-load', runChecks)
    setTimeout(() => {report('test timeout'); app.exit(2)}, filming ? 1200000 : 420000).unref()
  } else {
    win.once('ready-to-show', () => {
      win.show()
      if (has('fullscreen')) win.setFullScreen(true)
      if (debug && !has('no-devtools')) wc.openDevTools({mode:'detach',activate:false})
    })
  }
  const query = {}
  if (has('demo')) query.demo = '1'
  if (testing) query.test = has('bench') ? 'bench' : 'verify'
  await win.loadFile(path.join(root,'index.html'), {query})
}

async function runChecks() {
  const wc = win.webContents
  const run = code => wc.executeJavaScript(code, true)
  const delay = t => new Promise(resolve => setTimeout(resolve, t))
  const snap = async (name, wait = 220) => {
    await run('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')
    await delay(wait)
    const frame = await wc.capturePage(undefined, {stayHidden:true})
    if (frame.isEmpty()) throw Error('empty frame ' + name)
    fs.writeFileSync(path.join(output,name + '.png'),frame.toPNG())
    fs.writeFileSync(path.join(output,name + '-s.png'),frame.resize({width:1080}).toPNG())
    report(name,frame.getSize())
  }
  const until = async (condition, timeout = 35000) => {
    const end = Date.now()+timeout
    while (!(await run(condition))) {
      if (Date.now() > end) throw Error('Timed out: '+condition+' '+await run('document.body.innerText'))
      await delay(100)
    }
  }
  try {
    report('GPU', app.getGPUFeatureStatus(), (await app.getGPUInfo('basic')).gpuDevice)
    await until('!!window.check')
    await run('document.fonts.ready.then(()=>true)')
    report('startup ms',await run('({stages:check.app.stages,loaded:check.app.startup})'))
    const suite = path.join(root,'tools','check',filming?'film.cjs':has('bench')?'bench.cjs':
      has('sizes')?'sizes.cjs':has('sound')?'sound.cjs':'verify.cjs')
    await require(suite)({run,delay,snap,report,win,until,has,output})
    report('PASS')
    app.exit(0)
  } catch (e) {
    report('FAIL',e.stack)
    app.exit(1)
  }
}

identity.register()
if (!testing && !app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (win?.isMinimized()) win.restore()
    win?.focus()
  })
  ipcMain.on('fullscreen', fullscreen)
  ipcMain.on('quit', () => app.quit())
  ipcMain.handle('picture', () => savePicture())
  ipcMain.handle('photograph', (e,bytes) => {
    if (!win || win.isDestroyed() || e.sender !== win.webContents || !bytes) return ''
    return savePicture(bytes)
  })
  ipcMain.handle('audio-bank',async event=>{
    if(event.sender!==win?.webContents)return null
    const b=await fs.promises.readFile(path.join(root,'assets','audio','foley.bin'))
    return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)
  })
  ipcMain.handle('score-music',async (event, song)=>{
    if (event.sender !== win?.webContents || !['title','dew','honey','chime','luna','boss','starweave','shop','dawn'].includes(song)) return null
    const data = await fs.promises.readFile(path.join(root, 'assets', 'audio', song + '.ogg'))
    return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
  })
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(create)
}
