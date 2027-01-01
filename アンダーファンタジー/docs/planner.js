'use strict'
// This calculator is entirely local and cannot open an adventure book.
const wallet=document.getElementById('budget')
const total=document.getElementById('total')
const presets={blade:{blade:1},explore:{blade:1,magnet:1,wing:1},magic:{blade:1,wand:1,fairy:1}}
const format=n=>n.toLocaleString('ja-JP')+'G'
const cards=Array.from(document.querySelectorAll('.product'),el=>({
  el,id:el.dataset.key,max:+el.dataset.max,prices:el.dataset.prices.split(',').map(Number),level:0
}))
function draw(){
  let bill=0
  for(const c of cards){
    const {el,id,level,prices}=c
    const n=id==='milk'?prices[0]*level:prices.slice(0,level).reduce((a,b)=>a+b,0)
    bill+=n
    el.querySelector('output').textContent=id==='milk'?level+'本':'Lv.'+level
    el.querySelector('.tier b').textContent=format(n)
    el.querySelector('[data-step="-1"]').disabled=level===0
    el.querySelector('[data-step="1"]').disabled=level>=c.max
    el.classList.toggle('selected',level>0)
  }
  const extra=Math.min(9999999,Math.max(0,Math.trunc(wallet.valueAsNumber||0)))-bill
  total.textContent='合計 '+format(bill)+'　'+(extra<0?'あと '+format(-extra):'残り '+format(extra))
  total.classList.toggle('over',extra<0)
}
function choose(set={}){
  for(const c of cards)c.level=set[c.id]||0
  draw()
}
for(const card of cards)card.el.addEventListener('click',e=>{
  const b=e.target.closest('button[data-step]')
  if(!b||b.disabled)return
  card.level=Math.max(0,Math.min(card.max,card.level+Number(b.dataset.step)))
  draw()
})
for(const el of document.querySelectorAll('[data-set]'))el.addEventListener('click',()=>choose(presets[el.dataset.set]))
wallet.addEventListener('input',draw)
wallet.addEventListener('change',()=>{
  wallet.value=Math.min(9999999,Math.max(0,Math.trunc(wallet.valueAsNumber||0)))
  draw()
})
document.getElementById('empty').addEventListener('click',()=>choose())
choose(presets.blade)
