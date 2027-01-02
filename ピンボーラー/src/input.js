import {LEFT, RIGHT, FIRE, FOCUS, NUDGE_L, NUDGE_R, NUDGE_UP} from './sim/match.js'

const active = {
  ArrowLeft: LEFT, ShiftLeft: LEFT, KeyA: LEFT, KeyZ: LEFT,
  ArrowRight: RIGHT, ShiftRight: RIGHT, KeyD: RIGHT, Slash: RIGHT,
  Space: FIRE, ArrowDown: FIRE, KeyC: FOCUS, Tab: FOCUS,
  KeyQ:NUDGE_L, KeyW:NUDGE_UP, ArrowUp:NUDGE_UP, KeyE:NUDGE_R
}
const navigation = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'])
const padGame = {
  0: 'Space', 1: 'Escape', 2: 'KeyC', 3: 'KeyV', 4: 'ArrowLeft', 5: 'ArrowRight',
  6: 'ArrowLeft', 7: 'ArrowRight', 8: 'KeyM', 9: 'Escape',
  12: 'KeyT', 13: 'KeyR', 14: 'ArrowLeft', 15: 'ArrowRight',
  100: 'KeyQ', 101:'KeyW', 102:'KeyE'
}
const padMenu = {
  0: 'Enter', 1: 'Escape', 2: 'KeyC', 3: 'KeyV', 4: 'PageUp', 5: 'PageDown',
  9: 'Enter', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight'
}
const padPhoto = {
  0:'F12', 1:'Escape', 2:'KeyC', 3:'KeyV', 4:'KeyR', 5:'KeyH',
  6:'Minus', 7:'Equal', 9:'Escape', 12:'ArrowUp', 13:'ArrowDown', 14:'ArrowLeft', 15:'ArrowRight'
}
const lensKeys = new Set([...navigation,'Equal','Minus','NumpadAdd','NumpadSubtract'])
const axis = v => Math.abs(v)>.18 ? Math.sign(v)*(Math.abs(v)-.18)/.82 : 0

export function physicalSwitch(code, swapped) {
  const bit = active[code] || 0
  if (!swapped) return bit
  if (bit === LEFT || bit === RIGHT) return bit === LEFT ? RIGHT : LEFT
  if (bit === NUDGE_L || bit === NUDGE_R) return bit === NUDGE_L ? NUDGE_R : NUDGE_L
  return bit
}

// A quick tap can be shorter than a single rendered frame. With assistance
// the coil completes its current upstroke even in slow motion. Holding the
// switch longer still works normally. Replays log the resulting switch bits.
export function completeStroke(bats, bits, previous) {
  const started = (bits | previous) & (LEFT | RIGHT)
  if (!started) return 0
  return started & ((bats[0].stroke < 1 ? LEFT : 0) | (bats[1].stroke < 1 ? RIGHT : 0))
}

// One entry per physical device/key. The switch is fixed at press time so
// changing cameras while holding a flipper cannot trigger the other one.
export class Input {
  constructor(app) {
    this.app = app
    this.down = new Map()
    this.latches = new Map()
    this.keys = new Set()
    this.photoKeys = new Set()
    this.taps = 0
    this.padButtons = new Set()
    this.blocked = false
    this.pad = null
    this.repeat = null
    this.lastBuzz = 0
    this.held = this.stroke = 0
    addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return
      const code = e.code === 'NumpadEnter' ? 'Enter' : e.code
      if (active[code] || navigation.has(code) || ['Enter','Escape','F2','F12','Tab','PageUp','PageDown'].includes(code)) {
        e.preventDefault()
      }
      if (e.repeat || this.keys.has(e.code)) {
        if (app.ui.visible && navigation.has(code)) app.key(code)
        return
      }
      this.keys.add(e.code)
      this.press('k' + e.code, code, false)
    })
    addEventListener('keyup', e => {
      this.keys.delete(e.code)
      this.photoKeys.delete(e.code)
      this.lift('k' + e.code)
    })
    addEventListener('contextmenu', e => e.preventDefault())
    addEventListener('blur', () => {
      this.release()
      this.keys.clear()
      app.blur()
    })
    addEventListener('focus', () => app.focus())
    addEventListener('pointerdown', e => this.pointerDown(e))
    addEventListener('pointerup', e => this.releasePointer(e))
    addEventListener('pointercancel', e => this.releasePointer(e))
    addEventListener('wheel', e => {
      if (!app.photo || !e.deltaY) return
      e.preventDefault()
      const ticks = e.deltaMode ? Math.sign(e.deltaY) : Math.min(3,Math.abs(e.deltaY)/100)*Math.sign(e.deltaY)
      app.photo.zoom(-ticks)
      app.activity()
    }, {passive:false})
    // Only the first and last button generate pointerdown and pointerup.
    // Intermediate transitions are pointermove, even for a stationary mouse.
    addEventListener('pointermove', e => {
      if (app.photo && this.pan?.id === e.pointerId) {
        const dx = e.clientX-this.pan.x, dy = e.clientY-this.pan.y
        const scale = 2.68/(innerHeight*app.photo.current.zoom)
        this.pan.drag += Math.abs(dx)+Math.abs(dy)
        this.pan.x = e.clientX
        this.pan.y = e.clientY
        app.photo.turn(dx*scale,dy*scale)
        return
      }
      if (this.scrub?.id === e.pointerId) {
        this.drag(e.clientX)
        return
      }
      if (e.pointerType !== 'mouse' || e.button < 0 || e.button > 2) return
      const mask = [1, 4, 2][e.button]
      if (!(e.buttons & mask)) this.lift('m' + e.button)
      else if (app.page === 'play' && !e.target.closest('button')) {
        const code = app.match.phase === 'ready' || app.practice?.waiting || e.button === 1 ? 'Space'
          : e.button === 0 ? 'ArrowLeft' : 'ArrowRight'
        this.press('m' + e.button, code, false)
      }
    })
  }

  pointerDown(e) {
    const app = this.app
    if (e.pointerType === 'mouse' && e.button > 2) return
    app.unlock()
    app.usePad(false)
    const control = e.target.closest('[data-key]')
    let code = control?.dataset.key
    if (app.photo && !code) {
      if (this.pan) return
      this.pan = {id:e.pointerId,x:e.clientX,y:e.clientY,drag:0}
      e.preventDefault()
      e.target.setPointerCapture(e.pointerId)
      app.activity()
      return
    }
    if (!code && !e.target.closest('button')) {
      if (app.page === 'demo') code = 'Escape'
      if (app.page === 'play') {
        const ready = app.match.phase === 'ready' || app.practice?.waiting
        if (e.pointerType === 'mouse') {
          code = ready || e.button === 1 ? 'Space' : e.button === 2 ? 'ArrowRight' : 'ArrowLeft'
        } else {
          const u = e.clientX / innerWidth
          code = ready || (Math.abs(u - .5) < .112 && e.clientY > innerHeight * .68)
            ? 'Space' : u < .5 ? 'ArrowLeft' : 'ArrowRight'
        }
      }
    }
    app.activity()
    if (!code) return
    e.preventDefault()
    e.target.setPointerCapture(e.pointerId)
    if (code === 'ReplaySeek' && app.page === 'replay' && !this.scrub) {
      const {left,width} = control.getBoundingClientRect()
      this.scrub = {id:e.pointerId, left, width, frozen:app.frozen}
      app.freezeReplay(true)
      this.drag(e.clientX)
      return
    }
    this.press(e.pointerType === 'mouse' ? 'm' + e.button : 'p' + e.pointerId, code, false)
  }

  drag(x) {
    const {left, width} = this.scrub
    this.app.seekReplay((x - left) / width * this.app.playback.duration)
  }

  releasePointer(e) {
    if (this.pan?.id===e.pointerId) {
      if (e.type==='pointerup' && this.pan.drag<4 && this.app.photo?.hidden) this.app.photo.command('KeyH')
      this.pan = null
    }
    if (this.scrub?.id === e.pointerId) {
      if (e.type === 'pointerup') this.drag(e.clientX)
      this.app.freezeReplay(this.scrub.frozen)
      this.scrub = null
    }
    this.lift('p' + e.pointerId)
    if (e.pointerType === 'mouse') {
      for (let j = 0; j < 3; j++) this.lift('m' + j)
    }
  }

  get swapped() {
    const {table, settings, view} = this.app
    return !table && settings.follow && view.director.reversed
  }

  press(source, code, pad) {
    const {app} = this
    app.activity()
    app.usePad(pad)
    app.unlock()
    if (app.photo && source.startsWith('k') && lensKeys.has(code)) this.photoKeys.add(code)
    if (app.page === 'play' && active[code]) {
      const swapped = this.swapped
      const bit = physicalSwitch(code, swapped)
      const flipper = bit === LEFT || bit === RIGHT
      if (app.practice?.waiting && !flipper) {
        if (bit === FIRE) app.beginPractice()
        return
      }
      if (bit === FIRE) app.rearm = false
      this.down.set(source, bit)
      if (flipper) this.latches.set(source, swapped)
      if (!app.practice?.waiting) this.taps |= bit
    } else app.key(code)
  }

  lift(source) {
    this.down.delete(source)
    this.latches.delete(source)
  }

  fixed(bit) {
    const swapped = this.swapped
    for (const [source,value] of this.down) {
      if (value === bit && this.latches.get(source) !== swapped) return true
    }
    return false
  }

  sample() {
    let bits = this.taps
    this.taps = 0
    for (const b of this.down.values()) bits |= b
    const m = this.app.match
    this.stroke = m.phase === 'live' && this.app.settings.stroke ? completeStroke(m.bats,bits,this.stroke) : 0
    this.held = bits | this.stroke
    return this.held
  }

  release() {
    this.down.clear()
    this.latches.clear()
    this.photoKeys.clear()
    this.pan = null
    this.scrub = null
    this.taps = this.held = this.stroke = 0
    this.padButtons.clear()
    this.blocked = true
    this.repeat = null
  }

  poll(now) {
    const {app} = this
    const pads = navigator.getGamepads?.()
    const pad = pads && [...pads].find(p => p?.connected && p.mapping === 'standard')
    if (!pad) {
      if (this.pad) {
        this.pad = null
        for (const k of this.padButtons) this.lift('b' + k)
        this.padButtons.clear()
        if (app.pad && app.page === 'play') {
          app.pause()
          app.notice('ゲームパッドの接続が切れました')
        }
        app.usePad(false)
      }
      return
    }
    this.pad = pad
    const held = new Set()
    for (const [i, button] of pad.buttons.entries()) {
      if (button.pressed || button.value > .46) held.add(i)
    }
    if (app.ui.visible) {
      if (pad.axes[0] < -.61) held.add(14)
      if (pad.axes[0] > .61) held.add(15)
      if (pad.axes[1] < -.61) held.add(12)
      if (pad.axes[1] > .61) held.add(13)
    }
    if (app.page === 'play') {
      if (pad.axes[2]<-.68) held.add(100)
      if (pad.axes[3]<-.68) held.add(101)
      if (pad.axes[2]>.68) held.add(102)
    }
    if (this.blocked) {
      if (!held.size) this.blocked = false
      return
    }
    const menu = app.page !== 'play'
    const map = app.photo ? padPhoto : menu ? padMenu : padGame
    for (const k of this.padButtons) if (!held.has(k)) this.lift('b' + k)
    for (const k of held) {
      const code = map[k]
      if (!code) continue
      const fresh = !this.padButtons.has(k)
      const repeating = menu && !app.photo && navigation.has(code) && this.repeat === k && now > this.repeatAt
      if (fresh || repeating) {
        this.press('b' + k, code, true)
        this.repeat = k
        this.repeatAt = now + (fresh ? 362 : 135)
        if (this.blocked) return
      }
    }
    this.padButtons = held
  }

  framePhoto(dt) {
    if (!dt) return
    const photo = this.app.photo
    const pad = this.blocked ? null : this.pad
    const held = (id,k) => this.photoKeys.has(id) || this.padButtons.has(k) ? 1 : 0
    const dx = held('ArrowRight',15)-held('ArrowLeft',14)+axis(pad?.axes[0])+axis(pad?.axes[2])
    const dy = held('ArrowDown',13)-held('ArrowUp',12)+axis(pad?.axes[1])+axis(pad?.axes[3])
    const zoom = held('Equal',7)-held('Minus',6)+held('NumpadAdd')-held('NumpadSubtract')
    const k = dt*1.83/photo.current.zoom
    if (dx || dy) photo.turn(dx*k,dy*k)
    if (zoom) photo.zoom(zoom*dt*8)
  }

  vibrate(level) {
    if (!this.app.pad || !this.app.settings.vibration) return
    const unit = this.pad?.vibrationActuator
    const t = performance.now()
    if (!unit || !unit.playEffect || t - this.lastBuzz < 90) return
    this.lastBuzz = t
    unit.playEffect('dual-rumble', {
      duration: 45 + 54 * level, strongMagnitude: level * .44, weakMagnitude: level * .72
    })?.catch(() => {})
  }
}
