import {icon} from './brand.js'
import {home, help, options, records, results, confirm, pause, training, replayEnd, keycap} from './pages.js'
import {Course} from './training.js'

export class Menu {
  constructor(app) {
    this.app = app
    this.root = document.getElementById('screen')
    this.visible = false
    this.rows = []
    this.root.addEventListener('pointermove', e => {
      if (!(e.movementX || e.movementY)) return
      const btn = e.target.closest('[data-row]')
      if (!btn) return
      this.app.activity()
      this.focus(+btn.dataset.row)
    })
    this.root.addEventListener('click', e => {
      const btn = e.target.closest('button')
      if (!btn || !this.visible) return
      this.app.unlock()
      this.app.usePad(false)
      this.app.activity()
      if (btn.dataset.tab !== undefined) return this.tabTo(+btn.dataset.tab)
      if (btn.dataset.cmd) return this.app.action(btn.dataset.cmd)
      if (btn.dataset.row === undefined) return
      this.focus(+btn.dataset.row, false)
      const dir = e.target.closest('[data-step]')?.dataset.step
      this.activate(+(dir || 0))
    })
  }

  show(page, index = 0, tab = 0) {
    this.visible = true
    this.page = page
    this.index = index
    this.tab = tab
    this.root.hidden = false
    this.root.className = page === 'home' ? 'home' : 'dialog ' + page
    this.root.classList.toggle('ingame', this.app.inSession)
    this.draw()
  }

  hide() {
    this.visible = false
    this.course = null
    this.root.className = ''
    this.root.hidden = true
    this.root.replaceChildren()
  }

  model() {
    const app = this.app
    switch (this.page) {
      case 'home': return home(app)
      case 'pause': return pause(app)
      case 'training': return training()
      case 'options': return options(app, this.tab)
      case 'guide': return help(app, this.tab)
      case 'records': return records(app, this.tab)
      case 'confirm': return confirm(app.pending,app)
      case 'results': return results(app)
      case 'replayEnd': return replayEnd(app)
    }
  }

  draw() {
    if (!this.visible) return
    const data = this.model()
    this.rows = data.rows
    this.tabs = data.tabs
    this.actions = data.actions
    this.index = Math.min(this.index, this.rows.length - 1)
    const title = data.title ? `<header><div><small>${data.subtitle}</small>
      <h1>${data.title}</h1></div>${['results','replayEnd'].includes(this.page) ? '' :
      '<button class="exit" data-cmd="back" aria-label="戻る">' + icon('close') + '</button>'}</header>` : ''
    const tabs = data.tabs ? '<nav class="tabs">' +
      data.tabs.map((t,i) => `<button data-tab="${i}" class="${this.tab === i ? 'selected' : ''}">${t}</button>`).join('') + '</nav>' : ''
    const choices = data.rows.map(({title, symbol, value, id}, i) => {
      const change = value ? `<span class="option"><i data-step="-1">${icon('left')}</i>
        <span>${value}</span><i data-step="1">${icon('right')}</i></span>` : ''
      const primary = i === 0 && this.page === 'home'
      const end = primary ? '<span class="enter">' + (this.app.pad ? 'A' : 'Enter') + '</span>'
        : value || this.actions ? '' : '<span class="next">' + icon('right') + '</span>'
      return `<button class="choice ${value ? 'has-option' : ''} ${primary ? 'primary' : ''}"
        data-row="${i}" data-id="${id}" tabindex="-1">
        <span class="choice-bg"></span>${symbol ? icon(symbol) : ''}
        <span class="choice-name">${title}</span>${change}${end}</button>`
    }).join('')
    const hint = data.hint ? '<div class="context"></div>' : ''
    this.root.innerHTML = `<section class="menu">${title}${tabs}${data.before || ''}
      <div class="choices ${data.actions ? 'actions' : ''}">${choices}</div>
      ${hint}${data.after || ''}</section>${data.extra || ''}<footer></footer>`
    this.course = this.page === 'training' ? new Course(this.app,this.root) : null
    this.controls()
    this.focus(this.index, false)
  }

  controls() {
    if (!this.visible) return
    const pad = this.app.pad, home = this.page === 'home'
    const move = this.actions ? '← →' : '↑ ↓'
    const hint = (keys, name) => '<span>' + keycap(keys) + name + '</span>'
    let text = hint(pad ? '十字' : move, '選択')
    if (this.tabs) text += hint(pad ? 'LB  RB' : 'Tab', 'ページ')
    text += hint(pad ? 'A' : 'Enter', '決定')
    if (home) {
      text += '<button data-cmd="demo">' + hint(pad ? 'X' : 'C', 'デモ') + '</button>'
    } else text += hint(pad ? 'B' : 'Esc', '戻る')
    const foot = this.root.querySelector('footer')
    if (foot) foot.innerHTML = text
    const enter = this.root.querySelector('.enter')
    if (enter) enter.textContent = pad ? 'A' : 'Enter'
  }

  focus(index, sound = true) {
    if (!this.visible || !this.rows.length) return
    const n = this.rows.length
    const target = (index + n) % n
    if (this.index !== target && sound) this.app.cue('cursor')
    this.index = target
    for (const btn of this.root.querySelectorAll('[data-row]')) {
      const selected = +btn.dataset.row === target
      btn.classList.toggle('selected', selected)
      btn.tabIndex = selected ? 0 : -1
    }
    const note = this.root.querySelector('.context')
    if (note) note.textContent = this.rows[target].hint
    this.course?.select(this.rows[target].id)
  }

  tabTo(target) {
    if (!this.tabs) return
    this.tab = (target + this.tabs.length) % this.tabs.length
    this.index = 0
    this.app.cue('cursor')
    this.draw()
  }

  activate(dir = 0) {
    const {id, value} = this.rows[this.index]
    if (value) this.app.adjust(id, dir || 1)
    else if (id === 'guideNext') this.tabTo(this.tab + 1)
    else this.app.action(id)
  }

  key(code) {
    if (!this.visible) return
    if (code === 'Escape') return this.app.action('back')
    if (code === 'KeyC' && this.page === 'home') return this.app.action('demo')
    if (code === 'Tab' || code === 'PageUp' || code === 'PageDown') {
      if (this.tabs) this.tabTo(this.tab + (code === 'PageUp' ? -1 : 1))
      else this.focus(this.index + 1)
      return
    }
    if (code === 'ArrowUp' || code === 'ArrowDown') {
      this.focus(this.index + (code === 'ArrowUp' ? -1 : 1))
    } else if (code === 'ArrowLeft' || code === 'ArrowRight') {
      const delta = code === 'ArrowLeft' ? -1 : 1
      if (this.rows[this.index]?.value) this.activate(delta)
      else if (this.page === 'home' && this.index === 0) this.app.adjust('mode', delta)
      else if (this.actions) this.focus(this.index + delta)
      else if (this.tabs) this.tabTo(this.tab + delta)
    } else if (code === 'Enter' || code === 'Space') this.activate()
  }
}
