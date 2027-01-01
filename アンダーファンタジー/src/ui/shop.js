import {icon} from './icons.js'
import {GOODS,offer,maxHealth} from '../sim/items.js'
import {PINS,pinInfo} from '../sim/charms.js'
import {previewOffer,TRY_SECONDS} from '../sim/preview.js'
import {kbd,keybar,art,gold,close,btn,twinkles} from './parts.js'
import {tesseract} from './brand.js'

const lines=[
  'その剣、きらっと磨いてあげる！',
  '小さな実に、元気がぎっしり。',
  'ふわっ。届かなかったあの場所へ！',
  '壁の向こうからも、お金がすいっ。',
  'ひと振りで、星が飛び出すよ。',
  'ピコの大好物。ひとさじで勇気百倍！',
  '風より速く、さっと身をかわそう。',
  '戦うたびに、やさしい音色がするよ。',
  'ひんやり甘い、わたしの自信作。'
]
const step=(lv,n)=>'<span class="rank">'+Array.from({length:n},(_,j)=>'<i class="'+(j<lv?'filled':'')+'"></i>').join('')+'</span>'
function card(p,item) {
  const q=offer(p,item.key)
  return btn('item-'+item.key,
    `<span class="token">${icon(item.icon)}</span>
    <span class="product"><b>${item.name}</b>${item.instant?'<small>飲みきり</small>':step(q.lv,item.prices.length)}
    <span class="price">${q.full?icon('ok')+' 完成':gold(q.price)}</span></span>`,
    'item'+(q.full?' full':q.reason?' short':''),'aria-label="'+item.name+' '+(q.full?'強化ずみ':q.price+'ゴールド')+'"')
}

function pin(p,item) {
  const q=pinInfo(p,item.id)
  const price=q.worn?icon('ok')+' 装備中':q.owned?'所持':q.locked?icon('lock')+' '+(q.i+1)+'-3':gold(item.price)
  return btn('pin-'+item.id,
    '<span class="token">'+icon(item.icon)+'</span><span class="product"><b>'+item.name+'</b><small>'+
    item.gift+'</small><span class="price">'+price+'</span></span>',
    'item brooch'+(q.worn?' worn':'')+(q.locked?' shut':''))
}

export function shop(app) {
  const p=app.game.data
  const pins=!!app.shopPins
  const tab=btn('rack',icon(pins?'shop':'star')+(pins?'いつもの道具':'星飾り')+kbd(app.pad?'X':'R'),'rack')
  const tryout=btn('preview',icon('hour')+TRY_SECONDS+'秒おためし'+kbd(app.pad?'Y':'T'),'tryout','title="買った未来を無料で体験。終わると今の時間に戻るよ"')
  return `<div class="rift" aria-hidden="true"><div></div><div></div><div></div></div>${twinkles(38)}
  <section class="market">
    <div class="market-head"><span class="cube"><svg viewBox="0 0 100 100"><path id="wire" d="${tesseract(app.clock+1)}"/></svg></span>
    <h1>${pins?'星飾りの棚':'４次元ショップ'}</h1>${tab}${tryout}
    <div class="purse">${gold(p.gold)}</div>${close()}</div>
    <div class="shelf">
      <div class="seller">${art('mona')}
        <div class="talk"><b>モナ</b><span id="speech"></span></div>
      </div>
      <div class="stock${pins?' ornaments':''}">${pins?PINS.map(i=>pin(p,i)).join(''):GOODS.map(i=>card(p,i)).join('')}</div>
    </div>
    <div class="inspect" id="details"></div>
    <footer>${keybar(app)}<span class="life">${icon('heart')} ${p.hp/2} / ${maxHealth(p)/2}</span><span>${app.race?'ここでの買い物は回廊の中だけ有効':pins?'装備は1つまで　付け替えは無料':'お買い物中は時間が止まるよ'}</span></footer>
  </section>`
}

export function describe(app,k,receipt) {
  const p=app.game.data
  const tryout=document.querySelector('.tryout')
  tryout.disabled=!previewOffer(p,(app.shopPins?'pin-':'item-')+k)
  if(app.shopPins){
    const q=pinInfo(p,k)
    if(!q)return
    const {item,reason,worn,owned,locked}=q
    const action=worn?'はずす':owned?'装備する':'購入　'+gold(item.price)
    document.getElementById('details').innerHTML='<div class="item-info"><div><strong>'+item.name+'</strong><b>'+item.power+
      '</b></div><p>'+item.note+'</p></div>'+btn('buy',reason||action,'buy primary',reason?'aria-disabled="true"':'')
    document.getElementById('speech').textContent=receipt||(locked?item.gift+'を取り戻したら、また来てね。':item.say)
    return
  }
  const q=offer(p,k)
  if(!q)return
  const {item,lv,price,reason,effect}=q
  const slot=document.getElementById('details')
  const name=item.name+(item.instant?'':'　Lv.'+lv)
  slot.innerHTML=`<div class="item-info"><div><strong>${name}</strong><b>${effect}</b></div><p>${item.text}</p></div>
  ${btn('buy',reason||('購入　'+gold(price)),'buy primary',reason?'aria-disabled="true"':'')}`
  document.getElementById('speech').textContent=receipt||(
    keyForGreeting(app,k)?'いらっしゃい！ いいところで会えたね。':
    q.full?'これ以上ないくらい、ぴかぴか！':
    q.reason==='ハート満タン'?'今は元気いっぱいだね！':lines[GOODS.indexOf(item)])
}
const keyForGreeting=(app,k)=>k==='blade'&&app.game.nearMona&&app.game.data.levels.blade<5
