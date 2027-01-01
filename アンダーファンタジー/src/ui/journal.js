import {SPECIES,discoveries} from '../sim/album.js'
import {LANDS,code,nameOf,landOf,shardCount,SHARDS,earnedLamps} from '../sim/lands.js'
import {PINS} from '../sim/charms.js'
import {mode} from '../sim/items.js'
import {Showcase} from '../render/showcase.js'
import {number,timeString} from '../math.js'
import {art,frame,kbd,btn,gold} from './parts.js'
import {icon} from './icons.js'

const serial=n=>String(n+1).padStart(2,'0')
export function atlas(app) {
  const p=app.game.data
  const list=SPECIES.map(entry=>{
    const open=!!(p.catalog&entry.bit)
    return btn('beast-'+entry.i,
      '<small>'+serial(entry.i)+'</small>'+ (open?entry.def.name:'？？？')+
      (entry.boss?icon('lantern'):''),
      'species'+(open?'':' missing')+(entry.boss?' royal':''))
  }).join('')
  return frame('ピコの魔物図鑑',`
    <div class="journal">
      <div class="index">
        <div class="count">${icon('book')} 記録した魔物　<b>${discoveries(p)} / ${SPECIES.length}</b></div>
        <div class="species-grid">${list}</div>
      </div>
      <div class="study">
        <div class="specimen">
          <div class="display-case" id="display-case"></div>
          <span class="serial" id="serial"></span>
          ${btn('spin','↻　回す','spin')}
        </div>
        <div class="naturalist" id="naturalist"></div>
      </div>
    </div>
    <div class="keybar">
      <span>${kbd(app.pad?'十字':'矢印')} 選ぶ</span>
      <span>${kbd(app.pad?'A':'Enter')} 回す</span>
      <span>${app.pad?'LB・RB でも回せるよ':'ドラッグでも回せるよ'}</span>
      <span>${kbd(app.pad?'B':'Esc')} 戻る</span>
    </div>`,'album')
}

export function exhibit(app,i) {
  const g=app.game,p=g.data
  const k=SPECIES[i],known=!!(p.catalog&k.bit)
  const glass=document.getElementById('display-case')
  document.getElementById('serial').textContent='No. '+serial(i)
  glass.parentNode.dataset.zone=k.zone
  if(!app.showcase)app.showcase=new Showcase()
  app.showcase.display(glass,k,!known)
  const note=known?k.note:'このページはまだ書きかけ。魔物を倒すと、ピコが名前や戦い方を書き込んでくれるよ。'
  const place=code(k.first)+'　'+(p.unlocked>=k.first?nameOf(k.first):'？？？')
  const prize=known?'この場所で '+gold(k.reward):icon('lock')+' 未登録'
  document.getElementById('naturalist').innerHTML=`
    <div class="caption"><b>${known?k.name:'？？？'}</b><span>${prize}</span></div>
    <strong>${icon('map')} 最初に会える場所　${place}</strong>
    <p>${note}</p>`
}

export function records(app) {
  const p=app.game.data,s=p.stats
  const list=LANDS.map((z,i)=>{
    const lit=p.cleared.includes(i*3+2),open=p.unlocked>=3*i
    return btn('log-'+i,art(z.id)+'<span>'+icon(lit?'lantern':open?'spark':'lock')+
      (open?z.name:'？？？')+'</span>','journal-tab',open?'':'disabled')
  }).join('')
  const stats=[
    ['冒険した時間',timeString(s.time)],['集めた金貨',number(s.gold)+' G'],['使った金貨',number(s.spent)+' G'],
    ['開けた宝箱',number(s.chests)+' 箱'],['倒した魔物',number(s.kills)+' 体'],['最高の連撃',s.chain+' HIT'],
    ['星魔法',number(s.casts)+' 回'],['弾き返し',number(s.parries)+' 回']
  ]
  return frame('星灯りの冒険日誌',`
    <div class="logline">${mode(p).name}　　${icon('lantern')} ${earnedLamps(p)} / 4
      ${icon('pinkstar')} ${shardCount(p)} / ${SHARDS}
      ${icon('book')} ${discoveries(p)} / ${SPECIES.length}
    </div>
    <div class="journal-tabs">${list}</div>
    <div class="entry-note" id="entry-note"></div>
    <div class="tallies">${stats.map(([n,v])=>'<div><small>'+n+'</small><strong>'+v+'</strong></div>').join('')}</div>
    <div class="keybar">
      <span>${kbd(app.pad?'十字':'← →')} 読む</span>
      <span>${kbd(app.pad?'A':'Enter')} 魔物図鑑へ</span>
      <span>${kbd(app.pad?'B':'Esc')} 戻る</span>
    </div>`,'logbook')
}
export function logEntry(app,i){
  const p=app.game.data,lit=p.cleared.includes(i*3+2),land=LANDS[i]
  const top=i*3
  const stars=shardCount({stars:p.stars.slice(top,top+2)})
  const stone=lit?PINS[i].icon:'lantern'
  document.getElementById('entry-note').innerHTML=`
    <div class="seal">${icon(stone)}<strong>${land.stone}</strong><small>${lit?'取り戻した！':'探しているよ'}</small></div>
    <div><b>${land.name}　・　ピコのメモ</b><p>${lit?land.farewell:land.story}</p></div>
    <div class="found">${icon('pinkstar')} ${stars} / 6</div>`
}
