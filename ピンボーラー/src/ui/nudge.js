import {NUDGE_DELAY} from '../sim/match.js'
import {INK, WHITE, GOLD, FROST, PANEL, LINE, NUM, cap, label, panel, poly} from './draw.js'

const switches = ['KeyQ','KeyW','KeyE']
const names = ['左へ','奥へ','右へ']
const labels = ['Q','W','E']
const symbols = ['←','↑','→']

// The moving silver ball enters the lower centre of the ball view. Keep
// emergency cues clear of that area and of the score banners at the top.
export const escapeY = (table,h) => table ? h-60 : Math.round(h*.269)

export function nudgeGuide(app) {
  const m = app.match
  if (app.page!=='play' || m.phase!=='live' || app.practice?.waiting || !app.settings.hints) return 0
  if (m.nudgeWait) return 1
  if (!m.canNudge || m.canBoost) return 0
  return app.hud.guide.nudge ? 3 : 2
}

export function nudgeButtons(btn,w,h,state,table) {
  if (state<2) return
  for (let i=0;i<3;i++) btn(switches[i],'台ゆらし　'+names[i],19+i*62,244,62,46)
  if (state!==3) return
  const y = escapeY(table,h)
  btn('KeyQ','左にずらす',w*.5-121,y-24,121,48)
  btn('KeyE','右にずらす',w*.5,y-24,121,48)
}

export function drawNudge(c,app,w,h,state) {
  if (!state) return
  const pad = app.pad, m = app.match
  const x = 19, y = 244, width = 190
  panel(c,x,y,width,46,PANEL,state===3 ? GOLD : LINE,9)
  if (state===1) {
    const wait = m.nudgeWait
    label(c,'台ゆらし',x+14,y+19,15,FROST)
    label(c,wait<.1?'0.1':wait.toFixed(1),x+172,y+20,17,WHITE,'right',52,NUM)
    const length = (width-26)*(1-wait/NUDGE_DELAY)
    poly(c,[x+13,y+35,x+width-13,y+35],'#25517c',4)
    poly(c,[x+13,y+35,x+13+length,y+35],GOLD,4)
    return
  }
  for (let i=0;i<3;i++) {
    const mid = x+33+i*62
    cap(c,pad?'R':labels[i],mid-9,y+23,26,22,INK,FROST)
    label(c,symbols[i],mid+17,y+24,17,WHITE,'center',21)
  }
  if (state!==3) return
  const mid = w*.5, yy = escapeY(app.table,h)
  panel(c,mid-121,yy-24,242,48,GOLD,WHITE,10)
  cap(c,pad?'R←':'Q',mid-92,yy,39,25,GOLD,INK)
  label(c,'台をゆらせ！',mid,yy,18,INK,'center',135)
  cap(c,pad?'R→':'E',mid+92,yy,39,25,GOLD,INK)
}
