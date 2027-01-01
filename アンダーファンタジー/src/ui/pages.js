import {brand} from './brand.js'
import {icon} from './icons.js'
import {gold,kbd,btn,row,back,close,keybar,art,frame,twinkles} from './parts.js'
import {shop} from './shop.js'
import {atlas,records} from './journal.js'
import {raceLink,racePage,raceMap,raceResult} from './circuit.js'
import {PINS} from '../sim/charms.js'
import {timeString} from '../math.js'
import {LANDS,code,nameOf,isArena,landOf,COUNT,SHARDS,earnedLamps,shardCount,OUTFITS} from '../sim/lands.js'
import {MODES,mode,maxHealth} from '../sim/items.js'
import {actions} from '../sim/keys.js'

const stars=bits=>[1,2,4].map(bit=>icon(bits&bit?'pinkstar':'dimstar')).join('')
const selected=p=>p.run.result?'クリア':p.run.lamp>=0?'ランタン '+(p.run.lamp+1):'入口'
const where=p=>code(p.stage)+'　'+nameOf(p.stage)
const badge=p=>'<div class="book-count">'+icon('lantern')+earnedLamps(p)+' / 4　'+icon('pinkstar')+shardCount(p)+' / '+SHARDS+'</div>'

function home(app) {
  const p=app.profile.preview()
  return `<div class="title-bg">${art('title')}</div>
    <section class="title">
      ${art('title','cover')}${twinkles()}
      <div class="front">
        ${brand()}
        <div class="title-menu">
          ${btn('start',icon('play')+'<span>'+(p?'つづきから':'冒険をはじめる')+'</span>'+icon('spark'),'primary start')}
          ${row('books','冒険の書','book','その'+(app.settings.slot+1))}
          ${row('guide','遊び方','help')}
          ${row('settings','設定','gear')}
          ${row('quit','終了','quit')}
        </div>
        ${p?'<p class="title-place">'+icon('lantern')+where(p)+'　'+selected(p)+'</p>':''}
        <div class="keybar"><span>${app.pad?kbd('十字'):kbd('↑')+kbd('↓')} 選択</span>
        <span>${kbd(app.pad?'A':'Enter')} 決定</span>
        <span>${kbd(app.pad?'X':'D')} デモ</span></div>
      </div>
    </section>`
}
function books(app) {
  const slots=app.profile.slots.map((s,i)=>{
    const p=s?.data
    const stamp=p?new Date(p.stamp):null
    const date=p?[stamp.getFullYear(),stamp.getMonth()+1,stamp.getDate()].join('/'):''
    const title=p?where(p):'はじめから'
    const sub=p?mode(p).name+'　'+timeString(p.stats.time)+'　'+date:'新しい冒険を始める'
    return btn('slot-'+i,`<span class="slot-label">冒険の書<b>その${i+1}</b></span>
      ${p?art(LANDS[landOf(p.stage)].id):'<span class="noart">'+icon('book')+'</span>'}
      <span class="slot-copy"><b>${title}</b><small>${sub}</small></span>
      ${p?badge(p):'<span class="book-count">空き</span>'}${icon('next')}`,'slot')
  }).join('')
  return frame('冒険の書',`<div class="slots">${slots}</div><p>モナのお店で買ったものや集めた星は、自動で保存されます。</p>${keybar(app)}`,'bookpage')
}

function startPage(app) {
  return frame('冒険のはじまり',`<p class="preface">小さな剣士ルウと、おとも星のピコ。<br>4つの灯を探しに、ランタンを持って洞窟の奥へ！</p>
    <div class="modes">${MODES.map((m,i)=>btn('mode-'+m.key,icon(['heart','sword','star'][i])+
      '<b>'+m.name+'</b><p>'+m.text+'</p><span>'+icon('heart')+' × '+m.hearts+'</span>','mode-card')).join('')}</div>
    <p>冒険の書 その${app.settings.slot+1}　・　倒されても集めたお金と装備はなくなりません。</p>${keybar(app)}`,'choose')
}
function confirm(title,text,id,action='決定') {
  return frame(title,`<p class="ask">${text}</p><div class="pair">${btn('back','やめる','soft')}${btn(id,action,'primary')}</div>`,'confirm')
}
function pause(app) {
  const p=app.game.data
  return frame('ひとやすみ',`<p class="place">${where(p)}　・　${mode(p).name}</p>
    <div class="pause-grid">
      ${btn('back',icon('play')+'冒険に戻る','primary')}
      ${row('photo','写真を撮る','camera','F2')}
      ${row('shop','４次元ショップ','shop')}
      ${row('map',app.race?'回廊の記録':'地図','map')}
      ${row('wardrobe','着替え','star')}
      ${row('guide','遊び方','help')}
      ${row('atlas','魔物図鑑','book',app.pad?'':'B')}
      ${row('records','冒険日誌','lantern')}
      ${row('settings','設定','gear')}
      ${row('home',app.race?'回廊を出る':app.practice?'タイトルへ（保存なし）':'保存してタイトルへ','home')}
    </div>
    <p>${app.race?'４次元回廊　第'+(app.race.leg+1)+'戦':'再開地点　'+selected(p)}　／　${timeString(p.stats.time)}</p>${keybar(app)}`,'pause')
}
function mapPage(app) {
  const p=app.game.data
  const rows=LANDS.map((z,i)=>`<div class="map-line">
    <div class="region">${art(z.id)}<span>${z.name}</span></div>
    ${z.trials.concat(z.guard).map((n,j)=>{
      const k=3*i+j,active=p.stage===k,locked=p.unlocked<k
      const mark=locked?icon('lock'):j===2?icon('lantern'):stars(p.stars[k])
      const tip=active&&!p.run.result?'現在地':p.cleared.includes(k)?timeString(p.times[k]):locked?'':'未踏'
      return btn('gate-'+k,`<span><small>${code(k)}</small> ${locked?'？？？':n}</span>
        <span class="collected">${mark}<em>${tip}</em></span>`,'map-node'+(active?' here':'')+(locked?' locked':''),locked?'disabled':'')
    }).join('')}</div>`).join('')
  return frame('星灯りの地図',`<div class="map-routes">${rows}</div><div class="summary">${badge(p)}${p.complete?raceLink(p):'<p>訪れた場所へ、いつでも戻れます。</p>'}</div>${keybar(app)}`,'map-page')
}
function wardrobe(app) {
  const p=app.game.data,count=shardCount(p)
  return frame('星のお仕立て屋',`<div class="wardrobe">${OUTFITS.map((o,i)=>{
    const locked=count<o.need
    return btn('color-'+i,
      '<span style="--hood:#'+o.hood.toString(16)+';--cloth:#'+o.scarf.toString(16)+'" class="swatch"><b></b></span><b>'+o.name+
      '</b><small>'+(locked?icon('lock')+' あと'+(o.need-count)+'個':i===p.outfit?icon('ok')+' 着用中':'着替える')+'</small>',
      'dress'+(locked?' locked':''),locked?'disabled':'')
  }).join('')}</div><p>${icon('pinkstar')}　星のかけら　${count} / ${SHARDS}　　集めると新しい服がもらえます。</p>${keybar(app)}`,'dress-page')
}
export const OPTIONS=[
  ['master','全体の音量'],['music','音楽'],['effects','効果音'],['muted','消音'],
  ['quality','画質',['自動','軽い','標準','きれい']],['touch','タッチボタン',['自動','表示','非表示']],
  ['hints','操作ヒント'],['numbers','ダメージ表示'],['shake','画面の揺れ'],['glitter','光の演出'],['rumble','ゲームパッド振動']
]
function prefs(app) {
  const s=app.settings
  const items=OPTIONS.map(([key,label,choices])=>{
    const v=s[key]
    const value=choices?choices[v]:typeof v==='boolean'?(v?'オン':'オフ'):v+'%'
    return btn('set-'+key,'<span>'+label+'</span><span>'+icon('prev')+'<b>'+value+'</b>'+icon('next')+'</span>','entry')
  })
  items.push(btn('keys','キーの割り当て '+icon('next'),'entry rekey'))
  return frame('設定',`<div class="prefs">${items.join('')}</div>
    <p>左右キーで変更　・　マウスでは項目の左右をクリック</p>${keybar(app)}`,'settings')
}
function keyboard(app) {
  return frame('キーの割り当て',`<div class="prefs">${actions.map(([id,label])=>btn('bind-'+id,
    label+(app.binding===id?'<b>入力待ち…</b>':kbd(app.settings.keys[id])),'entry')).join('')}</div>
    <p>${app.binding?'使いたいキーを押してください。Esc でキャンセルできます。':'重複したキーは自動で交換します。'}</p>
    <div class="pair">${btn('reset-keys','初期設定に戻す','soft')}${back()}</div>`,'settings')
}

function guide(app) {
  const a=app.settings.keys
  const intro=`<ol class="basics">
    <li>${icon('sword')}<div><b>洞窟を右へ進もう</b><p>${kbd(a.jump)} でジャンプ。${kbd(a.attack)} は押しっぱなしで3連撃。敵の光弾は剣で弾き返せるよ。</p></div></li>
    <li>${icon('coin')}<div><b>お金を拾ってパワーアップ</b><p>${kbd(a.shop)} で時間を止めて４次元ショップへ。${kbd('T')} で12秒だけ無料でおためし。ボスを倒すと ${kbd('R')} の棚に星飾りが並ぶよ！</p></div></li>
    <li>${icon('lantern')}<div><b>ランタンと光の門</b><p>道のランタンに近づくと全回復、再開地点を更新。右端の光の門で ${kbd(a.up)} または Enter を押すと次へ。</p></div></li>
    <li>${icon('pinkstar')}<div><b>星のかけらを探そう</b><p>探索コースには3個ずつ。集めると「ひとやすみ」の着替えが増えるよ。見逃したら地図から再挑戦！</p></div></li>
  </ol>`
  const keys=[...actions.map(([k,label,,alt])=>[label,kbd(a[k])+(a[k]!==alt&&app.input.action(alt)===k?' '+kbd(alt):'')]),
    ['決定・門に入る',kbd('Enter')],['ひとやすみ',kbd('Esc')],['写真館／撮影',kbd('F2')+' '+kbd('F12')],['全画面切り替え',kbd('F11')]]
  const controls=`<div class="keylist">${keys.map(([k,v])=>'<div>'+k+'<span>'+v+'</span></div>').join('')}</div>
  <p>ゲームパッド　十字・左スティックで移動　A ジャンプ　X 剣　B ダッシュ　Y 魔法<br>RB 店　店内で X 棚の切替・Y おためし　LB 地図　上で門へ　メニューで一時停止</p>`
  const skill=`<ol class="basics">
    <li>${icon('wing')}<div><b>高く跳ぶ、下に降りる</b><p>ジャンプ長押しで高く。浮いた足場で下＋ジャンプを押すと、下へ。キノコは踏むと跳ねるよ。風の柱では下を押すと降りられる。</p></div></li>
    <li>${icon('cape')}<div><b>予告が見えたらダッシュ</b><p>赤い「！」や床の印が攻撃の合図。${kbd(a.dash)} ですり抜けよう。空中でも着地までに1回使えるよ。</p></div></li>
    <li>${icon('sword')}<div><b>斬り上げと急降下</b><p>上＋攻撃で高い敵を狙おう。空中で下＋攻撃なら急降下。敵に当たると踏み台にして、ふたたびジャンプ！</p></div></li>
    <li>${icon('wand')}<div><b>星魔法で遠くの敵を狙う</b><p>${kbd(a.magic)} で魔力を1つ消費。魔力は時間で少しずつ、剣を当てるともっと早くたまるよ。</p></div></li>
  </ol>`
  const tabs=['冒険の流れ','操作方法','戦いのコツ']
  return frame('遊び方',`<div class="tabs">${tabs.map((v,i)=>btn('tip-'+i,v,i===app.guide?'current':'')).join('')}</div>
    <div class="notes">${[intro,controls,skill][app.guide]}</div>
    <div class="keybar">${kbd('←')}${kbd('→')} ページ切替　${kbd('Esc')} 戻る</div>`,'guide')
}

function result(app){
  const p=app.game.data,{run:r}=p, z=LANDS[landOf(p.stage)]
  const record=[['時間',timeString(r.time)],['集めた金貨',gold(r.income)],['倒した敵',r.defeated.length+' 体'],['連続ヒット',r.bestChain]]
  const boss=isArena(p.stage)
  return frame('ステージクリア！',`
    <div class="award">${twinkles(13)}<b>${where(p)}</b><span>${boss?icon('lantern')+' '+z.stone+'を取り戻した！':stars(p.stars[p.stage])}</span></div>
    ${boss?'<p class="after">'+z.farewell+'</p><p class="arrival">'+icon(PINS[landOf(p.stage)].icon)+' 星飾りの棚に「'+PINS[landOf(p.stage)].name+'」が並んだよ</p>':''}
    <div class="results">${record.map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')}</div>
    <div class="pair">${btn('map',icon('map')+' 地図','soft')}${btn('next',p.stage===COUNT-1?'エンディングへ':'次のステージへ '+icon('next'),'primary')}</div>
    ${btn('home',app.practice?'タイトルへ（保存なし）':'保存してタイトルへ','link')}`,'results-page','',false)
}
function ending(app) {
  const p=app.game.data, all=shardCount(p)===SHARDS
  return `<div class="title-bg">${art('dawn')}</div><section class="title end">
  ${art('dawn','cover')}${twinkles()}<div class="letter"><span>${icon('star')}</span>
  <h1>${all?'夜明けの羽':'星灯りの帰り道'}</h1>
  <p>「おかえり、ルウ。ピコも！」<br>モナがふたりを迎えるころ、<br>空へと昇った4つの灯が、<br>洞窟の小さな窓を照らしました。</p>
  <p>${all?'24の星が、ふたりの背中に<br>小さな光の羽を贈りました。':'まだ見ぬ星を探す旅は、<br>明日もきっと続きます。'}</p>
  ${badge(p)}
    ${raceLink(p)}
    <div class="pair">${btn('map','地図へ','soft')}${btn('home','タイトルへ','primary')}</div>
  </div></section>`
}
export function pageHTML(app) {
  const p=app.game?.data
  if(app.race){
    if(app.page==='map')return raceMap(app)
    if(app.page==='result'||app.page==='lost')return raceResult(app)
  }
  switch(app.page) {
    case 'home':return home(app)
    case 'choose':return startPage(app)
    case 'books':return books(app)
    case 'book':return frame('冒険の書 その'+(app.book+1),`<p class="place">${where(app.profile.preview(app.book))}</p>
      <div class="stack">${btn('continue','つづきから','primary')}${btn('new','はじめから','soft')}${back()}</div>`,'confirm')
    case 'replace':return confirm('新しい冒険','冒険の書 その'+(app.book+1)+' の記録を上書きします。<br>冒険を始めると元には戻せません。','replace-yes','難易度を選ぶ')
    case 'quit':return confirm('おしまい','ゲームを終了しますか？','bye','終了する')
    case 'pause':return pause(app)
    case 'race':return racePage(app)
    case 'withdraw':return confirm('回廊を出る','今回の挑戦を終えて、本編に戻ります。<br>途中の記録や回廊での買い物は残りません。','race-exit','回廊を出る')
    case 'atlas':return atlas(app)
    case 'records':return records(app)
    case 'map':return mapPage(app)
    case 'travel':return confirm('地図から移動',where({stage:app.gate})+' の入口に移動します。<br>持ち物と星はそのまま。敵や宝箱は元に戻ります。','travel-yes','移動する')
    case 'guide':return guide(app)
    case 'settings':return prefs(app)
    case 'keys':return keyboard(app)
    case 'shop':return shop(app)
    case 'wardrobe':return wardrobe(app)
    case 'result':return result(app)
    case 'ending':return ending(app)
    case 'lost':return frame('もうひといき！',`<p class="ask">お金も装備も、そのままで大丈夫。<br>ハートを回復して、${selected(p)}から再挑戦しよう。</p>
      <div class="stack">${btn('retry','もう一度','primary')}${btn('map','地図から選ぶ','soft')}${btn('home',app.practice?'タイトルへ（保存なし）':'保存してタイトルへ','link')}</div>`,'confirm','',false)
    default:return ''
  }
}
