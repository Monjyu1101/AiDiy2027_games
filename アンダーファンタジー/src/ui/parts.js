import {icon} from './icons.js'
import {keyName} from '../sim/keys.js'

export const gold = n=>icon('coin')+'<b>'+n.toLocaleString('ja-JP')+'</b><small>G</small>'
export const kbd = k=>'<kbd>'+keyName(k)+'</kbd>'
export const btn=(id,text,cls='',attr='')=>`<button type="button" class="${cls}" data-id="${id}" ${attr}>${text}</button>`
export const row=(id,name,pic,sub='',cls='')=>btn(id,
  `${icon(pic)}<span>${name}</span>${sub?'<small>'+sub+'</small>':''}${icon('next','row-arrow')}`,'menu-row '+cls)
export const close=(id='back')=>btn(id,icon('close'),'close','aria-label="閉じる"')
export const back=()=>btn('back',icon('back')+'戻る','soft')
export const keybar=(app,extra='')=>`<div class="keybar">
  <span>${app.pad?kbd('十字'):kbd('↑')+kbd('↓')} 選ぶ</span>
  <span>${kbd(app.pad?'A':'Enter')} 決定</span>
  <span>${kbd(app.pad?'B':'Esc')} 戻る</span>${extra}</div>`
export const art=(key,cls='')=>`<img src="./assets/images/${key}.png" class="illustration ${cls}" draggable="false" alt="">`
export function frame(title,body,cls='',sub='',x=true) {
  return `<section class="modal ${cls}"><header class="ribbon"><i></i><h1>${title}</h1><i></i></header>
    ${x?close():''}${sub?'<p class="kicker">'+sub+'</p>':''}${body}</section>`
}
export function twinkles(n=28) {
  return '<div class="twinkles" aria-hidden="true">'+Array.from({length:n},(_,i)=>{
    const x=(i*137+23)%101,y=(i*13+Math.cos(i*3)*9+24)%99
    return `<i style="left:${x}%;top:${y.toFixed(2)}%;--d:${.7+(i%6)*.31}s;--wait:-${i*.53}s;--w:${3+i%5}rem"></i>`
  }).join('')+'</div>'
}
