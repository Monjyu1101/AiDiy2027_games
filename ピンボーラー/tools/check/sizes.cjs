'use strict'
const fs = require('node:fs')
const path = require('node:path')

// Run inside Chromium with real Japanese fonts and CSS pixel rounding.
function inspect() {
  const {app, view} = window.check
  const errors = []
  let pages = 0, buttons = 0
  const name = () => app.page + '/' + app.ui.tab
  const bounds = node => {
    const r = node.getBoundingClientRect()
    const tag = name() + ' ' + (node.dataset.id || node.className || node.textContent.slice(0, 10))
    if (r.width < 1 || r.height < 1 || r.left < -.5 || r.top < -.5 || r.right > innerWidth + .5 || r.bottom > innerHeight + .5) {
      errors.push(tag + ' outside viewport')
    }
    return r
  }
  function controls() {
    app.draw(0)
    const items = [...document.querySelectorAll('#touch button')]
    buttons += items.length
    if (!items.length) errors.push(name()+' no HUD controls')
    for (const node of items) {
      const r = bounds(node)
      const hit = document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
      if (hit!==node) errors.push(name()+' covered control '+node.getAttribute('aria-label'))
    }
    pages++
  }
  function menu(page, tab = 0, pad = false) {
    app.pad = pad
    app.show(page, 0, tab)
    const panel = document.querySelector('.menu')
    const rect = bounds(panel)
    const footer = bounds(document.querySelector('footer'))
    if (page !== 'home' && rect.bottom > footer.top + 1) errors.push(name() + ' footer covered')
    const elements = [...document.querySelectorAll('#screen button')]
    buttons += elements.length
    for (const node of elements) {
      const button = bounds(node)
      if (node.matches('[data-tab]') && (node.scrollWidth>button.width+1 || button.height>window.parseFloat(getComputedStyle(node).fontSize)*2.9)) {
        errors.push(name()+' wrapping tab '+node.textContent)
      }
      if (node.matches('button.choice')) {
        for (const child of node.querySelectorAll('.choice-name, .option, .enter')) {
          const r = bounds(child)
          if (r.right > button.right + 1 || r.left < button.left - 1) {
            errors.push(name() + ' ' + node.dataset.id + ' clipped')
          }
        }
      }
    }
    if (page === 'home') {
      bounds(document.querySelector('.marquee'))
      const intro = bounds(document.querySelector('.mode-intro'))
      const last = document.querySelector('.choices').getBoundingClientRect()
      if (intro.bottom >= footer.top || last.bottom > intro.top + 1) errors.push('mode text overlap')
    }
    if (page === 'training') {
      const map = bounds(document.querySelector('.course canvas'))
      const caption = bounds(document.querySelector('.course strong'))
      if (map.bottom > caption.top + 1) errors.push('course legend overlap')
    }
    pages++
  }
  for (const mode of ['arcade', 'time', 'practice']) {
    app.settings.mode = mode
    menu('home')
  }
  for (let i = 0; i < 3; i++) {
    menu('guide', i)
    menu('options', i)
  }
  menu('guide', 3)
  menu('guide', 4)
  for (let i = 0; i < 5; i++) menu('guide', i, true)
  menu('records', 0)
  menu('records', 1)
  menu('pause')
  app.start(false,51,'loop')
  menu('training')
  menu('pause')
  app.home()
  app.settings.mode = 'arcade'
  app.start(false,51)
  app.simulate(4)
  menu('pause')
  app.suspend()
  menu('home')
  app.pending = 'suspend'
  menu('confirm')
  app.profile.storeBreak('arcade',null)
  for (const what of ['home', 'quit', 'retry']) {
    app.pending = what
    menu('confirm')
  }
  app.result = {record: true}
  app.tape = {score: 0}
  menu('results')
  menu('replayEnd')
  window.check.clean()
  app.start(true,51)
  app.nextDemo()
  controls()
  if (bounds(document.getElementById('notice')).bottom >
      bounds(document.querySelector('#touch [data-key=Enter]')).top) errors.push('demo notice covers start')
  app.openPhoto()
  controls()
  app.photoKey('Escape')
  app.nextDemo()
  app.study()
  controls()
  app.key('KeyV')
  controls()
  menu('pause')
  app.returnToReplay()
  controls()
  app.home()
  app.settings.mode = 'practice'
  for (const drill of ['nudge','rescue']) {
    app.start(false,51,drill)
    app.beginPractice()
    for (let i=0;i<(drill==='nudge' ? 85 : 160);i++) app.simulate(0)
    controls()
    app.key('KeyV')
    controls()
  }
  window.check.clean()
  const gl = view.renderer.getContext()
  if (gl.isContextLost() || gl.getError()) errors.push('webgl')
  return {width: innerWidth, height: innerHeight, scale: devicePixelRatio,
    buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight], pages, buttons, errors}
}

module.exports = async ({run, report, snap, has, win, until, output}) => {
  const rows = []
  const pairs = has('quick') ? [[800,450], [1280,720], [1600,900]] :
    [[800,450], [1024,768], [1280,720], [1366,768], [1440,900], [1920,1080], [2560,1080], [900,1040]]
  for (const [w,h] of pairs) {
    win.setContentSize(w, h)
    const [x, y] = win.getContentSize()
    await until('Math.abs(innerWidth-' + x + ') <= 1 && Math.abs(innerHeight-' + y + ') <= 1', 7500)
    await run('check.app.resize()')
    const row = await run('(' + inspect.toString() + ')()')
    rows.push(row)
    report('size', row)
    if ((!has('quick') && [800, 900, 2560].includes(w)) || has('screens')) {
      const id = 'size-' + w + '-'
      await snap(id + 'title', 215)
      await run('check.app.action("guide")')
      await snap(id + 'help')
      await run('check.app.ui.tabTo(1)')
      await snap(id + 'rules')
      await run('check.app.ui.tabTo(3)')
      await snap(id + 'study')
      await run('check.app.ui.tabTo(4)')
      await snap(id + 'photo')
      await run('check.app.back(); check.app.start(); check.shot(true, .85, .4)')
      await snap(id + 'table')
      await run('check.shot(false, 2.8, 1)')
      await snap(id + 'ball')
      await run('check.clean()')
    }
  }
  fs.writeFileSync(path.join(output, 'sizes.json'), JSON.stringify(rows, null, 2))
  if (rows.some(r => r.errors.length)) throw Error('Bad menu layout. See sizes.json.')
}
