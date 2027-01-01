import {brand, icon} from './brand.js'
import {digits, clock} from '../math.js'
import {modeLabels} from '../profile.js'
import {DRILLS} from '../sim/practice.js'
import {lessons} from './training.js'

export const optionPages = [
  [
    ['table', '開始時の視点', ['ボール視点', '通常視点'], 'ゲーム中は V キーでいつでも切り替えられます。'],
    ['follow', 'フリッパーの左右', ['台に固定', '画面に合わせる'], 'ボール視点で下りを向いた時、画面左のフリッパーを左キーで動かします。'],
    ['slow', '打ち返しのスロー', ['オフ', 'オン'], '球がフリッパーに近づくと自動で時間がゆっくりになります。'],
    ['stroke', '短押しアシスト', ['オフ', 'オン'], '軽く押すだけでフリッパーが最後まで上がります。押す長さで加減する時はオフに。'],
    ['hints', '操作ガイド', ['オフ', 'オン'], '発射方法やフリッパーを押すタイミングを表示します。'],
    ['radar', 'ミニマップ', ['オフ', 'オン'], 'ボール視点で、銀球の位置と向きを表示します。'],
    ['vibration', 'ゲームパッドの振動', ['オフ', 'オン'], '振動に対応したゲームパッドで衝突の感触を伝えます。']
  ],
  [
    ['quality', '画質', ['自動', '軽量', '標準', '高精細'], '自動では描画速度に合わせて反射や3Dの解像度を調整します。'],
    ['motion', 'カメラの動き', ['おだやか', '標準', '強め'], '「おだやか」は傾きと加速時の画角の変化を抑えます。'],
    ['softer', '光の点滅を抑える', ['オフ', 'オン'], '衝突時の発光や火花、スピード線を控えめにします。'],
    ['dragon', 'ラッシュ中の龍', ['オフ', 'オン'], '龍星ラッシュに入ると、台のまわりを龍が飛びます。'],
    ['fullscreen', 'フルスクリーン', null, 'F11 または Alt ＋ Enter でも切り替えられます。']
  ],
  [
    ['master', '全体音量', 100, 'ゲーム内のすべての音を調整します。'],
    ['music', 'BGM', 100, 'タイトルとプレイ中の音楽を調整します。'],
    ['effects', '効果音', 100, '機械音やバンパーの音を調整します。'],
    ['mute', '消音', ['オフ', 'オン'], 'M キーでいつでも音のオン・オフを切り替えられます。'],
    ['preview', '効果音を試す', null, '発射、バンパー、フリッパー、ジャックポットを順に再生します。']
  ]
]

export const modeInfo = {
  arcade: '銀球3個で自己ベストを目指す',
  time: '120秒間、何度でも発射できる',
  practice: '球数無制限。場面を選んで何度でも打ち直せる'
}

export const keycap = name => '<kbd>' + name + '</kbd>'
export const row = (id, title, symbol = '', value = '', hint = '') => ({id, title, symbol, value, hint})

export function home(app) {
  const {mode} = app.settings
  const best = app.profile.best(mode)
  const saved = app.profile.slots[mode]
  return {
    before: `<div class="marquee">${brand()}</div>`,
    rows: [
      ...(saved ? [row('load','つづきから','play')] : []),
      row('start', saved ? '新しく始める' : 'ゲームスタート', saved ? 'loop' : 'play'),
      row('mode', 'モード', 'modes', modeLabels[mode], modeInfo[mode]),
      row('guide', '遊び方', 'book'),
      row('records', '記録とリプレイ', 'cup'),
      row('options', '設定', 'gear'),
      row('quit', '終了', 'power')
    ],
    after: `<div class="mode-intro">${saved ? '中断中　' + modeLabels[mode] + '　' + digits(saved.tape.score) + ' 点' : modeInfo[mode]}</div>`,
    extra: `<div class="top-record">${best ? icon('cup') + '<span>BEST</span><strong>' + digits(best) + '</strong>' : ''}</div>`
  }
}

export function options(app, tab) {
  const list = optionPages[tab].map(([id, name, values, hint]) => {
    if (!values) return row(id, name, id === 'fullscreen' ? 'full' : 'sound', '', hint)
    const v = +app.settings[id]
    const label = Array.isArray(values) ? values[v] : '<i class="meter"><i style="width:' + v + '%"></i></i>' + v
    return row(id, name, '', label, hint)
  })
  return {
    title: '設定', subtitle: 'OPTIONS',
    tabs: ['操作', '映像', 'サウンド'], rows: list.concat(row('back', '戻る', 'back')),
    hint: true
  }
}

function line(key, main, text = '') {
  return '<div class="rule"><div>' + key + '</div><section><strong>' + main + '</strong><p>' + text + '</p></section></div>'
}
export function help(app, tab) {
  const pad = app.pad
  const commands = [
    line(keycap(pad ? 'A' : 'Space'), '長押しして離すと発射', '緑で離すとボーナスを狙えます。最大までためると、右のらせんコースへ。'),
    line(keycap(pad ? 'LB' : '←') + ' ' + keycap(pad ? 'RB' : '→'), 'フリッパーで打ち返す',
      pad ? '左右のトリガーでも操作できます。' : '左右の Shift キーや A・D でも操作できます。'),
    line(keycap(pad ? 'A' : 'Space'), 'プレイ中はブースト', '満タンで再加速。片側のフリッパーを上げ、点線を見ながら同じ色の入口を狙えます。'),
    line(pad?'右スティック':keycap('Q W E'),'台をゆらしてコースをずらす',pad
      ? '左・上・右にはじきます。2秒で回復。台の上にある球が一緒に動きます。'
      : 'Q・E は左右、W は台の奥へ。ブーストが空でも使えます。2秒で回復。'),
    line(keycap(pad ? 'Y' : 'V'), 'ボール視点 ⇄ 通常視点', app.settings.follow
      ? 'ボール視点では、球が手前に戻る時の見た目に左右の操作が合います。'
      : '左右は台に固定されています。設定でボール視点の見た目に合わせられます。'),
    line(keycap(pad ? 'X' : 'C'), '追いかける球を変更', 'マルチボール中に、次の生き残っている銀球へ切り替えます。'),
    line(keycap(pad ? 'START' : 'Esc'), '一時停止・中断して保存', pad
      ? 'メニューは A で決定、B で戻ります。中断した試合はタイトルから再開できます。'
      : '中断した試合はタイトルから再開。F11 で全画面、F12 で撮影、M で消音。')
  ]
  const rules = [
    line('01', '上段の3レーンで倍率アップ', '3本そろうたびに1段階アップ。最大5倍。発射後は光るレーンでボーナス。'),
    line('02', 'バンパーを3色点灯', '青・金・赤で3球同時の「龍星ラッシュ」。残り1球になるまで得点が2倍。'),
    line('03', '左はループ、右はスパイラル', 'ラッシュ中に左右どちらかの入口を抜けると、ジャックポットで5万点以上！'),
    line(pad ? keycap('A') : keycap('Space'), '頂上の龍門に合わせて押す', '緑で6,000点、金色なら15,000点。立体コースではブーストを消費しません。'),
    line('04', 'ブーストでピンチを脱出', 'バンパーや側面の的に計5回当てて再充電。片側の的を3枚そろえても満タンに。'),
    line('05', '落球に注意', 'アーケードは3球勝負。発射後9秒以内の落球は1回だけ自動で再発射します。')
  ]
  const pointer = [
    line('左クリック', '左のフリッパー', 'プレイ中は左右のマウスボタンを同時押しできます。'),
    line('右クリック', '右のフリッパー'),
    line('長押し', '発射待ちの時にためる', 'マウスのボタンを離すと発射します。'),
    line('中央ボタン', 'ブースト・龍門ボーナス', '画面下のブースト表示や龍門ゲージもクリックできます。'),
    line('タッチ', '画面の左右で打ち返す', '中央下で発射とブースト。画面上の視点・一時停止ボタンも使えます。'),
    line('リプレイ', '再生バーをドラッグして移動', '見せ場に飛んで「ここから練習」を押すと、その場面を自分で遊べます。')
  ]
  const study = [
    line(keycap(pad ? '↑' : 'T'), '練習する場面を選ぶ', 'タイトルでモードを「練習」にすると、打ち返しや龍星ラッシュから始められます。'),
    line(keycap(pad ? '↓' : 'R'), '練習中に約3秒巻き戻す', '続けて押すと約30秒前まで戻れます。視点を切り替えてコースを確認しましょう。'),
    line(keycap(pad ? 'A' : 'Space'), '練習を再開・リプレイを一時停止', '「記録とリプレイ」で最高得点と前回のプレイを見直せます。'),
    line(keycap('←') + ' ' + keycap('→'), 'リプレイを5秒戻す・進める', '上下で再生速度を変更。0.5倍から4倍まで選べます。'),
    line(keycap(pad ? 'X' : 'C'), '次の見せ場に移動', 'コース突入やジャックポットの直前へ。再生中も視点を変更できます。'),
    line(keycap(pad ? 'RB' : 'R'), '見ていた場面を自分でプレイ', (pad ? '↑' : 'T') +
      ' で再挑戦。一時停止から元のデモやリプレイに戻れます。')
  ]
  const photos = [
    line(keycap(pad?'START':'F2'),'フォトモード',pad?'一時停止から選びます。リプレイ中は LB で開けます。'
      :'プレイ中やリプレイ中に時間を止めます。一時停止のメニューからも選べます。'),
    line(pad?'スティック':keycap('↑ ↓ ← →'),'好きな角度から見る',pad?'LT で縮小、RT で拡大。LB で元の構図に戻ります。'
      :'ドラッグでも回転します。ホイールか − ＋ でズーム。R で元の構図に戻ります。'),
    line(keycap(pad?'Y':'V'),'銀球の目線から見回す','もう一度押すと台全体に戻ります。'),
    line(keycap(pad?'X':'C'),'被写体を切り替える','銀球を1球ずつ選べます。ラッシュ中は空を飛ぶ龍も選べます。'),
    line(keycap(pad?'A':'F12'),'操作表示のない写真を保存', (pad?'RB':'H')+' で操作表示を隠せます。写真はピクチャ内の「ピンボーラー」へ。'),
    line(keycap(pad?'B':'Esc'),'撮影を終える','プレイ中は一時停止メニューへ、リプレイ中は見ていた場面に戻ります。')
  ]
  const tabs = [pad ? 'ゲームパッド' : '基本操作', '得点とルール', 'マウス・タッチ', '練習・再生','撮影']
  return {
    title: '遊び方', subtitle: 'HOW TO PLAY', tabs,
    before: '<div class="rules">' + [commands, rules, pointer, study, photos][tab].join('') + '</div>',
    rows: [row('guideNext', tabs[(tab + 1) % tabs.length], 'right'),
      row('back', '戻る', 'back')], actions: true
  }
}

export function pause(app) {
  const scene = app.practice?.scene
  const m = app.match
  const canSave = app.recorder?.available && (m.stats.launches || m.charging)
  return {
    title: '一時停止', subtitle: 'PAUSE',
    before: '<div class="brief">' + modeLabels[app.match.mode] + '<b>' + digits(app.match.score) + '</b></div>',
    rows: [
      row('resume', 'ゲームに戻る', 'play'),
      row('photo', 'フォトモード', 'camera'),
      ...(scene ? [row('study','同じ場面をやり直す','loop'),
          row('returnToReplay',app.returnPoint?.page==='demo' ? 'デモに戻る' : 'リプレイに戻る','film')] :
        app.practice ? [row('training','練習を選ぶ','modes')] : []),
      row('guide', '遊び方', 'book'),
      row('options', '設定', 'gear'),
      ...(canSave ? [row('suspend','中断して保存','film')] : []),
      ...(!scene ? [row('retry', '最初からやり直す', 'loop')] : []),
      row('home', 'タイトルへ', 'home')
    ]
  }
}

export function training() {
  const rows = DRILLS.map(id => {
    const {title,icon,hint} = lessons[id]
    return row(id,title,icon,'',hint)
  })
  rows.push(row('back','戻る','back','','練習を変えずに戻ります。'))
  return {
    title:'練習を選ぶ', subtitle:'PRACTICE',
    before:'<aside class="course"><canvas width="472" height="448" aria-label="最初の球の軌道"></canvas>' +
      '<strong></strong></aside>',
    rows, hint:true
  }
}

export function confirm(action, app) {
  if (action === 'suspend') {
    const {mode} = app.match
    const old = app.profile.slots[mode]
    return {
      title:'中断データを上書きしますか？', subtitle:'CONFIRM',
      before:'<div class="brief">保存済み　' + modeLabels[mode] + '<b>' + digits(old.tape.score) + '</b></div>',
      rows:[row('back','キャンセル','back'),row('yes','上書きして中断','film')], actions:true
    }
  }
  const quit = action === 'quit'
  const reset = action === 'retry'
  return {
    title: quit ? 'ゲームを終了しますか？' : reset ? '最初からやり直しますか？' : 'タイトルに戻りますか？',
    subtitle: 'CONFIRM',
    before: quit ? '' : '<div class="brief">プレイ中の記録は保存されません。</div>',
    rows: [row('back', 'キャンセル', 'back'), row('yes', quit ? '終了' : reset ? 'やり直す' : 'タイトルへ', quit ? 'power' : reset ? 'loop' : 'home')],
    actions: true
  }
}

export function records(app, tab) {
  const mode = tab ? 'time' : 'arcade'
  const data = app.profile.records[mode]
  const last = app.profile.tape(mode), best = app.profile.tape(mode, true)
  const rows = []
  if (best) rows.push(row('bestReplay', '最高得点を再生', 'cup'))
  if (last) rows.push(row('lastReplay', '前回を再生', 'film'))
  rows.push(row('back', '戻る', 'back'))
  const body = Array.from({length: 5}, (_, i) => {
    const s = data[i]
    const date = s ? new Date(s.date).toLocaleDateString('ja-JP') : '―'
    return `<tr><td>${i + 1}</td><td>${s ? digits(s.score) : '―'}</td>
      <td>${s?.chain ?? '―'}</td><td>${s?.rushes ?? '―'}</td><td>${date}</td></tr>`
  }).join('')
  const empty = data.length ? '' : '<div class="no-score">ゲームを最後まで遊ぶと、ここに記録が残ります。</div>'
  return {
    title: '記録とリプレイ', subtitle: 'RANKING', tabs: ['アーケード', 'タイムアタック'],
    before: '<table class="ranks"><thead><tr><th>順位</th><th>スコア</th><th>コンボ</th><th>ラッシュ</th><th>日付</th></tr></thead><tbody>' +
      body + '</tbody></table>' + empty, rows, actions: true
  }
}

export function results(app) {
  const m = app.match, s = m.stats
  const record = app.result.record
  const label = record ? '自己ベスト更新！' : modeLabels[m.mode]
  const stats = [['プレイ時間', clock(Math.floor(m.time))], ['最大コンボ', s.chain], ['立体コース', s.left + s.right + s.hyper],
    ['打ち返し', s.strikes], ['龍門ボーナス',s.rings], ['うち PERFECT',s.perfect],
    ['龍星ラッシュ', s.rushes], ['ジャックポット', s.jackpots]]
  const replay = app.tape ? [row('review', 'リプレイ', 'film')] : []
  return {
    title: m.mode === 'time' ? 'タイムアップ' : 'ゲームセット', subtitle: 'RESULT',
    before: `<div class="summary ${record ? 'best' : ''}">
      <small>${record ? icon('cup') : ''}${label}</small><strong>${digits(m.score)}</strong>
      <div class="stats">${stats.map(([k,v]) => '<div>' + k + '<b>' + v + '</b></div>').join('')}</div>
    </div>`,
    rows: [row('again', 'もう一度', 'loop'), ...replay, row('home', 'タイトルへ', 'home')], actions: true
  }
}

export function replayEnd(app) {
  return {
    title: 'リプレイ終了', subtitle: 'REPLAY',
    before: '<div class="brief">' + modeLabels[app.match.mode] + '<b>' + digits(app.match.score) + '</b></div>',
    rows: [row('repeat', 'もう一度見る', 'loop'), row('study','最後の場面を練習','play'), row('back', '戻る', 'back')]
  }
}
