import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {GOODS} from '../../src/sim/items.js'
import {PINS} from '../../src/sim/charms.js'
import {LANDS,OUTFITS} from '../../src/sim/lands.js'
import {TRY_SECONDS} from '../../src/sim/preview.js'
import {icon,symbols} from '../../src/ui/icons.js'

const key=text=>'<kbd>'+text+'</kbd>'
const image=(id,caption)=>`<a class="snapshot" target="_blank" rel="noopener" href="./screens/${id}.png"><img src="./screens/${id}.png" alt="${caption}" loading="lazy" width="1080" height="608"></a>`
const first=[
  ['coins','金貨を追いかけよう','右へ進みながら金貨を3枚拾ったら、青いゼリーの手前で '+key('X')+' を長押し。飛び散った5枚も集めると、合計8Gになります。'],
  ['first-order','モナの店を呼び出そう',key('E')+' で時間が止まります。星くずの剣を選んで '+key('Enter')+' で購入。もう一度 '+key('E')+' を押して、最初のひと振りが8から11に上がるのを確かめましょう。'],
  ['sample','買った未来をのぞこう','妖精のブーツを選び '+key('T')+' で無料体験。空中でもう一度 '+key('Space')+' を押してみましょう。'+TRY_SECONDS+'秒後か '+key('Esc')+' で、魔物も金貨も元の位置に戻ります。']
]
const keys=[
  ['歩く・走る','← → ／ A D','十字キー・左スティック'],
  ['跳ぶ・高く跳ぶ','Space ／ Z','A'],
  ['剣で3連撃','X ／ J を長押し','X を長押し'],
  ['斬り上げ・空中で急降下','↑ ＋ X ・ ↓ ＋ X','上 ＋ X ・ 下 ＋ X'],
  ['すり抜ける','C ／ Shift','B'],
  ['星魔法','V ／ K','Y'],
  ['宝箱・右端の門','↑ ／ Enter','上'],
  ['４次元ショップ','E ／ Tab','RB'],
  ['店内で星飾りの棚へ','R','X'],
  ['おためし開始・店に戻る','T ・ E','Y ・ RB'],
  ['地図・一時停止','M ・ Esc','LB ・ メニュー'],
  ['決定・戻る','Enter ・ Esc','A ・ B']
]
const market=item=>`<article class="product" data-key="${item.key}" data-prices="${item.prices.join(',')}" data-max="${item.instant?99:item.prices.length}">
  <header>${icon(item.icon)}<div><h3>${item.name}</h3><span>${item.prices.map(n=>n+'G').join(' ▸ ')}</span></div></header>
  <p>${item.text}</p>
  <div class="tier"><button type="button" aria-label="${item.name}を減らす" data-step="-1">−</button>
  <output></output><button type="button" aria-label="${item.name}を増やす" data-step="1">＋</button>
  <b></b></div>
</article>`
const visits=['merchant','flight','bloom','echo']
const advice=[
  '点灯したランタンは新しい再開地点。空飛ぶ本を見かけたら、モナの前で '+key('Enter')+' を押しましょう。',
  '赤いキノコが大きなジャンプを手伝います。上の道を進むと、蜂蜜色の空に隠れた星が見つかります。',
  '風の柱で高い足場へ。下を通るときは '+key('↓')+' を押しながら進むと浮かずに通り抜けられます。',
  '光の弾が近づいたら剣で打ち返してみましょう。星明かりの奥では最後の守り手が待っています。'
]
const guide=`<!doctype html>
<html lang="ja"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>アンダーファンタジー ｜ モナの冒険ガイド</title>
<link rel="icon" href="../assets/icons/icon.png">
<link rel="stylesheet" href="./guide.css">
<script defer src="./planner.js"></script>
</head>
<body>${symbols()}
<header class="mast" id="top">
  <a href="#top"><img src="../assets/icons/icon.png" alt="" width="46" height="46">アンダーファンタジー</a>
  <nav><a href="#first">遊び方</a><a href="#keys">操作</a><a href="#memo">買い物メモ</a><a href="#world">洞窟案内</a></nav>
</header>
<main>
  <header class="cover">
    <img src="../assets/images/title.png" alt="洞窟の入口でランタンを掲げるルウと、おとも星のピコ">
    <div><small>UNDER FANTASY　✦　TRAVEL GUIDE</small>
    <h1>モナの<br>冒険ガイド</h1>
    <p>夜明けをなくした地下の国。<br>小さな剣士ルウとおとも星のピコが、<br>4つの灯を探しに出かけます。</p>
    <a class="start" href="#first">${icon('lantern')} 最初の冒険へ <span>↓</span></a></div>
  </header>
  <section id="first"><h2>${icon('sword')} はじめての8G</h2>
    <p>初めての冒険では、タイトルで ${key('Enter')} を押し、難易度「わくわく」を選んでもう一度 ${key('Enter')}。まずは練習するなら、タイトルで ${key('D')} を押してデモを始め、${key('Enter')} で交代しましょう。練習の内容は保存されません。</p>
    <div class="steps">${first.map(([id,title,body],i)=>`<article>${image(id,title)}<h3><em>${i+1}</em> ${title}</h3><p>${body}</p></article>`).join('')}</div>
  </section>
  <section id="keys"><h2>${icon('wing')} ルウの動かし方</h2>
    <div class="keys"><table><thead><tr><th>できること</th><th>キーボード</th><th>ゲームパッド</th></tr></thead>
    <tbody>${keys.map(([a,b,c])=>`<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`).join('')}</tbody></table>
    <aside>${image('photo-hero','星灯りの写真館で記念撮影')}
      <h3>星灯りの写真館</h3><p>${key('F2')} で世界を止め、ドラッグで回転、右ドラッグで移動、ホイールで拡大。${key('Tab')} でルウやモナ、近くの魔物にカメラを向けられます。</p>
      <p>${key('F12')} で「ピクチャ」の「アンダーファンタジー」に保存。${key('F11')} で全画面とウィンドウの切り替えができます。</p>
    </aside></div>
  </section>
  <section id="memo"><h2>${icon('shop')} モナの買い物メモ</h2>
    <p>初期装備から必要な金額を計算できます。左右のボタンで欲しい強さを決めてください。ゲームのセーブには影響しません。</p>
    <div class="checkout"><label>予算 <input id="budget" inputmode="numeric" type="number" value="8" min="0" max="9999999" step="1"> G</label>
      <output id="total" aria-live="polite"></output><button type="button" id="empty">選び直す</button></div>
    <div class="sets"><b>おすすめ</b><button data-set="blade">最初の一振り</button><button data-set="explore">高い場所へ</button><button data-set="magic">ピコと魔法</button></div>
    <div class="products">${GOODS.map(market).join('')}</div>
  </section>
  <section id="world"><h2>${icon('pinkstar')} 4つの灯と、不思議な洞窟</h2>
    <p>どのエリアも探索2コースと守り手の部屋が1つ。副道や高い足場にも寄り道して、探索コースごとに3つの星を見つけましょう。画像を選ぶと拡大できます。</p>
    <div class="land">${LANDS.map((l,i)=>`<article>${image(visits[i],l.name)}<h3><em>${i+1}</em> ${l.name}</h3>
    <p>${advice[i]}</p><details><summary>${l.stone}を取り戻すと</summary><div class="pin">${icon(PINS[i].icon)}<div><b>${PINS[i].name} ・ ${PINS[i].price}G</b><p>${PINS[i].note}</p></div></div></details></article>`).join('')}</div>
    <p>灯を取り戻したらショップで ${key('R')} を押して星飾りの棚へ。星飾りは一度に1つまで。購入済みのものは無料で付け替えられます。</p>
  </section>
  <section><h2>${icon('book')} 冒険の記録</h2>
    <div class="journal">${image('ui-atlas','ピコの魔物図鑑')}<div><h3>本を開こう</h3>
    <p>${key('B')} でピコの魔物図鑑を開けます。倒した魔物の姿をドラッグして回してみましょう。全13種類。冒険日誌には見つけた灯、連撃や金貨の記録が残ります。</p>
    <p>冒険の書は3冊、自動保存です。倒れても集めた金貨と強化は残ります。再開すると点灯したランタンか入口に戻ります。</p></div></div>
    <details><summary>星のかけらを集めたら</summary><p>${key('Esc')} の「着替え」から新しい色を選べます。</p><ul>${OUTFITS.map(o=>'<li>'+o.need+'個　'+o.name+'</li>').join('')}</ul></details>
    <details><summary>4つの灯を取り戻したら</summary><p>地図からモナの４次元回廊へ。体力と魔力を引き継いで守り手に4連勝すると、ピコが金色の冠をかぶります。回廊で使った金貨は本編に戻ると元通り。ダメージ1点ごとに2秒が加算されるので、回避も大切です。</p></details>
  </section>
</main>
<footer>${icon('star')} UNDER FANTASY　<a href="#top">冒険ガイドの先頭へ ↑</a></footer>
</body></html>`
const file=fileURLToPath(new URL('../../docs/guide.html',import.meta.url))
if(process.argv.includes('--check')){
  if(readFileSync(file,'utf8').replaceAll('\r\n','\n')!==guide+'\n')throw Error('Run npm run guide')
}else writeFileSync(file,guide+'\n')
