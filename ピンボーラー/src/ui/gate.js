import {clamp, digits, smooth} from '../math.js'
import {crossing, grade, GOOD, PERFECT} from '../sim/rings.js'
import {FROST, GOLD, INK, NUM, WHITE, cap, label, outlined, panel, poly} from './draw.js'

const mint = '#4dffbb'
const timing = t => clamp((t+.94) / 1.25,0,1)

export function gateBox(table,w,h,playing) {
  // Keep the lower left clear for the timing cue of a second ball.
  return table ? {x:114,y:h-(w<1340 ? 282 : 181),width:190,height:96} :
    {x:w*.5,y:h-(playing ? 65 : 114),width:332,height:80}
}

function result(c,ride,age,x,y,reduced,compact,k) {
  const perfect = ride.prize === 2
  const ink = perfect ? GOLD : FROST
  const wing = reduced ? 1 : smooth(0,.132,age)
  const scale = reduced ? 1 : 1 + .193*smooth(.16,0,age)
  c.save()
  c.translate(x,y-26)
  c.globalAlpha = smooth(.898,.606,age)
  if (compact) {
    panel(c,-95,-22,190,96,'#060d24f2',ink,9)
    label(c,'龍門',0,-3,15,ink,'center',172)
    outlined(c,perfect ? 'PERFECT' : 'GOOD',0,24,28,ink,160,NUM)
    outlined(c,'+'+digits(ride.bonus),0,51,20,WHITE,164,NUM)
    c.restore()
    return
  }
  c.scale(scale*k,scale*k)
  for (const sign of [-1,1]) {
    c.save()
    c.scale(sign,1)
    c.translate(97,0)
    c.scale(wing,1)
    for (let i = 0; i < 3; i++) {
      const h = -16+i*11, w = 85-i*18
      poly(c,[0,h, w,h-14, w-17,h, 3,h+6],INK)
      poly(c,[1,h, w-5,h-12, w-18,h-2, 3,h+4],i===1 ? WHITE : ink)
    }
    c.restore()
  }
  outlined(c,perfect ? 'PERFECT' : 'GOOD',0,0,36,ink,191,NUM)
  outlined(c,'龍門　+'+digits(ride.bonus),0,34,20,WHITE,238)
  c.restore()
}

export function gateCue(c,app,w,h) {
  const {match:m,pad,settings,page} = app
  const ride = m.ball.ride
  if (!m.rings || !ride || app.practice?.waiting) return
  const playing = page === 'play'
  const compact = app.table
  const {x,y,width,height} = gateBox(compact,w,h,playing)
  const k = compact ? 1 : Math.min(1,w / 1230)
  if (ride.prize) return result(c,ride,m.time-ride.prizeAt,x,y,settings.softer || !settings.motion,compact,k)
  if (!settings.hints) return
  const t = crossing(ride)
  if (t > .396) return
  const state = grade(t)
  const hint = state === 2 ? GOLD : state ? mint : FROST
  c.save()
  c.translate(x,y)
  c.scale(k,k)
  c.globalAlpha = smooth(.344,GOOD,t)
  panel(c,-width/2,-height/2,width,height,'#030923ec',state ? hint : '#4c97c4',14)
  label(c,'龍 門',compact ? playing ? -40 : 0 : -122,compact ? -24 : -16,19,GOLD,'center',62)
  const col = state ? INK : WHITE
  if (playing) cap(c,pad?'A':'Space',compact ? 39 : -39,compact ? -24 : -16,65,24,state ? hint : INK,col)
  const text = playing ? state ? '今だ！' : t > GOOD ? '次のチャンスへ' : '金色を狙え！' : 'ボーナスチャンス'
  label(c,text,compact ? 0 : playing ? 78 : 31,compact ? 4 : -16,state && playing ? 22 : 17,playing && state ? hint : WHITE,
    'center',playing?137:197)
  if (compact) {
    c.translate(0,11)
    c.scale(.539,1)
  }
  const xx = a => -143 + timing(a)*286
  const band = (a,b,fill) => poly(c,[a-2,24,a+2,9,b+2,9,b-2,24],fill)
  band(-143,143,'#204260')
  band(xx(-GOOD),xx(GOOD),state ? '#129b81' : '#16564f')
  band(xx(-PERFECT),xx(PERFECT),state===2 ? '#ffeb85' : '#ffa91b')
  for (let i=1;i<12;i++) {
    const dx = -143+286*i/12
    poly(c,[dx-2,24,dx+2,9],'#090e304b',1.9)
  }
  const p = xx(t)
  poly(c,[p-6,4,p+6,4,p+3,29,p-3,29],INK)
  poly(c,[p-4,4,p+4,4,p+1.5,29,p-1.5,29],WHITE)
  c.restore()
}
