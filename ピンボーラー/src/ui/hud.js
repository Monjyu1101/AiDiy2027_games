import {Vector3} from '../three.js'
import {clock, digits, randomStream, saturate, smooth, TAU} from '../math.js'
import {BOOST_COST, SKILL_BANDS, STOCK} from '../sim/match.js'
import {HZ} from '../sim/physics.js'
import {Guide} from '../sim/guide.js'
import {BoostAim} from '../sim/aim.js'
import {aimLine} from './aim.js'
import {Radar} from './radar.js'
import {addImpact, impactSide, impacts, tableScores} from './impacts.js'
import {practiceBar,practiceY} from './training.js'
import {paintPhoto,photoButtons} from './photo.js'
import {escapeY,nudgeGuide,nudgeButtons,drawNudge} from './nudge.js'
import {gateCue, gateBox} from './gate.js'
import {cap, CORES, disk, FROST, GOLD, INK, JP, label, LINE, NUM, outlined, panel, PANEL, PEACH, pip, poly, WHITE} from './draw.js'

const spot = new Vector3()
const padNum = (n, width = 2) => String(n).padStart(width, '0')
const full = b => b >= BOOST_COST
const azure = '#b8eaff'
const mint = '#56ffcb'
const fade = (t, d) => smooth(0, .072, t) * smooth(d, d - .255, t)
const heading = (c, t, x, y, col) => label(c, t, x, y, 15, col, 'left', 180, NUM, '850')

function score(c, m, compact) {
  const width = compact ? 191 : 230
  c.save()
  c.translate(19, 19)
  panel(c, 0, 0, width, 103)
  poly(c, [11, 0, width + 1, 0, width - 4, 3, 8, 3], FROST)
  for (let i = 0; i < 3; i++) {
    const j = 14 + i * 6
    poly(c, [j, 25, j + 5, 13, j + 9, 13, j + 4, 25], i < 2 ? FROST : '#2193ed')
  }
  heading(c, 'SCORE', 40, 20, FROST)
  const mult = m.level * (m.rush ? 2 : 1)
  label(c, '×' + mult, width - 15, 20, 22, GOLD, 'right', 45, NUM, 'italic 900')
  const n = digits(m.score)
  label(c, n, 14, 53, 39, WHITE, 'left', width - 26, NUM, 'italic 900')
  poly(c, [14, 74, width - 15, 74], '#2d4c73', 1)
  if (m.mode === 'time') {
    heading(c, 'TIME', 15, 89, azure)
    label(c, clock(m.remaining), width - 16, 89, 20, m.remaining <= 15 ? PEACH : WHITE, 'right', 100, NUM, '840')
  } else {
    heading(c, m.mode === 'arcade' ? 'BALL  ' + padNum(m.number) + ' / ' + padNum(STOCK) : 'PRACTICE', 16, 89, azure)
    if (m.mode === 'practice') label(c, '練習', width - 14, 88, 15, WHITE, 'right')
    else for (let i = 0; i < STOCK; i++) {
      const col = m.number > i + 1 ? '#2a4269' : m.number === i + 1 ? GOLD : WHITE
      disk(c, width - 56 + i * 17, 88, 5, col)
    }
  }
  c.restore()
}

function objectives(c, m, compact, t) {
  c.save()
  c.translate(19, 132)
  const w = compact ? 191 : 230
  panel(c, 0, 0, w, 54, PANEL, m.rush ? GOLD : LINE, 8)
  for (let i = 0; i < 3; i++) {
    const x = 20 + i * 23
    pip(c, x, 26.5, 8.13, CORES[i], m.lamps & (1 << i))
    if (m.rush) disk(c, x, 26.5, 9 + Math.sin(t * 5), GOLD, .74)
  }
  const lit = (m.lamps & 1) + ((m.lamps >> 1) & 1) + ((m.lamps >> 2) & 1)
  label(c, m.rush ? '龍星ラッシュ ×2' : 'バンパー点灯', 82, 17, 14.5, m.rush ? GOLD : WHITE, 'left', w - 92)
  label(c, m.rush ? 'レールで大当たり' : 'あと' + (3 - lit) + '色でラッシュ', 82, 36.5, 13.3, m.rush ? WHITE : azure, 'left', w - 92)
  if (m.combo > 1) {
    const left = saturate((m.chainUntil - m.tick) / (HZ * 2.6))
    panel(c, 0, 64, 136, 35, PANEL, null, 8)
    label(c, m.combo + ' COMBO', 67, 81, 21, GOLD, 'center', 121, NUM, 'italic 900')
    poly(c, [0, 98, 128 * left, 98], PEACH, 3)
  }
  c.restore()
}

function cameraControls(c, app, w) {
  const playing = app.page === 'play'
  const x = w - 19 - (playing ? 203 : 153)
  panel(c, x, 19, 153, 41, PANEL, LINE, 8)
  cap(c, app.pad ? 'Y' : 'V', x + 24, 39, 25, 22, INK, FROST)
  label(c, app.table ? '通常視点' : 'ボール視点', x + 91, 39, 16, WHITE, 'center', 98)
  if (playing) {
    panel(c, w - 61, 19, 42, 41, PANEL, LINE, 8)
    for (const n of [-1, 1]) {
      c.fillStyle = WHITE
      c.fillRect(w - 42 + n * 4.1, 31.5, 4.3, 16.4)
    }
  }
  if (app.settings.mute) {
    label(c, 'MUTE', w - 23, app.page === 'replay' || app.page==='demo' ? 167 : app.practice ? 123 : 80, 15, '#94d5ff', 'right', 80, NUM, '830')
  }
}

function boost(c, m, x, y, pad, width, playing, aim) {
  const ready = full(m.energy)
  const color = ready ? GOLD : FROST
  panel(c, x, y, width, 57, PANEL, ready ? '#dfa841' : LINE)
  if (playing) cap(c, pad ? 'A' : 'Space', x + 41, y + 21, 57, 22, ready && m.canBoost ? GOLD : INK, ready && m.canBoost ? INK : WHITE)
  else label(c, m.energy + ' / 5', x + 13, y + 22, 16, azure, 'left', 61, NUM)
  const clear = aim?.rail >= 0
  const title = clear ? aim.rail ? 'らせんへ' : 'ループへ' :
    ready ? 'ブースト' : playing ? '充電中　' + m.energy + '/5' : '充電中'
  label(c, title, x + 81, y + 21, 16.5, clear ? aim.rail ? PEACH : FROST : color, 'left', width - 89)
  const span = (width - 27) / BOOST_COST
  for (let i = 0; i < BOOST_COST; i++) {
    const dx = x + 12 + i * span
    poly(c, [dx, y + 46, dx + 4.2, y + 37, dx + span, y + 37, dx + span - 4.2, y + 46],
      i < m.energy ? color : '#26365b')
  }
  if (m.protection > 0) {
    panel(c, x, y - 33, 151, 27, PANEL, '#3f897d', 6)
    label(c, 'BALL SAVE  ' + m.protection.toFixed(1), x + 12, y - 18, 16, mint, 'left', 130, NUM, '840')
  }
}

function launch(c, app, x, y) {
  const {pad, match: m, table, rearm, settings: {hints}} = app
  const playing = app.page === 'play'
  const p = m.power, hot = p === 1
  const width = table ? 196 : 380
  const aim = hints && m.aimed && !rearm && playing
  const col = hot ? GOLD : aim ? mint : FROST
  c.save()
  c.translate(x, y)
  panel(c, 0, 0, width, 96, 'rgba(4,10,34,.91)', hot || aim ? col : LINE)
  if (!playing) {
    label(c, 'POWER   ' + Math.round(p * 100) + '%', width * .5, 26, 22, col, 'center', width - 20, NUM)
  } else if (hot && !rearm) {
    label(c, '離して発射！', width * .5, 25, 23, GOLD, 'center', width - 20, JP, '950')
  } else {
    cap(c, pad ? 'A' : 'Space', table ? 44 : 63, 26, table ? 55 : 74, table ? 24 : 27, col, INK)
    const text = rearm ? (table ? '押して再開' : 'もう一度押して、離すと発射') :
      m.charging ? '離して発射' : table ? 'ためて離す' : '長押しして、離すと発射'
    label(c, text, table ? 80 : 116, 25, table ? 16 : 20.2, WHITE, 'left', width - (table ? 89 : 125))
  }
  const length = (width - 29) / 20
  for (let i = 0; i < 20; i++) {
    const x = 13 + length * i
    poly(c, [x, 63, x + 4, 48, x + length + 1, 48, x + length - 3, 63],
      i < p * 20 ? i < 14 ? FROST : i < 19 ? GOLD : PEACH : i < 14 ? '#1a3a63' : '#594229')
  }
  if (hints && playing && !hot) {
    const [lo, hi] = SKILL_BANDS[m.skill]
    const x1 = 15 + lo * length * 20, x2 = 15 + hi * length * 20
    poly(c,[x1,66,x1 + 5,45,x2 + 5,45,x2,66],aim ? mint : '#4dffbb53')
    poly(c,[x1,66,x1 + 5,45,x2 + 5,45,x2,66,x1,66],mint,2)
    const x = 15 + p * length * 20
    poly(c,[x - 3.7,65,x + 2,46,x + 5,46,x,65],aim ? INK : WHITE)
  }
  const str = hot ? 'スパイラル突入' : !playing ? '発射準備' : !hints ? 'POWER  ' + Math.round(p * 100) + '%'
    : aim ? 'スキルショット！' : table ? '緑で加点　満タンでらせんへ' : '緑でボーナス　・　満タンでらせんへ'
  label(c, str, width / 2, 80, table ? 13.7 : 15, hot || aim ? col : azure, 'center', width - 20)
  c.restore()
}

function focusKey(c, m, w, y, pad) {
  if (m.balls.length < 2) return
  panel(c, w - 195, y, 176, 36, PANEL, GOLD, 9)
  cap(c, pad ? 'X' : 'C', w - 169, y + 18, 24, 21)
  const current = m.balls.indexOf(m.ball) + 1
  label(c, '球を切替   ' + current + '/' + m.balls.length, w - 147, y + 18, 15, GOLD)
}

const radarX = w => w - 134

function flipperGuide(c, app, w, h) {
  const m = app.match, focus = m.ball
  if (!app.settings.hints || m.phase !== 'live' || !focus) return
  const swap = app.input.swapped
  const first = m.number === 1 && m.stats.strikes === 0 && !focus.ride && focus.life < HZ * 7
  const {sides, rescue} = app.hud.guide
  if (rescue && app.page === 'play') {
    const y = escapeY(app.table,h)
    panel(c, w / 2 - 104, y - 24, 208, 48, GOLD, WHITE, 10)
    cap(c, app.pad ? 'A' : 'Space', w / 2 - 58, y - 1, 59, 26, INK, GOLD)
    label(c, 'で脱出！', w / 2 + 33, y, 20, INK, 'center', 103)
  }
  for (const [i, f] of m.bats.entries()) {
    const {urgency, now} = sides[i]
    const left = swap ? f.side > 0 : f.side < 0
    const main = f.side < 0 ? FROST : PEACH
    const latched = f.held && app.page === 'play' && app.input.fixed(1 << i)
    const name = latched ? 'HOLD' : app.pad ? (left ? 'LB' : 'RB') : (left ? '←' : '→')
    // The map stays in table coordinates even when the main view turns around.
    if (!app.table && app.settings.radar && app.page === 'play') {
      cap(c, name, radarX(w) + f.side * 25, h - 27, latched ? 46 : 36, 22,
        f.held ? main : INK, f.held ? INK : main)
    }
    if (!(first || urgency > 0 || f.held)) continue
    const s = app.view.director.reversed ? -f.side : f.side
    const offset = Math.max(w*.181, m.balls.length>1 ? 52+224*Math.min(1,w/1230) : 0)
    const x = app.table ? s < 0 ? Math.max(83, w * .5 - 397) : Math.min(w - 83, w * .5 + 397) :
      w / 2 + s * offset
    const y = app.table ? h - 159 : app.page === 'play' ? h - 64 : h - 101
    c.save()
    c.globalAlpha = f.held ? 1 : Math.max(urgency, first ? .83 : 0)
    const bg = now ? GOLD : f.held ? main : PANEL
    const col = now || f.held ? INK : WHITE
    panel(c, x - 50, y - 23, 100, 46, bg, now ? WHITE : main, 10)
    cap(c,name,x,y-1,latched?69:48,29,bg,col)
    if (!app.table) {
      c.lineWidth = 3
      poly(c, [x - 34, y + 18, x + 34, y + 18], col === WHITE ? main : col, 2.6)
    }
    if (now && !f.held) outlined(c, '今だ！', x, y - 40, 21, GOLD, 112)
    c.restore()
  }
}

function banner(event) {
  const {type, id, points} = event
  switch (type) {
    case 'rush': return ['龍星ラッシュ', 'マルチボール  ×  3', GOLD, 2.32, 3]
    case 'jackpot': return ['JACKPOT', '+' + digits(points), GOLD, 1.92, 3]
    case 'boost': return ['BOOST', '', FROST, .74, 1]
    case 'skill': return ['SKILL SHOT', '+' + digits(points), GOLD, 1.28, 2]
    case 'bank': return ['ブースト満タン', '+' + digits(points), FROST, 1.59, 2]
    case 'level': return ['基本倍率 ×' + id, '+' + digits(points), FROST, 1.38, 2]
    case 'save': return ['BALL SAVE', '自動で再発射', mint, .94, 5]
    case 'drain': return ['BALL OUT', '', PEACH, 1.35, 5]
    case 'unstick': return ['再始動', '', FROST, .75, 2]
    case 'rail': return [id ? 'SPIRAL' : 'LOOP', points ? '+' + digits(points) : '', id ? GOLD : FROST, .91, 1]
    case 'charged': return ['ブースト回復', '', GOLD, 1.08, 1]
    case 'focus': return ['視点を移動', '', FROST, .86, 1]
  }
}

const barWidth = 532
const replayButtons = [
  ['Space', '再生・停止', 0, 78], ['ArrowLeft', '5秒戻る', 78, 61],
  ['ArrowRight', '5秒進む', 139, 61], ['ReplaySpeed', '再生速度', 200, 71],
  ['KeyC', '次の見せ場', 271, 86], ['Escape', '戻る', 459, 73],
  ['ReplaySeek', '再生位置', 14, barWidth - 28, 32, 23]
]

const continueY = (app,h) => !app.table && app.view.director.danger>.56 ? Math.round(h*.29) : h-76

function replay(c, app, w, h) {
  if (app.page === 'continue') {
    const x = w/2, y = continueY(app,h)
    panel(c,x-219,y-47,438,102,'#030a21f5',GOLD,11)
    label(c,'再開すると中断データは消えます',x,y-21,17,WHITE,'center')
    panel(c,x-203,y+1,203,40,GOLD,GOLD,8)
    cap(c,app.pad?'A':'Enter',x-156,y+21,62,23,GOLD,INK)
    label(c,'再開する',x-67,y+21,18,INK,'center')
    panel(c,x+10,y+1,193,40,PANEL,FROST,8)
    cap(c,app.pad?'B':'Esc',x+48,y+21,46,23,INK,FROST)
    label(c,'タイトルへ',x+135,y+21,17,WHITE,'center')
    return
  }
  const demo = app.page==='demo'
  if (app.page !== 'replay' && !demo) return
  panel(c,w-172,71,153,38,PANEL,FROST,8)
  cap(c,app.pad ? 'RB' : 'R',w-148,90,app.pad ? 32 : 25,22,INK,FROST)
  label(c,'ここから練習',w-80,90,15,WHITE,'center',102)
  panel(c,w-172,116,153,38,PANEL,LINE,8)
  if (demo) {
    cap(c,app.pad?'X':'C',w-148,135,25,22,INK,GOLD)
    label(c,'次の見せ場',w-80,135,15,GOLD,'center',102)
    const x = w * .5 - 156.5, y = h - 41
    panel(c, x, y - 18, 313, 36, PANEL, LINE, 8)
    label(c, 'DEMO PLAY', x + 14, y + 1, 16, GOLD, 'left', 110, NUM, 'italic 860')
    label(c, app.pad ? 'A でスタート' : 'Enter でスタート', x + 298, y, 14.6, WHITE, 'right', 176)
    return
  }
  cap(c,app.pad?'LB':'F2',w-148,135,32,22,INK,FROST)
  label(c,'フォトモード',w-80,135,15,WHITE,'center',102)
  const r = app.playback, elapsed = r.seconds()
  const x = (w - barWidth) * .5, y = h - 66
  const col = r.moments.length ? GOLD : '#7f9bba'
  c.save()
  c.translate(x, y)
  panel(c, 0, 0, barWidth, 55, 'rgba(3,11,33,.94)', LINE, 10)
  for (const xx of [78, 139, 200, 271, 357, 459]) poly(c, [xx, 9, xx, 26], LINE, .95)
  if (app.frozen) poly(c, [12, 11, 23, 17, 12, 23], GOLD)
  else {
    c.fillStyle = GOLD
    c.fillRect(12, 11, 3, 12)
    c.fillRect(19, 11, 3, 12)
  }
  label(c, app.pad ? 'A' : 'Space', 48, 18, 14.6, GOLD, 'center', 45, NUM)
  label(c, '← 5秒', 108, 17, 13.6, WHITE, 'center', 53)
  label(c, '5秒 →', 169, 17, 13.6, WHITE, 'center', 53)
  label(c, '↑↓  ×' + app.speed, 235, 17, 14.2, FROST, 'center', 60, NUM)
  label(c, (app.pad ? 'X' : 'C') + ' 見せ場', 314, 17, 14, col, 'center', 74)
  label(c, clock(Math.floor(elapsed)) + ' / ' + clock(Math.floor(r.duration)), 408, 18, 14.6,
    azure, 'center', 90, NUM, '760')
  label(c, app.pad ? 'B 戻る' : 'Esc 戻る', 495, 17, 13.5, WHITE, 'center', 59)
  const pos = time => 14 + (barWidth - 28) * saturate(time / r.duration)
  const end = pos(elapsed)
  poly(c, [14, 41, barWidth - 14, 41], '#2c4772', 4.3)
  poly(c, [14, 41, end, 41], FROST, 4.3)
  for (const {time, id} of r.moments) {
    const xx = pos(time)
    if (id === 5) poly(c, [xx-2.85,47,xx,43,xx+2.85,47,xx,50],GOLD)
    else if (id >= 3) poly(c, [xx - 3.65, 34, xx, 39, xx + 3.65, 34], id === 4 ? GOLD : PEACH)
    else poly(c, [xx, 38, xx, 44], id === 0 ? mint : WHITE, 1.5)
  }
  disk(c, end, 41, 6, INK)
  disk(c, end, 41, 4.82, GOLD)
  c.restore()
}

export class Hud {
  constructor(app) {
    this.app = app
    this.canvas = document.getElementById('hud')
    this.c = this.canvas.getContext('2d')
    this.touch = document.getElementById('touch')
    this.radar = new Radar()
    this.guide = new Guide()
    this.aim = new BoostAim()
    this.project = this.project.bind(this)
    const random = randomStream(138)
    this.streaks = Array.from({length: 68}, () => ({
      angle: random() * TAU, size: .06 + random() * .39, start: random(), rate: .65 + random() * 1.06
    }))
    this.reset()
  }

  resize() {
    const scale = Math.min(innerHeight / 720, innerWidth / 1070)
    this.w = innerWidth / scale
    this.h = innerHeight / scale
    const pixels = Math.min(devicePixelRatio, 2048 / innerWidth, 1280 / innerHeight)
    this.canvas.width = Math.round(innerWidth * pixels)
    this.canvas.height = Math.round(innerHeight * pixels)
    this.c.setTransform(this.canvas.width / this.w, 0, 0, this.canvas.height / this.h, 0, 0)
    const c = this.c, w = this.w, h = this.h
    const g = c.createRadialGradient(w * .5, h * .5, h * .33, w * .5, h * .5, w * .616)
    g.addColorStop(0, '#00000000')
    g.addColorStop(.74, '#00052253')
    g.addColorStop(1, '#00001db3')
    this.shade = g
    this.controls()
  }

  reset() {
    this.tag = null
    this.points = []
    this.elapsed = 0
  }

  // Canvas resolves symbols, variable-font weights and outlines lazily. Draw
  // the first flipper/rail cues under the loading screen before the player
  // releases the plunger. This is the same canvas and resolution as play.
  prime() {
    const c = this.c
    c.save()
    boost(c,this.app.match,19,120,false,211,true)
    for (const key of ['←','→','LB','RB']) cap(c,key,90,211,48,29)
    for (const [title,size,font] of [
      ['SPIRAL LOOP SKILL SHOT',31,NUM], ['+0123456789',18,NUM], ['+0123456789,',26,NUM],
      ['JACKPOT',43,NUM], ['BALL SAVE OUT',53,NUM], ['今だ！',21,JP],
      ['龍星ラッシュ',43,JP], ['ブースト回復',31,JP], ['マルチボール × 3',21,JP]
    ]) outlined(c,title,300,284,size,GOLD,520,font)
    label(c,'0123456789 COMBO',37,70,21,GOLD,'left',240,NUM,'italic 900')
    label(c,'BALL SAVE  9.0',37,100,16,mint,'left',130,NUM,'840')
    c.restore()
    this.clear()
  }

  controls() {
    const {app, w, h} = this
    const m = app.match
    const multi = m.balls.length >= 2
    const rescue = app.settings.hints && m.canBoost && this.guide.rescue
    const nudge = nudgeGuide(app)
    const layout = app.page === 'play' ?
      [app.page, w, h, app.table, m.phase, multi, rescue, !!m.ball.ride, app.settings.hints,
        app.practice?.id, app.practice?.waiting,nudge,app.practice?.waiting && practiceY(app,h)].join('/')
      : [app.page, w, h, app.photo?.hidden,app.page==='continue' && continueY(app,h)].join('/')
    if (layout === this.lastLayout) return
    this.lastLayout = layout
    this.touch.replaceChildren()
    if (!w || !h || !['play', 'replay', 'demo','continue','photo'].includes(app.page)) return
    const btn = (key, alt, x, y, width, height) => {
      const b = document.createElement('button')
      b.tabIndex = -1
      b.dataset.key = key
      b.setAttribute('aria-label', alt)
      b.style.cssText = 'left:' + (x / w * 100) + '%;top:' + (y / h * 100) + '%;width:' +
        (width / w * 100) + '%;height:' + (height / h * 100) + '%'
      this.touch.append(b)
    }
    if (app.photo) {
      if (!app.photo.hidden) photoButtons(btn,w,h)
      return
    }
    btn('KeyV', '視点を切替', w - (app.page === 'play' ? 222 : 172), 19, 153, 41)
    if (app.page === 'continue') {
      const y = continueY(app,h)
      btn('Enter','再開する',w/2-203,y+1,203,40)
      btn('Escape','タイトルへ',w/2+10,y+1,193,40)
    }
    if (app.page === 'demo' || app.page==='replay') {
      btn('KeyR','ここから練習',w-172,71,153,38)
    }
    if (app.page === 'demo') {
      btn('Enter', 'スタート', w / 2 - 156.5, h - 59, 313, 36)
      btn('KeyC','次の見せ場',w-172,116,153,38)
    }
    if (app.page === 'replay') {
      btn('F2','フォトモード',w-172,116,153,38)
      for (const [key, text, x, width, y = 0, height = 32] of replayButtons) {
        btn(key, text, (w - barWidth) / 2 + x, h - 66 + y, width, height)
      }
    }
    if (app.page === 'play') {
      btn('Escape', '一時停止', w - 61, 19, 42, 41)
      if (app.practice) {
        btn('KeyT',app.practice.scene ? '同じ場面に戻る' : '練習を選ぶ',w-222,71,98,38)
        btn('KeyR','3秒戻す',w-118,71,99,38)
        if (app.practice.waiting) {
          const width = app.table ? 218 : 322
          btn('Space','練習を開始・再開',app.table ? 19 : (w-width)/2,practiceY(app,h),width,95)
          return
        }
      }
      if (multi) btn('KeyC', 'ボール切替', w - 195, app.practice ? 140 : 96, 176, 36)
      nudgeButtons(btn,w,h,nudge,app.table)
      if (m.phase === 'live') btn('Space', 'ブースト', 19, h - 79, app.table || w < 1170 ? 190 : 211, 57)
      if (m.rings && m.ball.ride && app.settings.hints) {
        const {x,y,width,height} = gateBox(app.table,w,h,true)
        btn('Space','龍門ボーナス',x-width/2,y-height/2,width,height)
      }
      if (rescue) btn('Space', 'ブーストで脱出', w / 2 - 104, escapeY(app.table,h)-24, 208, 48)
    }
  }

  event(e) {
    if (e.type === 'ready') this.tag = null
    const tag = banner(e)
    if (tag && (!this.tag || this.tag.text[4] <= tag[4])) this.tag = {text: tag, age: 0}
    if (!e.points || e.type === 'strike' || e.type === 'ring') return
    const side = this.app.table ? 0 : impactSide(e,this.app.view.director)
    addImpact(this.points,e,side)
  }

  clear() {
    this.c.clearRect(0, 0, this.w, this.h)
  }

  project(x, y, z) {
    const p = spot.set(x, y, z).project(this.app.view.director.camera)
    p.x = (p.x + 1) * .5 * this.w
    p.y = (1 - p.y) * .5 * this.h
    return p
  }

  actionLines(b, dt) {
    const {app, c, w, h} = this
    const director = app.view.director
    const peak = Math.hypot(b.vx, b.vy, b.vz)
    const motion = app.settings.motion
    const amount = (smooth(15, 46, peak) * .49 + director.kick * .26) *
      (app.settings.softer || motion === 0 ? .25 : motion === 2 ? 1.15 : .76)
    if (amount < .014) return
    c.save()
    c.globalAlpha = amount
    const x = w * .5, y = h * .5
    const t = this.elapsed * 1.94
    for (const cyan of [false,true]) {
      c.fillStyle = cyan ? FROST : '#ffffffc3'
      c.beginPath()
      for (const {angle, rate, size, start} of this.streaks) {
        if ((rate > 1.35) !== cyan) continue
        const u = (t * rate + start) % 1
        const dx = Math.cos(angle) * x, dy = Math.sin(angle) * y
        const k = .56 + .76 * u
        const xx = x + dx * k, yy = y + dy * k
        c.moveTo(xx,yy)
        c.lineTo(xx + dx * size - 1.44,yy + dy * size + 1.14)
        c.lineTo(xx + dx * size + 1.44,yy + dy * size - 1.14)
        c.closePath()
      }
      c.fill()
    }
    c.restore()
  }

  highlights(m) {
    const {c, w, h} = this
    const {motion,softer} = this.app.settings
    aimLine(c,this.aim,this.project,motion && !softer ? this.elapsed : 0)
    const markers = []
    for (const b of m.balls) {
      const p = this.project(b.x, b.y, b.z)
      const x = p.x, y = p.y
      if (x < 0 || x > w || y < 0 || y > h) continue
      const side = this.project(b.x + .5, b.y, b.z)
      const r = Math.max(11, Math.abs(x - side.x) + 4.7)
      markers.push({x,y,r,main:b.id === m.focus})
    }
    const ceiling = this.tag ? Math.max(57,h*.079)+61 : 24
    for (const {text,x,y,e,age,visibility} of tableScores(this.points,this.project,markers,ceiling)) {
      const col = e.type === 'bumper' ? CORES[e.id] : GOLD
      c.globalAlpha = visibility * fade(age,.82)
      outlined(c,text,x,y,18,col,105,NUM)
    }
    c.globalAlpha = 1
    // Occluding wire guides must not hide the active ball. Draw two thin
    // sight arcs outside its projected diameter, even when a rail overlaps.
    for (const {x,y,r,main} of markers) {
      const angle = this.elapsed * 2.45
      if (main && m.balls.length > 1) {
        const y0 = y-r-13
        poly(c,[x-10,y0-3,x,y0,x+10,y0-3,x,y0+12],INK)
        poly(c,[x-7,y0,x,y0+2,x+7,y0,x,y0+9],FROST)
      }
      c.strokeStyle = main ? '#a4f6ff' : GOLD
      c.lineWidth = 1.82
      for (let i = 0; i < 2; i++) {
        c.beginPath()
        c.arc(x, y, r, angle + Math.PI * i, angle + Math.PI * i + 1.77)
        c.stroke()
      }
    }
  }

  paint(dt) {
    const {app, c, w, h} = this
    const m = app.match, b = m.ball
    if (!b) return
    const table = app.table, pad = app.pad, hints = app.settings.hints
    const small = table || w < 1170
    this.elapsed += dt
    this.clear()
    this.controls()
    if (app.photo) return paintPhoto(c,app,w,h)
    if (hints && app.page === 'play' && !app.practice?.waiting) this.aim.update(m,this.guide.rescue)
    else this.aim.reset()
    c.save()
    c.fillStyle = this.shade
    c.fillRect(0, 0, w, h)
    if (!table) {
      this.actionLines(b, dt)
      impacts(c, this.points, m, w, h, app.settings.softer || !app.settings.motion)
    } else this.highlights(m)
    for (const item of this.points) item.age += dt
    while (this.points.length && this.points[0].age > .87) this.points.shift()

    score(c, m, small)
    objectives(c, m, small, this.elapsed)
    cameraControls(c, app, w)
    drawNudge(c,app,w,h,nudgeGuide(app))
    if (app.page === 'play' && !app.practice?.waiting) focusKey(c, m, w, app.practice ? 140 : 96, pad)
    if (!table && app.settings.radar) {
      const help = hints && app.page === 'play' && !app.practice?.waiting ? this.guide : null
      this.radar.paint(c, radarX(w), h - 139, 1, m, app.view.director, this.elapsed, this.aim, help)
    }
    if (m.phase === 'ready' && app.page !== 'continue') {
      launch(c, app, table ? 19 : w / 2 - 190, h - (app.page === 'play' ? 150 : 181))
    }
    if (m.phase === 'live') {
      boost(c, m, 19, h - 79, pad, small ? 190 : 211, app.page === 'play' && !app.practice?.waiting && !b.ride,this.aim)
      if (app.page !== 'continue') {
        if (!app.practice?.waiting) flipperGuide(c, app, w, h)
        gateCue(c,app,w,h)
      }
    }
    if (app.page === 'play' && app.practice) practiceBar(c,app,w,h)
    if (this.tag) {
      this.tag.age += dt
      const {age, text} = this.tag
      const [str, info, col, duration, pri] = text
      const center = pri >= 5
      const size = center ? 53 : pri === 3 ? (table ? 36 : 43) : 31
      const y = center ? h * .411 : table ? Math.max(57,h*.079) : 91
      c.globalAlpha = fade(age, duration)
      const lift = (1 - smooth(0, .189, age)) * 17
      if (table && !center) {
        const width = pri===3 ? 294 : 257
        panel(c,(w-width)*.5,y-lift-28,width,info ? 78 : 56,'#030720db',null,16)
      }
      outlined(c, str, w * .5, y - lift, size, col, w * .41, /[A-Z]/.test(str) ? NUM : JP)
      if (info) outlined(c, info, w * .5, y + size * .89 - lift, pri >= 3 ? 21 : 18.5, WHITE, w * .46)
      c.globalAlpha = 1
      if (age >= duration) this.tag = null
    }
    if (app.view.director.change > 0 && !app.settings.softer) {
      c.globalAlpha = app.view.director.change * .24
      c.fillStyle = '#3779c3'
      c.fillRect(0, 0, w, h)
      c.globalAlpha = 1
    }
    replay(c, app, w, h)
    c.restore()
  }
}
