import {icon,insignia} from './icons.js'
import {clock,pad,clamp} from '../math.js'
import {mission,MODES,DIFFICULTY,CONTROL_NAMES,SKIES,MISSIONS} from '../sim/missions.js'
import {LIVERIES} from '../render/airframe.js'

const names=DIFFICULTY.map(d=>d.name)
const paints=LIVERIES.map(l=>l.name)
const areas=MISSIONS.map(m=>m.zone)
const onOff=['オフ','オン']
const percentages=Array.from({length:11},(_,i)=>i*10+'%')
export const key=(text,label='')=>'<span class="shortcut"><kbd>'+text+'</kbd>'+label+'</span>'
const item=(id,svg,title,en='',css='')=>
  '<button type="button" class="entry '+css+'" data-act="'+id+'">'+icon(svg)+'<b>'+title+'</b>'+
  (en?'<em>'+en+'</em>':'')+icon('chevron')+'</button>'
const utility=(id,svg,label)=>'<button class="utility" data-act="'+id+'">'+icon(svg)+label+'</button>'
const header=(title,en,back=true)=>'<header>'+(back?'<button data-act="back" class="back" aria-label="戻る">'+icon('back')+'</button>':insignia)+
  '<h2>'+title+'</h2><i></i><span>'+en+'</span></header>'
const best=(label,s)=>'<div class="best">'+icon('medal')+'<span>'+label+'</span><b>'+pad(s,6)+'</b></div>'
const help=(a,change=true,back=true)=>'<div class="keys">'+
  (a.gamepad?key('↕','選択')+(change?key('↔','変更'):'')+key('A','決定')+(back?key('B','戻る'):''):
    key('↑ ↓','選択')+(change?key('← →','変更'):'')+key('Enter','決定')+(back?key('Esc','戻る'):key('F11','全画面')))+'</div>'
const footer=(a,change,back)=>'<footer>'+help(a,change,back)+'</footer>'
const metric=(name,text,unit='')=>'<div class="metric"><span>'+name+'</span><b>'+text+'</b><small>'+unit+'</small></div>'
const flag=(letter,color='')=>'<span class="rank '+color+'">'+(letter||'–')+'</span>'
export const formatTime=t=>clock(t)+'.'+pad(Math.floor(t*100)%100)
export const MODE_NAMES={
  campaign:['キャンペーン','CAMPAIGN'],
  battle:['フリーバトル','FREE BATTLE'],
  flight:['フリーフライト','FREE FLIGHT'],
  school:['飛行訓練','TRAINING']
}

function home(a) {
  const saved=a.profile.checkpoint
  return '<section class="page home">'+
    '<div class="brand">'+insignia+'</div>'+
    best('BEST SCORE',a.profile.stats.best)+
    '<div class="hero"><h1 aria-label="ドッグファイター"><span>ドッグ</span><span>ファイター</span></h1></div>'+
    '<nav class="sorties" aria-label="ゲームモード">'+
      item('campaign','jet','キャンペーン',saved?'M '+pad(saved.stage+1)+' から':'CAMPAIGN')+
      item('battle','target','フリーバトル','FREE BATTLE')+
      item('flight','horizon','フリーフライト','FREE FLIGHT')+
      item('school','book','飛行訓練','TRAINING')+
    '</nav>'+
    '<footer><nav class="utilities">'+utility('records','medal','戦績')+utility('settings','settings','設定')+
    utility('controls','gamepad','操作方法')+utility('demo','demo','デモ飛行')+utility('quit','exit','終了')+'</nav>'+
    help(a,false,false)+'</footer></section>'
}
function option(id,label,current,choices,extra='') {
  return '<button type="button" class="option '+extra+'" data-act="set-'+id+'" data-count="'+choices.length+'">'+
    '<span>'+label+'</span><div><i data-delta="-1">'+icon('chevron')+'</i><b>'+choices[current]+'</b><i data-delta="1">'+icon('chevron')+'</i></div></button>'
}

function sortie(a) {
  const d=a.draft
  const rush=d.mode==='rush',ace=d.mode==='ace',campaign=d.mode==='campaign',battle=d.mode==='battle'||rush||ace,trial=d.mode==='trial',school=d.mode==='school'
  const m=mission(d)
  const stats=a.profile.stats
  const resume=campaign&&a.profile.checkpoint
  const types=MODE_NAMES[trial?'flight':battle?'battle':d.mode]
  const opts=[]
  let tag=m.zone
  let hints=m.tip||''
  let ex=''
  if(resume)opts.push(option('resume','進行状況',d.resume?1:0,['最初から','任務 '+pad(resume.stage+1)+' から']))
  if(battle)opts.push(option('battle','戦闘形式',ace?2:rush?1:0,['編隊戦','連続迎撃','エース対決']))
  if(!campaign&&!battle&&!school) {
    opts.push(option('flight','飛行モード',trial?1:0,['自由飛行','スカイゲート']))
    hints=trial?(a.gamepad?'LB':'R')+' 長押しで次のゲートへ低速で誘導。手動で加速して自己ベストに挑もう。':'撮影は一時停止メニューから。マウスでカメラを自由に動かせます。'
  }
  if (!campaign&&!school) {
    if(!trial)opts.push(option('stage','空域',d.stage,areas))
    opts.push(option('sky','空模様',d.sky,SKIES))
  }
  if(rush) {
    hints='3編隊ごとに隊長機が登場。機銃撃墜と連続撃墜を組み合わせて得点を伸ばそう。'
  } else if(ace) {
    hints='対戦順は ORCA、KITE、FALCON。相手がフレアを持つ間は1 km以内へ接近しよう。'
  } else if(battle) {
    opts.push(option('count','敵機数',d.count-1,Array.from({length:8},(_,i)=>(i+1)+' 機')))
    hints='FLR 装備の敵には 1 km 以内で発射。耐久を半分まで削るとフレアを封じられる。'
  }
  if((battle||campaign)&&!d.resume)opts.push(option('difficulty','難易度',d.difficulty,names))
  if(!school&&!d.resume)opts.push(option('assist','操縦',d.assist,CONTROL_NAMES))
  if(trial)opts.push(option('ghost','ゴースト',d.ghost,onOff))
  opts.push(option('paint','機体カラー',d.paint,paints))
  if(campaign) {
    ex='<div class="missionTrack">'+MISSIONS.map((q,i)=>'<span class="'+(i===d.stage?'current':i<d.stage?'done':'')+'">'+
      (i<d.stage?icon('check'):q.id)+'</span>').join('<i></i>')+'</div>'
    if(d.resume)ex+='<p class="resumeData">耐久 '+d.hp+'%　 /　'+names[d.difficulty]+'　 /　'+CONTROL_NAMES[d.assist]+'</p>'
  }
  if(trial) ex='<p class="resumeData">自己ベスト　'+(stats.gates[d.assist]?formatTime(stats.gates[d.assist]/1000):'--:--.--')+'</p>'
  if(school) {
    hints='基礎操縦から機銃、ミサイル、フレアまで、7つの課題を順番に練習します。'
    ex='<p class="resumeData">操縦アシストあり　 /　被弾ダメージなし</p>'
  }
  const heading=trial?'スカイゲート':school?'飛行訓練':ace?'エース対決':rush?'連続迎撃':battle?d.count+' 機を迎撃':campaign?m.title:'自由飛行'
  const meta=campaign?'MISSION  '+m.id+'   /   '+m.call:m.call
  const desc=school?'初めての飛行':rush||ace?'自己ベスト　'+pad(stats[d.mode],6):battle?'一戦限定の空中戦':campaign?'全4任務の連続作戦':trial?'22ゲート タイムトライアル':'自由飛行とタイムトライアル'
  return '<section class="page setup">'+header(types[0],types[1])+
    '<main class="choices '+(opts.length>6?'dense':'')+'"><div class="overline">'+desc+'</div>'+
    '<div class="optionList">'+opts.join('')+'</div>'+ex+
    item('launch','jet',d.resume?'任務を再開':'出撃する','LAUNCH','primary')+
    '<div class="choiceNote" id="note"></div></main>'+
    '<div class="intel"><div class="kicker">'+meta+'</div>'+
      '<h3>'+heading+'</h3><div class="meta">'+icon('map')+tag+'<i></i>'+icon('weather')+SKIES[m.sky]+
      (campaign?'<i></i>'+icon('target')+'敵機 '+m.count+' 機':'')+'</div>'+
      '<p>'+m.brief+'</p><p class="advice">'+hints+'</p>'+
    '</div>'+footer(a,true,true)+'</section>'
}
export const optionNotes={
  'set-battle':'編隊戦、3分間の連続迎撃、1対1のエース対決を選べます。',
  'set-ghost':'自己ベストの飛行を半透明の機体で再現します。記録は操縦方式別です。',
  'set-flight':'スカイゲートでは、22か所の通過タイムを競います。',
  'set-resume':'任務達成時に進行状況を自動保存します。',
  'set-difficulty':'難易度によって敵の強さとスコア倍率が変わります。',
  'set-count':'1機との一騎打ちから8機編隊まで選択できます。',
  'set-sky':'空の色、光の向き、雲の量が変わります。',
  'set-stage':'空域により出撃地点と地形が変わります。',
  'set-paint':'Astra 63 の機体塗装を変更します。飛行性能はどの色でも同じです。',
  'set-quality':'自動では描画時間に合わせて3D画質を調整します。',
  'set-rate':'自動は60 fpsを目標に、描画が重いときは30 fpsで画質を保ちます。',
  'set-flip':'W / S とスティックの上下を反転します。',
  'set-demo':'タイトル画面でしばらく待つと自動飛行が始まります。',
  'set-voice':'このPCに日本語の読み上げ音声がある場合に使用します。',
  'set-range':'重低音と音の強弱を調整します。夜間は低音とピークを抑えます。',
  'set-volume':'音楽を除くゲーム音と読み上げの全体音量です。',
  'set-engine':'エンジン、風、雨、雷、すれ違う機体の音量です。',
  'set-weapon':'自機と敵機の射撃、弾の通過、着弾、爆発の音量です。',
  'set-alarm':'警報とロック音の音量です。警報中は音楽を自動で抑えます。',
  'set-music':'メニューと飛行中の音楽の音量です。',
  audition:'約9秒で自機と敵機の射撃、命中、被弾、ミサイルを試聴できます。',
  'set-hud':'簡易表示ではレーダーや一部の計器を隠します。',
  'set-view':'次の出撃時の視点です。飛行中は V で切り替えます。',
  'set-stick':'スティックに触れなくても機体が動く場合は大きくします。'
}
export const assistNotes=[
  'A / D で傾けると旋回します。低空では自動で引き起こします。',
  'A / D でロール、S で旋回。操作を離すと約3秒で水平復帰します。',
  '自動水平復帰と地表への衝突防止がオフになります。'
]

function tabs(a,list) {
  return '<div class="tabs">'+list.map((t,i)=>'<button class="'+(i===a.tab?'active':'')+'" data-act="tab-'+i+'">'+t+'</button>').join('')+'</div>'
}
function settings(a) {
  const v=a.profile.settings
  const groups=[
    [['quality','画質',['自動','軽量','標準','高画質']],['rate','フレーム上限',['自動','30 fps','60 fps']],
      ['view','出撃時の視点',['後方','コックピット']],['hud','計器',['標準','簡易']],
      ['shake','画面の揺れ',onOff],['demo','タイトルの自動デモ',onOff]],
    [['flip','機首の上下反転',onOff],['stick','スティックの遊び',['小  8%','標準  15%','大  24%','特大  32%']],
      ['hints','操作ヒント',onOff],['caption','無線の字幕',onOff]],
    [['range','音響モード',['迫力','標準','夜間']],['volume','効果音全体',percentages],['engine','エンジン・風',percentages],
      ['weapon','兵装・爆発',percentages],['alarm','警報・ロック',percentages],['music','音楽',percentages],['voice','管制の音声',onOff]]
  ]
  const opts=groups[a.tab].map(([id,title,choices])=>option(id,title,v[id],choices)).join('')
  return '<section class="page curtain">'+header('設定','SETTINGS')+
    '<div class="sheet small '+(a.tab===2?'audio-options':'')+'">'+tabs(a,['表示','操作','サウンド'])+
    '<div class="optionList">'+opts+'</div>'+
    '<div class="choiceNote" id="note"></div><div class="actionLine">'+utility('fullscreen','crop','全画面切替')+
    (a.tab===2?utility('audition','speaker','効果音を試す'):'')+
    utility('back','check','設定を閉じる')+'</div></div>'+footer(a,true,true)+'</section>'
}

function controls(a) {
  const reverse=a.profile.settings.flip
  const pages=[
    [['W / S',reverse?'機首上げ / 下げ':'機首下げ / 上げ'],['A / D','左 / 右にロール'],['Q / E','左 / 右にヨー'],
    ['Shift / Ctrl','加速 / 減速'],['L','水平に戻す'],['R 長押し','目標を追尾'],
    ['Space','機銃を連射'],['F','追尾ミサイル'],['C','フレア'],['T / Tab','目標を変更'],
    ['V / B 長押し','視点切替 / 後方確認'],['Z 長押し','ズーム'],['H','計器を表示・非表示'],
    ['Esc / P','一時停止・再開'],['F11','全画面'],['F12','スクリーンショット']],
    [['左スティック','ピッチ / ロール'],['右スティック左右','ヨー'],['RT / LT','加速 / 減速'],['左押し込み','水平に戻す'],
    ['LB 長押し','目標を追尾'],['RB','目標を変更'],['A','機銃'],['X','ミサイル'],['B','フレア'],['Y','視点を変更'],
    ['右押し込み','ズーム'],['十字キー下','後方確認'],['十字キー上','計器を表示・非表示'],
    ['START','一時停止'],['十字キー','項目を選択 / 変更'],['A / B','決定 / 戻る']],
    [['橙色の円','ロック完了。F で発射'],['小さな丸','機銃の見越し照準'],['赤い矢印','画面外の敵の方向'],
    ['赤いひし形','飛来する誘導弾'],['レーダーの黄丸','選択中の敵機'],['S P D','速度とマッハ数'],['A L T','海面からの高度'],
    ['AGL','地面からの高度'],['GUN','機銃の熱。過熱時は冷却'],['MSL','残りのミサイル'],
    ['FLR','フレアの再使用までの時間'],['ARMOR','残り耐久。ゼロで撃墜'],
    ['FLR 装備','1 km 以内なら回避を阻止'],['ACE','耐久の高い隊長機'],
    ['緑の輪','補給門で耐久と弾薬を回復']]
  ]
  const notes=['矢印キーでも操縦できます。アシストでは A / D だけで旋回。ほかの操縦方式では翼を傾けて '+(reverse?'W':'S')+' で引き起こします。',
    '標準マッピングのゲームパッドに対応。接続後にボタンを押してください。','敵を正面にとらえ続けてロックします。敵の誘導弾が迫ったら C でフレアをまき、旋回して回避します。']
  return '<section class="page curtain">'+header('操作方法','CONTROLS')+
    '<div class="sheet wide">'+tabs(a,['キーボード','ゲームパッド','計器と戦闘'])+
    '<div class="bindings">'+pages[a.tab].map(([k,v])=>'<div><kbd>'+k+'</kbd><span>'+v+'</span></div>').join('')+'</div>'+
    '<p class="fineprint">'+notes[a.tab]+'</p></div>'+footer(a,false,true)+'</section>'
}

function records(a) {
  const s=a.profile.stats
  return '<section class="page curtain">'+header('戦績','FLIGHT LOG')+
    '<div class="sheet wide log"><div class="metricRow">'+metric('最高得点',pad(s.best,6))+metric('通算撃墜',s.totalKills,'機')+
      metric('機銃で撃墜',s.gunKills,'機')+metric('最大連続',s.combo,'機')+metric('全任務達成',s.clears,'回')+'</div>'+
    '<div class="statColumns"><section><div class="subhead">キャンペーン 個別最高記録</div>'+
      MISSIONS.map((m,i)=>'<div class="statLine"><em>'+m.id+'</em><span>'+m.title+'</span><b>'+pad(s.stages[i],6)+'</b>'+flag(s.ranks[i])+'</div>').join('')+
      '<div class="statLine"><span>連続迎撃</span><em>'+s.waves+' 編隊</em><b>'+pad(s.rush,6)+'</b></div>'+
      '<div class="statLine"><span>エース対決</span><em>1 対 1</em><b>'+pad(s.ace,6)+'</b></div>'+
      '</section><section><div class="subhead">スカイゲート 最速タイム</div>'+
      CONTROL_NAMES.map((name,i)=>'<div class="statLine"><span>'+name+'</span><b>'+(s.gates[i]?formatTime(s.gates[i]/1000):'--:--.--')+'</b></div>').join('')+
      '<div class="statLine"><span>編隊戦最高</span><b>'+pad(s.battle,6)+'</b></div>'+
      '<div class="statLine"><span>ハード最高</span><em>全任務達成</em><b>'+pad(s.campaign[2],6)+'</b></div></section></div>'+
    '<div class="actionLine"><p>出撃 '+s.sorties+' 回　　飛行 '+Math.floor(s.seconds/60)+' 分 '+s.seconds%60+' 秒</p>'+
      (a.profile.last?utility('lastReplay','demo','前回のリプレイ'):'<span>任務やレースの終了時に記録します</span>')+'</div></div>'+footer(a,false,true)+'</section>'
}

import {pause,photo,results,replay} from './overlays.js'
export const pages={home,sortie,settings,controls,records,pause,results,replay,photo}
