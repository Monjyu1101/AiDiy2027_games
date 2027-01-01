import {Match,NUDGE_L,LEFT} from '../sim/match.js'
import {DT} from '../sim/physics.js'
import {Practice, RUSH_SEED} from '../sim/practice.js'
import {MAP_SCALE} from './radar.js'
import {FROST, GOLD, INK, LINE, PANEL, WHITE, cap, disk, label, panel} from './draw.js'

export const lessons = {
  free: {title:'フリー練習', icon:'play', en:'FREE PLAY', hint:'発射から自由に練習。ほかの練習を選ぶと、得点はリセットされます。'},
  return: {title:'打ち返し', icon:'flipper', en:'FLIPPER', hint:'左右の通路から交互に球が戻ります。フリッパーで打ち返しましょう。'},
  rescue: {title:'中央からの脱出', icon:'bolt', en:'BOOST', hint:'真ん中を抜けそうな球を、落ちる前にブーストで救いましょう。'},
  nudge: {title:'台ゆらし', icon:'nudge', en:'NUDGE', hint:'ブーストは空です。合図で台を左右に揺らし、球が寄った側で打ち返しましょう。'},
  loop: {title:'左の縦ループ', icon:'loop', en:'VERTICAL LOOP', hint:'宙返りの頂上にある龍門。ゲージが金色の時に発射ボタンを押しましょう。'},
  spiral: {title:'右のスパイラル', icon:'coil', en:'SPIRAL', hint:'右のらせんを一回転。帰りのジャンプの先で球を待ち受けましょう。'},
  rush: {title:'龍星ラッシュ', icon:'rush', en:'DRAGON RUSH', hint:'あと1色でラッシュ。3球に増えたらレールでジャックポットを狙いましょう。'}
}

const project = b => [b.x*MAP_SCALE, (b.z - (b.y-.5)*.48)*MAP_SCALE]

// Keep the preview separate from the paused game. Draw the next few seconds
// of a real practice ball with no flipper inputs and a fixed demo seed.
function preview(id, radar) {
  const m = new Match({mode:'practice', seed:id === 'rush' ? RUSH_SEED : 51})
  const training = new Practice(id)
  if (!training.setup(m)) m.launch(1)
  const image = document.createElement('canvas')
  image.width = 472
  image.height = 448
  radar.paint(image.getContext('2d'),236,224,2,{...m,balls:[]},{},0)
  const paths = new Map()
  const end = id === 'rush' ? 1.72 : id==='nudge' ? 1.09 : 5.5
  let moved = -1
  for (let time = 0; time < end && m.phase === 'live'; time += DT) {
    if (m.tick % 3 === 0) {
      for (const b of m.balls) {
        if (!paths.has(b.id)) paths.set(b.id,[])
        paths.get(b.id).push(project(b))
      }
    }
    let bits = 0
    if (id==='nudge' && m.ball.z>=9.82 && moved<0) {
      bits = NUDGE_L
      moved = m.time
    } else if (moved>=0 && m.time-moved>.18 && m.time-moved<.34) bits=LEFT
    m.step(bits)
  }
  const lines = [...paths.values()]
  return {lines,image,duration:Math.max(1.16,lines[0].length / 96)}
}

const colors = [GOLD,FROST,'#ff774f']
function line(c, points, color) {
  c.save()
  c.beginPath()
  for (const p of points) c.lineTo(...p)
  c.strokeStyle = '#010b1ed9'
  c.lineWidth = 3.8
  c.stroke()
  c.strokeStyle = color
  c.lineWidth = 1.92
  c.setLineDash([4.9,2.4])
  c.stroke()
  c.restore()
}

export class Course {
  constructor(app, root) {
    this.app = app
    this.c = root.querySelector('.course canvas').getContext('2d')
    this.name = root.querySelector('.course strong')
    this.cache = new Map()
  }

  select(id) {
    if (id === 'back') id = this.app.practice?.id || 'free'
    if (this.id === id) return
    this.id = id
    if (!this.cache.has(id)) this.cache.set(id,preview(id,this.app.hud.radar))
    this.name.textContent = lessons[id].en
    this.elapsed = 0
    this.update(0)
  }

  update(dt) {
    if (dt && (this.app.settings.softer || !this.app.settings.motion)) return
    const {lines,image,duration} = this.cache.get(this.id)
    const c = this.c
    this.elapsed = (this.elapsed + dt) % (duration + .64)
    const f = Math.min(1,this.elapsed/duration)
    c.save()
    c.clearRect(0,0,472,448)
    c.drawImage(image,0,0)
    c.translate(236,224)
    c.scale(2,2)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    for (const [i,pts] of lines.entries()) line(c,pts,colors[i])
    for (const [i,pts] of lines.entries()) {
      const first = lines[0].length - pts.length
      const j = Math.floor(f*(lines[0].length-1)) - first
      if (j < 0) continue
      const [x,z] = pts[j]
      disk(c,x,z,7,INK)
      disk(c,x,z,6,colors[i])
      disk(c,x-1,z-1,3.8,WHITE)
      disk(c,x,z,8.6,WHITE,1.1)
    }
    c.restore()
  }
}

export function practiceY(app,h) {
  return app.table ? h-218 : app.view.director.danger>.56 ? Math.round(h*.23) : h-144
}

export function practiceBar(c, app, w, h) {
  const {practice:p,match:m,pad,table} = app
  const x = w-222
  const enabled = p.available(m)
  panel(c,x,71,98,38,PANEL,LINE,8)
  cap(c,pad ? '↑' : 'T',x+21,90,22,22,INK,FROST)
  label(c,p.scene ? '再挑戦' : '練習選択',x+62,90,13,WHITE,'center',56)
  panel(c,x+104,71,99,38,PANEL,enabled ? GOLD : LINE,8)
  cap(c,pad ? '↓' : 'R',x+124,90,22,22,INK,enabled ? GOLD : FROST)
  label(c,'3秒戻す',x+168,90,14,enabled ? GOLD : '#99bad2','center',53)
  if (!p.waiting) return
  const rewind = p.rewound > 0
    const width = table ? 218 : 322, bx = table ? 19 : (w-width)/2, y = practiceY(app,h)
  panel(c,bx,y,width,95,'#040c24ee',rewind ? GOLD : FROST)
  const mid = bx+width/2
  const title = rewind ? p.rewound.toFixed(1)+' 秒戻しました' : p.scene ? 'この場面から練習' : lessons[p.id].title
  label(c,title,mid,y+25,18,rewind ? GOLD : FROST,'center',width-20)
  const dx = rewind ? 46 : 58
  cap(c,pad ? 'A':'Space',mid-dx,y+62,58,26,GOLD,INK)
  label(c,rewind ? 'で再開' : 'でスタート',mid+37,y+62,19,WHITE,'center',112)
}
