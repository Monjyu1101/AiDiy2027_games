import {icon} from './icons.js'
import {pad,clock} from '../math.js'
import {key,formatTime} from './pages.js'

const action=(id,svg,text)=>'<button type="button" class="entry" data-act="'+id+'">'+icon(svg)+'<b>'+text+'</b>'+icon('chevron')+'</button>'
const metric=(k,v)=>'<div class="metric"><span>'+k+'</span><b>'+v+'</b></div>'

export function pause(a) {
  const sim=a.sim
  return '<section class="page curtain pause"><div class="pauseSheet">'+
    '<div class="kicker">P A U S E</div><h3>一時停止</h3>'+
    '<p>'+sim.mission.title+'　 /　'+clock(sim.time)+'</p>'+
    '<nav>'+action('resume','play','飛行を再開')+action('restart','restart','最初からやり直す')+
    action('photo','camera','フォトモード')+action('settings','settings','設定')+
    action('controls','gamepad','操作方法')+action('home','home','タイトルに戻る')+'</nav></div></section>'
}
export function results(a) {
  const sim=a.sim,r=sim.result
  const trial=sim.mode==='trial',school=sim.mode==='school',campaign=sim.mode==='campaign'
  const rush=sim.mode==='rush'
  const next=campaign&&r.won&&sim.config.stage<3
  const complete=campaign&&r.won&&!next
  const mark=trial?'FINISH':complete?'ALL CLEAR':school?'TRAINING COMPLETE':rush?'TIME UP':'MISSION CLEAR'
  const title=!r.won?'任務失敗':trial?'ゴール':school?'訓練修了':rush?'防衛成功':complete?'全任務達成':'任務達成'
  const en=r.won?mark:r.reason==='ground'?'CRASH':'SHOT DOWN'
  const note=r.won?complete?'全18機の撃墜を確認。空域を確保した。帰投せよ。':
    rush?'3分間の防衛に成功。'+sim.clearedWaves+' 編隊を撃退しました。残り耐久に応じてボーナスを加算。':
    school?'基礎訓練は終了です。次は実戦に挑戦しましょう。':
    trial?'未通過ゲート1個につき5秒加算。誘導を使用した時間は '+r.guidance.toFixed(1)+' 秒です。':
    next?'次の任務に進むと耐久を25回復し、ミサイルを8発補給します。':'敵編隊の全機撃墜を確認。帰投せよ。':
    r.reason==='ground'?'地表に衝突しました。高度計の AGL は地面からの高さです。':'撃墜されました。敵の誘導弾にはフレアを使い、機首を上げて旋回しよう。'
  const values=trial?[
    ['通過',Math.max(0,sim.gateIndex-r.missed)+' / '+sim.gates.length],['加算時間','+'+r.missed*5+' s'],['飛行時間',formatTime(r.time)]
  ]:school?[['課題','7 / 7'],['飛行時間',clock(r.time)],['標的撃墜',r.stats.kills+' 機']]:[
    ['撃墜',rush?r.stats.kills+' 機':r.stats.kills+' / '+sim.mission.count],['ミサイル命中',r.stats.missileHits+' / '+r.stats.fired],
    ['機銃命中率',r.stats.rounds?Math.round(100*r.stats.hits/r.stats.rounds)+'%':'–'],
    ['耐久',r.hp+'%'],['飛行時間',clock(r.time)],['達成ボーナス','+'+r.bonus]
  ]
  let buttons=next?action('next','next','次の任務へ'):school?action('campaign','jet','キャンペーンへ'):
    action('restart','restart',r.won?'もう一度飛ぶ':'再挑戦')
  if(a.tape?.ticks)buttons+=action('replay','demo','リプレイ')
  if(next)buttons+=action('restart','restart','この任務をやり直す')
  buttons+=action('home','home','タイトルに戻る')
  return '<section class="page curtain result '+(r.won?'won':'lost')+'"><div class="summary">'+
    '<div class="kicker">'+en+'</div><h3>'+title+'</h3><div class="resultName">'+sim.mission.title+'</div>'+
    (school?'':'<div class="total"><span>'+(trial?'TIME':'SCORE')+'</span><strong>'+
      (trial?formatTime(r.totalTime):pad(r.score,6))+'</strong>'+(r.grade?'<span class="rank">'+r.grade+'</span>':'')+
      (a.awards?.best?'<em>NEW BEST</em>':'')+'</div>')+
    '<div class="details">'+values.map(([k,v])=>metric(k,v)).join('')+'</div>'+
    '<p>'+note+'</p>'+(a.profile.error?'<p class="statusError">このPCに記録を保存できませんでした。</p>':'')+
    '</div><nav>'+buttons+'</nav></section>'
}
export function replay(a) {
  return '<div class="replayBar"><div class="track"><div id="elapsed"></div></div><div class="replayInfo"><b id="clipTime"></b>'+
    '<span id="clipSpeed"></span><span id="clipEye"></span></div><div class="keys">'+
    (a.gamepad?key('A','停止 / 再生')+key('← →','5秒')+key('Y','視点')+key('B','戻る'):
    key('Space','停止 / 再生')+key('← →','5秒')+key('↑ ↓','速度')+key('V','視点')+key('Esc','戻る'))+
    '</div></div>'
}
export function photo(a) {
  const guide=a.gamepad?key('L','回転')+key('LT / RT','距離')+key('A','撮影')+key('B','戻る'):
    key('ドラッグ','回転')+key('ホイール','距離')+key('Tab','被写体')+key('H','表示')+key('Space','撮影')+key('Esc','戻る')
  return '<div class="photoGuide"><b>'+icon('camera')+'フォトモード</b><div class="keys">'+guide+'</div></div>'
}
