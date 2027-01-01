import {icon} from './icons.js'
import {art,btn,frame,twinkles} from './parts.js'
import {stopWatch,penalty} from '../sim/circuit.js'
import {LANDS} from '../sim/lands.js'
import {PINS} from '../sim/charms.js'

export function raceLink(p) {
  if(!p.complete)return ''
  return btn('race',icon('hour')+' ４次元回廊 '+(p.rush?'<small>'+stopWatch(p.rush.best)+'</small>':icon('next')),'race-door')
}
function order(race) {
  const rooms=LANDS.map((zone,i)=>{
    const lap=race?.laps[i]
    const active=race?.leg===i&&!lap
    const status=lap?stopWatch(lap.lap):active?'挑戦中':'第'+(i+1)+'戦'
    return `<div class="duel${active?' active':lap?' passed':''}">${art(zone.id)}
      <div>${icon(PINS[i].icon)}<b>${zone.boss.split(' ').at(-1)}</b></div>
      <small>${status}</small></div>`
  })
  return '<div class="lineup">'+rooms.join('')+'</div>'
}
export function racePage(app) {
  const p=app.game.data
  const best=p.rush?'クリア '+p.rush.wins+'回　　最高記録 '+stopWatch(p.rush.best):'初クリアで、ピコに金の冠をプレゼント！'
  return frame('モナの４次元回廊',`<strong class="lead">強くなった4人と、続けて勝負！</strong>
    ${order()}
    <div class="rules">
      <p>本編の装備と所持金をコピー。回廊の中でもショップを開けます。<br>次の部屋には、残った体力と魔力をそのまま持ち越します。</p>
      <p>記録は4戦の合計タイムに、ダメージ1点につき ${penalty} 秒を加えたもの。<br>${app.practice?'練習中は記録が残りません。':'保存するのはクリア記録だけ。本編のお金や進行は変わりません。'}</p>
    </div>
    <div class="reward">${icon('star')} ${best}</div>
    <div class="pair">${btn('back','戻る','soft')}${btn('race-go','挑戦する '+icon('next'),'primary')}</div>`,'challenge')
}
function score(race){
  const p=race.book
  return `<div class="totals">
    <div><small>経過時間</small><strong>${stopWatch(p.stats.time)}</strong></div>
    <div><small>ダメージ ${p.stats.damage}</small><strong>＋${penalty*p.stats.damage}秒</strong></div>
    <div><small>合計タイム</small><strong>${stopWatch(race.score)}</strong></div>
  </div>`
}
export function raceMap(app) {
  const r=app.race
  return frame('４次元回廊',`<strong class="lead">第${r.leg+1}戦　${LANDS[r.leg].boss}</strong>
    ${order(r)}
    ${score(r)}
    <p>勝負の途中でもショップを開いて回復できます。</p>
    <div class="pair">${btn('back','勝負に戻る','primary')}${btn('withdraw','回廊を出る','soft')}</div>`,'challenge')
}
export function raceResult(app){
  const r=app.race,lost=app.game.state==='lost'
  const title=r.done?'４次元回廊 制覇！':lost?'もう一度、挑戦しよう！':'第'+(r.leg+1)+'戦 クリア！'
  const label=r.done?(r.improved?'最高記録を更新！':'4つの扉をくぐり抜けた！'):
    lost?'今回はここまで。装備を変えて、もう一度！':LANDS[r.leg].boss+'に勝った！'
  const note=lost?'再挑戦は第1戦から。体力、魔力、持ち物も出発時に戻ります。':
    r.done?(app.practice?'練習中のため、記録は保存されません。':
      r.source.rush.wins===1?'モナからピコに、小さな金の冠が贈られた！':
      'クリア '+r.source.rush.wins+'回　　最高記録 '+stopWatch(r.source.rush.best)):
      '残りハート '+r.book.hp/2+'　　次の相手は '+LANDS[r.leg+1].boss
  const action=r.done||lost?btn('race-again','もう一度挑戦','soft'):btn('next','次の部屋へ '+icon('next'),'primary')
  const leave=(!r.done&&!lost)?'withdraw':'race-exit'
  return frame(title,`${r.done?twinkles(18):''}<strong class="lead">${label}</strong>
    ${order(r)}${score(r)}
    <div class="reward">${icon(r.done?'star':lost?'heart':'lantern')} ${note}</div>
    <div class="pair">${btn(leave,'回廊を出る',r.done?'primary':'soft')}${action}</div>`,'challenge','',false)
}
