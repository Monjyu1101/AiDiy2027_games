import {Match, MODES} from './sim/match.js'
import {Demo} from './sim/demo.js'
import {DRILLS, Practice, RUSH_SEED} from './sim/practice.js'
import {Recorder, Playback, MOMENTS} from './sim/replay.js'
import {saveBreak,restoreBreak} from './sim/resume.js'
import {DT} from './sim/physics.js'
import {loadImages} from './render/assets.js'
import {World} from './render/world.js'
import {Quality} from './render/quality.js'
import {PhotoRig} from './render/photo.js'
import {Menu} from './ui/menu.js'
import {Hud} from './ui/hud.js'
import {Sound} from './audio/sound.js'
import {optionPages} from './ui/pages.js'
import {Input} from './input.js'
import {Profile} from './profile.js'
import {clamp} from './math.js'

const full = () => window.desktop?.fullscreen()
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0]
const change = (arr, current, delta) => arr[(arr.indexOf(current) + arr.length + delta) % arr.length]

export class Game {
  constructor({test = false, demo = false} = {}) {
    this.test = test
    this.demo = demo
    this.page = 'boot'
    this.profile = new Profile()
    this.settings = this.profile.settings
    this.sound = new Sound(this.settings)
    this.table = this.settings.table
    this.match = new Match()
    this.ui = new Menu(this)
    this.input = new Input(this)
    this.inSession = false
    this.pad = false
    this.background = false
    this.accumulator = this.stamp = this.idle = 0
    this.stack = []
    this.needsPaint = false
  }

  async prepare(progress) {
    progress(.02,'台の絵柄を読み込み中…')
    const audio = this.sound.prepare().catch(error => {
      console.warn('サウンドの準備に失敗しました', error)
    })
    const images = await loadImages(f => progress(.02 + .41 * f))
    progress(.45,'立体コースを組み立て中…')
    await scheduler.yield()
    this.view = new World(document.getElementById('world'), images)
    this.quality = new Quality(this.view, this.settings.quality)
    this.hud = new Hud(this)
    progress(.73,'レールと照明を準備中…')
    this.resize()
    await scheduler.yield()
    this.view.prime()
    progress(.81,'表示を準備中…')
    this.hud.prime()
    progress(.88,'ボール視点を準備中…')
    await scheduler.yield()
    this.draw(0)
    progress(.96,'サウンドを準備中…')
    await audio
    addEventListener('resize', () => this.resize())
    addEventListener('pointermove', e => {
      if (e.movementX || e.movementY) this.activity()
    })
    if (this.demo) this.start(true,51)
    else this.home()
    if (!this.sound.enabled) this.notice('音源を読み込めなかったため、消音で起動しました。')
    progress(1)
  }

  resize() {
    this.quality.resize()
    this.hud?.resize()
    this.needsPaint = true
    if (this.test && this.view && this.page !== 'boot') this.draw(0)
  }

  cue(name) { this.sound?.cue(name) }
  unlock() {
    if (!this.background) this.sound?.unlock()
  }
  activity() {
    this.idle = 0
    document.body.classList.remove('clean')
  }
  usePad(value) {
    if (this.pad === value) return
    this.pad = value
    this.needsPaint = true
    if (this.page === 'guide') this.ui.draw()
    else this.ui.controls()
  }
  notice(message, duration = 2200) {
    const box = document.getElementById('notice')
    box.textContent = message
    clearTimeout(this.noteTimer)
    if (message) this.noteTimer = setTimeout(() => box.textContent = '', duration)
  }

  blur() {
    if (this.test) return
    this.background = true
    if (this.page === 'play') this.pause()
    if (this.page === 'replay') this.freezeReplay(true)
    this.sound?.background(true)
  }
  focus() {
    this.background = false
    this.sound?.background(false)
    this.stamp = 0
    this.activity()
  }

  show(page, index = 0, tab = 0) {
    this.input.release()
    this.page = page
    this.activity()
    this.accumulator = 0
    document.body.classList.remove('playing')
    this.ui.show(page, index, tab)
    this.hud?.controls()
    this.sound.scene(page, this.inSession, this.match?.mode)
    this.needsPaint = true
  }

  push(page, index = 0, tab = 0) {
    this.stack.push([this.page, this.ui.index, this.ui.tab])
    this.show(page, index, tab)
  }
  back() {
    if (this.page === 'training' && !this.stack.length) return this.resume()
    if (this.page === 'pause') return this.resume()
    if (this.page === 'results') return this.home()
    if (this.page === 'home') return this.confirm('quit')
    if (this.page === 'replayEnd') return this.endReplay()
    if (this.stack.length) this.show(...this.stack.pop())
    else this.home()
  }
  home() {
    this.inSession = false
    this.photo = null
    this.practice = this.returnPoint = this.lastMatch = null
    this.result = this.tape = this.player = this.recorder = this.playback = null
    this.stack = []
    this.notice('')
    this.show('home')
  }
  confirm(action) {
    this.pending = action
    this.push('confirm')
  }
  pause() {
    if (this.page !== 'play') return
    this.cue('back')
    this.show('pause')
  }

  openPhoto() {
    if (!['play','pause','replay','demo'].includes(this.page) || this.input.scrub) return
    this.draw(0)
    this.photo = new PhotoRig(this.view,this.match,this.settings.motion,this.table)
    this.photoBack = [this.page,this.ui.index,this.ui.tab]
    this.live('photo')
    this.draw(0)
  }

  photoKey(code) {
    if (code !== 'Escape' && code !== 'F2') {
      this.photo.command(code)
      return
    }
    const [page,index,tab] = this.photoBack
    this.photo = this.photoBack = null
    this.notice('')
    this.cue('back')
    // No unintentional shot or falling ball after closing the camera.
    if (page==='play' || page==='pause') this.show('pause',page==='pause'?index:0,tab)
    else {
      this.live(page)
      if (page==='replay') this.freezeReplay(true)
    }
    this.draw(0)
  }

  photoSettings() {
    const {motion,softer,dragon} = this.settings
    return {motion,softer,dragon,table:this.photo.table,photo:this.photo}
  }

  suspend() {
    if (this.page !== 'pause' && !(this.page === 'confirm' && this.pending === 'suspend')) return
    const mode = this.match.mode
    if (this.page === 'pause' && this.profile.slots[mode]) return this.confirm('suspend')
    const saved = saveBreak(this.recorder,this.match,this.table)
    if (!saved || !this.profile.storeBreak(mode,saved)) {
      if (this.page === 'confirm') this.back()
      return this.notice(saved ? '中断データを保存できませんでした' : 'この試合は保存できません')
    }
    this.home()
    this.notice('中断しました。「つづきから」で再開できます')
  }

  loadBreak() {
    const mode = this.settings.mode
    if (this.page !== 'home') return
    const state = restoreBreak(this.profile.slots[mode],mode)
    if (!state) return this.notice('中断データの内容を確認できませんでした')
    this.match = state.match
    this.match.slow = this.settings.slow
    this.recorder = state.recorder
    this.table = state.table
    this.hud.reset()
    this.view.reset()
    this.live('continue')
    this.draw(0)
  }

  continueKey(code) {
    // Let the player inspect either camera before committing to the restart.
    if (code === 'Escape') {
      this.cue('back')
      return this.home()
    }
    if (code !== 'Enter' && code !== 'Space') return
    if (!this.profile.storeBreak(this.match.mode,null)) {
      return this.notice('中断データを更新できません。Esc でタイトルへ戻れます')
    }
    this.cue('accept')
    this.resume()
  }

  live(page) {
    this.input.release()
    this.rearm = page === 'play' && this.match.charging
    this.ui.hide()
    this.inSession = true
    this.page = page
    this.activity()
    this.stamp = this.accumulator = 0
    this.notice('')
    this.quality.restart()
    document.body.classList.add('playing')
    this.hud?.controls()
    this.sound.scene(page, this.inSession, this.match?.mode)
    if (page === 'play' && this.practice?.waiting) this.sound.hold(true)
    this.needsPaint = true
  }

  resume() {
    this.stack = []
    this.live('play')
  }

  start(demo = false, gameSeed = seed(), drill = null) {
    this.stack = []
    this.returnPoint = this.lastMatch = null
    this.table = demo ? false : drill ? this.table : this.settings.table
    const opening = drill === 'rush' ? RUSH_SEED : gameSeed
    this.match = new Match({mode: demo ? 'arcade' : this.settings.mode, seed: opening, slow: this.settings.slow})
    this.practice = this.match.mode === 'practice' ? new Practice(drill || 'free') : null
    this.practice?.setup(this.match)
    this.playback = this.result = this.tape = null
    this.player = demo ? new Demo(gameSeed) : null
    this.recorder = demo || this.match.mode === 'practice' ? null : new Recorder(this.match)
    this.demoClock = 0
    this.autoCamera = demo
    this.view.reset()
    this.hud?.reset()
    this.live(demo ? 'demo' : 'play')
    this.draw(0)
  }

  training() {
    if (!this.practice) return
    if (this.practice.scene) return this.study()
    const index = DRILLS.indexOf(this.practice.id)
    if (this.page === 'play') this.show('training', index)
    else if (this.page === 'pause') this.push('training', index)
  }

  rewindPractice() {
    const restored = this.practice.rewind(this.match)
    if (!restored) return this.notice('ここが練習の開始位置です', 960)
    this.match = restored
    this.input.release()
    this.accumulator = this.stamp = 0
    this.rearm = false
    this.notice('')
    this.hud.reset()
    this.view.reset()
    this.sound?.hold(true)
    this.cue('view')
    this.draw(0)
  }

  beginPractice() {
    this.practice.waiting = false
    this.practice.rewound = 0
    this.accumulator = this.stamp = 0
    this.notice('')
    this.sound?.hold(false)
    this.cue('accept')
    this.needsPaint = true
  }

  finish() {
    if (this.page === 'demo') return this.home()
    if (this.page !== 'play') return
    this.tape = this.recorder?.close(this.match) || null
    this.result = this.profile.result(this.match, this.tape)
    this.show('results')
    this.cue(this.result.record ? 'record' : 'finish')
    if (!this.profile.saved) this.notice('記録を保存できませんでした')
    else if (!this.tape) this.notice('今回のプレイはリプレイの保存上限を超えました')
  }

  replay(tape, repeat = false) {
    if (!tape) return this.notice('リプレイのデータがありません')
    if (!repeat) {
      this.replayBack = [this.page, this.ui.index, this.ui.tab]
      this.lastMatch = this.match
      this.lastTable = this.table
      this.table = this.settings.table
    }
    this.recorder = this.practice = this.returnPoint = null
    this.playback = new Playback(tape)
    this.match = this.playback.match
    this.frozen = false
    this.speed = 1
    this.view.reset()
    this.hud?.reset()
    this.live('replay')
  }

  endReplay() {
    this.notice('')
    this.playback = null
    this.match = this.lastMatch
    this.table = this.lastTable
    this.inSession = this.replayBack[0] === 'results'
    this.view.reset()
    this.hud?.reset()
    this.show(...this.replayBack)
    this.lastMatch = null
  }

  study() {
    const point = this.returnPoint || {table:this.table,page:this.page,stack:this.stack,index:this.ui.index}
    if (this.page==='demo') {
      Object.assign(point,{player:this.player,match:this.match,autoCamera:this.autoCamera})
    }
    if (!this.playback && !point.player) return
    const branch = point.player ? point.player.study(point.match,this.settings.slow) :
      Practice.fromReplay(this.playback,this.settings.slow)
    if (!branch) return this.notice('練習できる場面がありません')
    this.returnPoint = point
    this.stack = []
    this.match = branch.match
    this.practice = branch.practice
    this.recorder = this.player = null
    this.view.reset()
    this.hud.reset()
    this.live('play')
    this.cue('view')
    this.draw(0)
  }

  returnToReplay() {
    const point = this.returnPoint
    if (!point || (!point.player && !this.playback)) return
    this.practice = this.returnPoint = null
    this.stack = point.stack
    this.match = point.match || this.playback.match
    this.table = point.table
    this.view.reset()
    this.hud.reset()
    if (point.page === 'demo') {
      this.autoCamera = point.autoCamera
      this.player = point.player
      this.live('demo')
    } else if (point.page === 'replayEnd') this.show('replayEnd',point.index)
    else {
      this.live('replay')
      this.freezeReplay(true)
    }
    this.draw(0)
  }

  freezeReplay(frozen) {
    this.frozen = frozen
    this.sound?.hold(frozen)
    this.needsPaint = true
  }

  nextDemo() {
    const next = this.player.next(this.match)
    if (!next) return this.notice('次の見せ場がありません',1100)
    this.sound?.hold(true)
    this.demoClock += next.skipped
    this.accumulator = this.stamp = 0
    this.hud.reset()
    this.view.reset()
    this.sound?.hold(false)
    this.cue('view')
    this.notice(next.name+' の直前',760)
    this.needsPaint = true
  }

  seekReplay(seconds) {
    if (this.page !== 'replay' || !Number.isFinite(seconds)) return
    this.notice('')
    if (!this.frozen) this.sound?.hold(true)
    this.match = this.playback.seek(this.playback.tickAt(seconds))
    this.accumulator = 0
    this.hud?.reset()
    this.view.reset()
    this.needsPaint = true
    if (!this.frozen) this.sound?.hold(false)
  }

  replayKey(code) {
    if (code === 'Escape') return this.endReplay()
    if (this.input.scrub) return
    if (code === 'KeyR' || code === 'PageDown') return this.study()
    if (code === 'Space' || code === 'Enter') return this.freezeReplay(!this.frozen)
    if (code === 'ReplaySpeed') this.speed = this.speed === 4 ? .5 : this.speed * 2
    if (code === 'ArrowUp' || code === 'ArrowDown') {
      this.speed = clamp(this.speed * (code === 'ArrowUp' ? 2 : .5), .5, 4)
    }
    if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'Home') {
      this.seekReplay(code === 'Home' ? 0 : this.playback.seconds() + (code === 'ArrowLeft' ? -5 : 5))
    }
    if (code === 'KeyC' || code === 'Tab') {
      const next = this.playback.nextMoment()
      if (!next) return this.notice('この記録には見せ場の目印がありません', 1450)
      this.seekReplay(next.time - .94)
      this.notice(MOMENTS[next.id] + ' の直前', 820)
    }
    this.needsPaint = true
  }

  action(id) {
    this.cue(id === 'back' ? 'back' : 'accept')
    if (this.page === 'training' && this.practice && DRILLS.includes(id)) {
      return this.start(false,seed(),id)
    }
    switch (id) {
      case 'back': return this.back()
      case 'load': return this.loadBreak()
      case 'suspend': return this.suspend()
      case 'start':
      case 'again': return this.start()
      case 'demo': return this.start(true, 51)
      case 'options':
      case 'guide': return this.push(id)
      case 'records': return this.push(id, 0, Number(this.settings.mode === 'time'))
      case 'resume': return this.resume()
      case 'photo': return this.openPhoto()
      case 'training': return this.training()
      case 'study': return this.study()
      case 'returnToReplay': return this.returnToReplay()
      case 'home': return this.page === 'results' ? this.home() : this.confirm(id)
      case 'retry':
      case 'quit': return this.confirm(id)
      case 'yes':
        if (this.pending === 'suspend') return this.suspend()
        if (this.pending === 'quit') return window.desktop?.quit()
        if (this.pending === 'retry') return this.start(false,seed(),this.practice?.id)
        return this.home()
      case 'fullscreen': return full()
      case 'preview':
        if (this.settings.mute || !this.settings.master || !this.settings.effects) return this.notice('効果音は消音中です')
        return this.sound.preview()
      case 'bestReplay':
      case 'lastReplay': return this.replay(this.profile.tape(this.ui.tab ? 'time' : 'arcade', id === 'bestReplay'))
      case 'review': return this.replay(this.tape)
      case 'repeat': return this.replay(this.playback.tape, true)
    }
  }

  adjust(id, dir) {
    const s = this.settings
    const keepMode = id === 'mode' && this.ui.rows[this.ui.index]?.id === 'mode'
    if (id === 'mode') s.mode = change(MODES, s.mode, dir)
    else {
      const def = optionPages.flat().find(o => o[0] === id)
      if (!def) return
      if (typeof s[id] === 'boolean') s[id] = !s[id]
      else if (Array.isArray(def[2])) s[id] = (s[id] + dir + def[2].length) % def[2].length
      else s[id] = clamp(s[id] + dir * 5, 0, 100)
    }
    if (id === 'quality') {
      this.quality.mode = s.quality
      this.quality.resize()
    }
    if (id === 'table') this.table = s.table
    if (id === 'slow') this.match.slow = s.slow
    this.sound?.apply()
    this.cue('cursor')
    this.profile.commit()
    this.ui.draw()
    if (keepMode) this.ui.focus(this.ui.rows.findIndex(row => row.id === 'mode'),false)
    this.needsPaint = true
  }

  key(code) {
    if (code === 'KeyM') {
      this.adjust('mute', 1)
      this.notice(this.settings.mute ? '消音' : 'サウンド オン', 1100)
      return
    }
    if (code === 'F12') {
      this.picture()
      return
    }
    if (this.page==='photo') return this.photoKey(code)
    if (code==='F2' || (code==='PageUp' && ['demo','replay'].includes(this.page))) return this.openPhoto()
    if (this.ui.visible) {
      if (code === 'KeyT' && this.page === 'training') return this.action('back')
      return this.ui.key(code)
    }
    if (code === 'KeyV') {
      this.table = !this.table
      this.autoCamera = false
      this.cue('view')
      this.needsPaint = true
      return
    }
    if (this.page === 'continue') return this.continueKey(code)
    if (this.page === 'play' && this.practice) {
      if (code === 'KeyT') return this.action('training')
      if (code === 'KeyR') return this.rewindPractice()
      if (this.practice.waiting && (code === 'Space' || code === 'Enter')) return this.beginPractice()
    }
    if (this.page === 'demo') {
      if (code==='KeyC' || code==='Tab') return this.nextDemo()
      if (code==='KeyR' || code==='PageDown') return this.study()
      if (['Enter', 'Space'].includes(code)) return this.start()
      this.home()
    } else if (this.page === 'replay') this.replayKey(code)
    else if (this.page === 'play' && (code === 'Escape' || code === 'KeyP')) this.pause()
  }

  async picture() {
    if (this.shooting) return
    this.shooting = true
    try {
      const blob = this.photo ? await this.view.snapshot(this.match,this.photoSettings()) : null
      const file = blob ? await window.desktop?.photograph(new Uint8Array(await blob.arrayBuffer()))
        : await window.desktop?.picture()
      if (file && blob) this.cue('accept')
      if (file) return this.notice('ピクチャの「ピンボーラー」に保存しました')
    } catch {} finally {
      this.shooting = false
    }
    this.notice('スクリーンショットを保存できませんでした')
  }

  simulate(bits) {
    if (this.page === 'replay') this.playback.advance()
    else {
      this.recorder?.record(this.match, bits)
      this.practice?.record(this.match, bits)
      this.match.step(bits)
      if (this.practice?.setup(this.match)) {
        this.input.release()
        this.view.reset()
        this.hud.reset()
        this.accumulator = 0
        this.sound?.hold(true)
      }
    }
    const m = this.match
    this.view.effects.track(m)
    for (const event of m.events) {
      this.view.hit(event)
      this.hud?.event(event)
      this.sound?.event(event, this.view.director, this.match)
      if (this.page === 'play') {
        if (event.type === 'bumper' || event.type === 'strike' || event.type === 'nudge') this.input.vibrate(.52)
        if (event.type === 'boost' || event.type === 'jackpot' || event.type === 'ring') this.input.vibrate(1)
      }
    }
  }

  draw(dt) {
    if (this.photo) {
      this.view.draw(this.match,0,this.photoSettings())
      this.hud.paint(0)
    } else if (this.inSession || this.page === 'boot') {
      const {motion, softer, hints, dragon} = this.settings
      const guide = hints ? this.hud.guide.update(this.match) : null
      const controls = this.page === 'replay' || this.page === 'demo'
      this.view.draw(this.match, dt, {motion, softer, table: this.table, guide, dragon, controls})
      this.hud?.paint(dt)
    } else this.hud?.clear()
    this.needsPaint = false
  }

  frame(dt) {
    if (this.photo) {
      this.input.framePhoto(dt)
      if (this.photo.dirty || this.needsPaint) this.draw(0)
      return
    }
    // A pause, focus loss or gamepad disconnect releases all physical inputs.
    // Keep the spring where it was until the next deliberate launch press.
    if (this.ui.visible || this.page === 'continue' || this.rearm || this.practice?.waiting || (this.page === 'replay' && this.frozen)) {
      if (this.ui.visible) this.ui.course?.update(dt)
      if (this.needsPaint) this.draw(0)
      return
    }
    const replay = this.page === 'replay'
    if (this.page === 'demo') {
      this.demoClock += dt
      if (this.autoCamera) {
        const m = this.match
        const first = this.demoClock < 5.45
        const onRail = m.ball.ride && m.ball.ride.d < 47
        // Show the first full return and hit from the ball. Pull back for
        // multi-ball, stay aboard through the summit of a rail, then hold the
        // shot for a moment after exiting. Manual V takes over permanently.
        if (first || onRail) this.followUntil = this.demoClock + (first ? 0 : 1.94)
        this.table = this.demoClock > this.followUntil &&
          (m.rush || this.demoClock % 18 < 12.2 || this.demoClock % 18 > 16.4)
      }
    }
    this.accumulator += dt * (replay ? this.speed : 1)
    const m = this.match
    while (this.accumulator >= DT / m.rate && m.phase !== 'over') {
      this.accumulator -= DT / m.rate
      this.simulate(replay ? 0 : this.player ? this.player.read(m) : this.input.sample())
      if (replay && this.playback.finished) break
    }
    this.sound?.update(m, this.view.director, dt)
    this.draw(dt)
    if (replay && this.playback.finished) {
      this.show('replayEnd')
      if (!this.playback.accurate) this.notice('記録と再生結果が一致しません')
    } else if (m.phase === 'over') this.finish()
  }

  animate(t) {
    const elapsed = (t - (this.stamp || t)) * .001
    this.stamp = t
    if (this.background || this.page === 'boot') return
    this.input.poll(t)
    const dt = clamp(elapsed, 0, .112)
    this.idle += dt
    if (this.idle > 2.6 && !this.ui.visible && (!this.photo || this.photo.hidden)) document.body.classList.add('clean')
    if (!this.ui.visible && !this.photo && this.page !== 'continue' && !this.practice?.waiting && !(this.page === 'replay' && this.frozen)) this.quality.sample(elapsed)
    this.frame(dt)
  }
}
