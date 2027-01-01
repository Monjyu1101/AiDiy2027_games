import {FROST, GOLD, INK, LINE, NUM, WHITE, cap, label, panel, poly} from './draw.js'

const back = '#03091eea'
const controls = [
  ['KeyV','V','Y','視点',106], ['KeyC','C','X','被写体',122],
  ['KeyR','R','LB','リセット',147], ['Minus','−','LT','縮小',93], ['Equal','＋','RT','拡大',93],
  ['KeyH','H','RB','表示',102], ['F12','F12','A','撮影',137], ['Escape','Esc','B','戻る',121]
]
const width = controls.reduce((n,row)=>n+row[4]+6,-6)

export function photoButtons(btn,w,h) {
  let left = (w-width)*.5
  for (const [code,,,name,size] of controls) {
    btn(code,name,left,h-71,size,48)
    left += size+6
  }
}

export function paintPhoto(c,app,w,h) {
  const rig = app.photo
  if (rig.hidden) return
  const pad = app.pad
  c.save()
  const lens = rig.current
  panel(c,21,20,265,68,back,LINE,11)
  poly(c,[32,20,146,20,143,23,29,23],FROST)
  label(c,'PHOTO MODE',40,41,14.5,FROST,'left',150,NUM,'italic 900')
  label(c,lens.name,39,65,20,WHITE,'left',176)
  label(c,'×'+lens.zoom.toFixed(1),269,56,21,GOLD,'right',65,NUM,'820')
  const text = pad ? 'スティックで回転　　LT・RT でズーム' : 'ドラッグ・矢印キーで回転　　ホイールでズーム'
  panel(c,w-447,20,426,42,back,LINE,10)
  label(c,text,w-235,41,16.8,WHITE,'center',398)
  let left = (w-width)*.5
  for (const [code,key,button,name,size] of controls) {
    const hot = code==='F12'
    const zone = hot ? GOLD : back, color = hot ? INK : FROST
    panel(c,left,h-71,size,48,zone,hot?WHITE:LINE,9)
    const text = pad?button:key
    const keySize = text.length===3 ? 46 : 34
    cap(c,text,left+13+keySize/2,h-47,keySize,25,zone,color)
    const room = size-keySize-32
    label(c,name,left+21+keySize+room/2,h-47,17,hot?INK:WHITE,'center',room)
    left += size+6
  }
  c.restore()
}
