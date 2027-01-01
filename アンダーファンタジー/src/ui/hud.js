import {kbd,gold,btn} from './parts.js'
import {icon} from './icons.js'
import {dashWait,maxHealth,GOODS,offer} from '../sim/items.js'
import {LANDS,code,nameOf,SHARDS} from '../sim/lands.js'
import {clamp,number} from '../math.js'
import {Effects} from './spark.js'
import {PINS} from '../sim/charms.js'
import {penalty} from '../sim/circuit.js'
import {TRY_SECONDS} from '../sim/preview.js'
import {timeString} from '../math.js'

const pct=t=>(100*clamp(t,0,1)).toFixed(2)+'%'
const set=(el,html)=>{if(el.stored!==html){el.stored=html;el.innerHTML=html}}
const $=id=>document.getElementById(id)
export class Hud {
  constructor(app) {
    this.app=app
    this.root=$('hud')
    this.fx=new Effects($('effect'),app)
    this.root.innerHTML=`<div class="bar hpbar">
      <div class="face"><img alt="" src="./assets/icons/icon.png"></div>
      <div class="vital"><div id="hearts" class="hearts"></div>
        <div class="magic"><span id="cast-key"></span>
          <div id="mana" class="mana">${'<span><i></i></span>'.repeat(4)}</div>
          <span class="dash-ready"><b id="cool"></b>${icon('dash')}</span>
        </div>
      </div></div>
      <div id="pin-indicator" hidden></div>
      <div id="try-bar" hidden><div><b>おためし</b><strong id="try-item"></strong><small id="try-time"></small></div><i><span id="try-left"></span></i></div>
      <div class="bar placebar"><button data-hud="map" id="regional" aria-label="地図"></button>
        <div class="route" id="route"></div><div id="race-clock" hidden></div></div>
      <div class="bar bag"><div class="purse" id="purse"></div>
        <button class="store-button" data-hud="shop" id="store"></button>
        <button class="pause-button" data-hud="pause" aria-label="一時停止">${icon('pause')}</button></div>
      <div id="banner" hidden></div><div id="hint" hidden></div>
      <div id="boss" hidden><strong></strong><span><b></b></span></div>
      <div id="demo" hidden data-hud="take"></div>`
    this.root.addEventListener('click',e=>{
      const k=e.target.closest('[data-hud]')?.dataset.hud
      if(!k||app.page!=='play')return
      if(app.demo) {app.takeOver?.();return}
      if(k==='pause')app.pause()
      else app.act(k)
    })
    this.mana=Array.from($('mana').querySelectorAll('i'))
    this.root.hidden=true
  }
  resize(){this.fx.resize()}
  visible() {
    const a=this.app
    const show=a.page==='play' && !a.photo?.active
    this.root.hidden=!show
    this.root.classList.toggle('in-preview',!!a.preview)
    $('try-bar').hidden=!a.preview
    const touch=show&&!a.demo&&(a.settings.touch===1||a.settings.touch===0&&a.input.touchActive)
    this.root.classList.toggle('hastouch',touch)
    $('touch').classList.toggle('touch-on',touch)
    if(show) {
      this.hintName=''
      const key=id=>kbd(a.input.name(id))
      set($('cast-key'),a.input.name('magic'))
      set($('store'),icon('shop')+(a.preview?'<span>店に戻る</span> ':'<span><i>４次元</i>ショップ</span> ')+key('shop'))
      const line=(...xs)=>xs.join('')
      this.hints={
        move:line(key('left'),key('right'),' 移動　',key('jump'),' ジャンプ　',key('attack'),' 剣で攻撃'),
        swing:line(icon('sword'),key('attack'),' 押しっぱなしで <b>3連撃</b>'),
        jump:line(key('jump'),' 長押しで高くジャンプ　',icon('pinkstar'),' 星のかけらを探そう'),
        gap:line(key('right'),' で走りながら　',key('jump'),' 長押しで向こう岸へ'),
        chest:line(icon('coin'),'宝箱を見つけたら ',key('attack'),' で開けよう'),
        lamp:line(icon('lantern'),'ランタンに近づくと、全回復 ＋ 再開地点の更新'),
        mona:line(icon('shop'),'モナのお店　',a.pad||touch?key('shop'):kbd('Enter'),' でお買い物'),
        magic:line(icon('wand'),key('magic'),' で星魔法　敵を追いかけるよ'),
        dash:line(key('dash'),' でダッシュ　攻撃をすり抜けよう'),
        drop:line(key('down'),' ＋ ',key('jump'),' で浮いた足場から降りる'),
        reflect:line(key('attack'),' を合わせて敵の弾を打ち返そう！'),
        thorns:line('トゲに注意！　',key('dash'),' ですり抜けられるよ'),
        pad:line('赤いキノコを踏んで <b>大ジャンプ！</b>'),
        roll:line('転がり始めたら ',key('jump'),' でかわそう'),
        lift:line('動く橋に乗って、向こうに近づいたらジャンプ'),
        air:line('風に乗って上へ　降りるときは ',key('down')),
        guard:line('盾の裏に回り込むか、',key('up'),' ＋ ',key('attack'),' で斬り上げ'),
        arena:line(icon('shop'),'門の先はボスの部屋　',key('shop'),' で準備しよう'),
        exit:line(icon('lantern'),key('up'),a.pad?'':' または '+kbd('Enter'), ' で光の門をくぐる'),
        loot:line(icon('coin'),key('up'),' または ',key('attack'),' で宝箱を開ける')
      }
      if(a.preview){
        const {name,icon:pic,key:id}=a.preview.deal
        set($('try-item'),icon(pic)+name)
        const tips={
          blade:key('attack')+' で斬って威力をチェック！',
          heart:'ハートがひとつ増えたよ',
          wing:'ジャンプ中にもう一度 '+key('jump'),
          magnet:'金貨のそばを走ってみよう',
          wand:key('magic')+' で強くなった星魔法を放とう',
          fairy:'敵に近づくと、ピコが星を投げるよ',
          cape:key('dash')+' を続けて使ってみよう',
          bell:'魔物を倒すとハートが回復',
          milk:'ハートが回復したよ',
          pool:'水の膜がダメージを防ぐよ',
          bloom:key('dash')+' で敵をすり抜けて攻撃',
          echo:key('attack')+' を押し続けて、光の刃を飛ばそう',
          hour:key('magic')+' で魔物の時間を止めよう'
        }
        this.hints.try=tips[id]+'　<b>終了後は元の時間に戻るよ</b>'
      }
    }
  }
  reset() {
    this.fx.reset()
    const {game:g}=this.app
    set($('route'),'<b id="distance"></b>'+g.map.lamps.map(t=>'<i style="left:'+pct(t.x/g.map.exit)+'"></i>').join(''))
    $('boss').querySelector('strong').textContent=g.map.land.boss
    this.bannerTime=0
    this.hintName=''
    this.lastWallet=-1
    this.lastLife=-1
    this.lastStars=-1
    this.lastPin=null
    $('route').hidden=!!g.rematch
    $('race-clock').hidden=!g.rematch
  }
  announce(html,time=2.25) {
    set($('banner'),html)
    this.bannerTime=time
  }
  event(e) {
    this.fx.event(e)
    const a=this.app
    const p=a.game.data
    switch(e.type) {
      case 'lamp':this.announce(icon('lantern')+' ランタン点灯　全回復！');break
      case 'star':this.announce(icon('pinkstar')+' 星のかけら　'+e.count+' / '+SHARDS+(e.unlock?'　「'+e.unlock+'」を入手！':''),2.8);break
      case 'afford':this.announce(icon('shop')+' '+kbd(a.input.name('shop'))+' でお買い物！　星くずの剣を強化できるよ',4.4);break
      case 'buy':this.announce(icon('star')+' '+GOODS.find(i=>i.key===e.key).name+'を購入！',1.25);break
      case 'rage':this.announce('攻撃が速くなるよ！',1.38);break
      case 'arena':this.announce(icon('lantern')+' '+a.game.map.land.boss,1.26);break
      case 'victory':this.announce(icon('lantern')+' '+a.game.map.land.stone+' を取り戻した！',3.45);break
      case 'empty':this.announce('魔力がたりない！　剣を当ててためよう',1.5);break
      case 'pin':{
        const pin=PINS.find(o=>o.id===e.id)
        if(pin)this.announce(icon(pin.icon)+' '+pin.name+'を装備！',1.32)
        else this.announce('星飾りをはずしたよ',1.1)
        break
      }
      case 'freeze':this.announce(icon('hour')+' 時よ、止まれ！',1.16);break
    }
  }
  draw(dt) {
    const a=this.app,g=a.game,p=g.data,h=g.h
    this.fx.draw(g,dt)
    if(!this.hints)return
    this.bannerTime=Math.max(0,this.bannerTime-dt)
    $('banner').hidden=!this.bannerTime||!!a.preview
    if(a.preview){
      set($('try-time'),Math.ceil(a.preview.left)+'秒')
      $('try-left').style.width=pct(a.preview.left/TRY_SECONDS)
    }
    if(this.lastWallet!==p.gold) {
      this.lastWallet=p.gold
      set($('purse'),gold(p.gold))
      this.root.classList.toggle('long',p.gold>=1000)
      this.root.classList.toggle('very-long',p.gold>=10000000)
      $('store').classList.toggle('ready',!p.levels.blade&&p.gold>=8)
    }
    if(this.lastLife!==p.hp) {
      this.lastLife=p.hp
      const n=maxHealth(p)/2
      $('hearts').dataset.small=n>7?'1':'0'
      set($('hearts'),Array.from({length:n},(_,i)=>icon(p.hp>=2*i+2?'heart':p.hp===2*i+1?'half':'empty')).join(''))
    }
    const bits=p.stars[p.stage]
    if(this.lastStars!==bits) {
      this.lastStars=bits
      const stars=g.boss?'':'<figure>'+[1,2,4].map(i=>icon(bits&i?'pinkstar':'dimstar')).join('')+'</figure>'
      set($('regional'),'<small>'+code(p.stage)+'</small>'+nameOf(p.stage)+stars)
    }
    $('distance').style.width=pct(h.x/g.map.exit)
    if(g.rematch){
      const n=p.stats.damage*penalty
      set($('regional'),'<small>回廊 '+(g.map.zone+1)+' / 4</small>'+g.map.land.boss)
      set($('race-clock'),timeString(p.stats.time)+(n?' <b>＋'+n+' 秒</b>':''))
    }
    for(const [i,el] of this.mana.entries()) el.style.height=pct(p.mana/25-i)
    $('cool').style.width=pct(1-h.dashWait/dashWait(p))
    if(this.lastPin!==p.pin) {
      this.lastPin=p.pin
      const pin=PINS.find(it=>it.id===p.pin)
      const badge=$('pin-indicator')
      badge.hidden=!pin
      if(pin)set(badge,icon(pin.icon)+' '+pin.name+'<small></small>')
    }
    if(p.pin==='pool'||p.pin==='hour'){
      const wait=p.pin==='pool'?g.ward:g.clockWait
      const timer=$('pin-indicator').lastElementChild
      set(timer,wait>0?Math.ceil(wait)+'秒':'')
    }
    if(g.arena) {
      $('boss').querySelector('b').style.width=pct(g.boss.hp/g.boss.max)
      $('boss').classList.toggle('phase',g.boss.enraged)
    }
    $('boss').hidden=!g.arena
    const hint=a.settings.hints&&g.map.signs.find(o=>Math.abs(o.x-h.x)<3.45)
    const name=a.preview?'try':g.gate?'exit':g.nearChest>=0?'loot':g.nearMona?'mona':hint?.text
    $('hint').hidden=!name||a.demo||g.arena
    if(name&&this.hintName!==name) {
      set($('hint'),this.hints[name]||'')
      this.hintName=name
    }
    $('demo').hidden=!a.demo||g.arena
    if(a.demo)set($('demo'),'<strong>デモ</strong>　'+kbd(a.pad?'A':'Enter')+' で交代（保存なし）　'+kbd(a.pad?'B':'Esc')+' でタイトル')
  }
}
