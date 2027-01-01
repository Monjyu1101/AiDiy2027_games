// One pin fits the hood. Purchased pins stay in the same book as the sword
// and other upgrades. Changing the pin never refreshes its cooldown.
export const PINS=[
  {id:'pool',name:'水鏡のしずく',icon:'pool',price:75,stone:0x30ccea,
    gift:'水の灯',power:'一度だけ攻撃を防ぐ',note:'敵やトゲのダメージを防ぐ水の膜。14秒で元に戻る。落下は防げない。',
    say:'王さまの水鏡を、ひとしずく。'},
  {id:'bloom',name:'花吹雪のつばさ',icon:'bloom',price:135,stone:0xff7699,
    gift:'花の灯',power:'ダッシュが攻撃に変化',note:'ダッシュですり抜けた敵を花びらで攻撃。剣の攻撃力が高いほど強くなる。',
    say:'ひとっ走りで、春がくるよ！'},
  {id:'echo',name:'こだまの音叉',icon:'echo',price:205,stone:0xc093ff,
    gift:'音の灯',power:'3連撃で光の刃を飛ばす',note:'3撃目の回転斬りから、敵を貫いて進む三日月形の刃が飛び出す。',
    say:'ひと振りの音が、遠くまで届くの。'},
  {id:'hour',name:'星竜の時計',icon:'hour',price:285,stone:0xffc52e,
    gift:'星の灯',power:'星魔法で時間を止める',note:'魔法を放つと2秒間、敵と敵の弾が止まる。12秒たつと再び使える。',
    say:'モナのお店と、おそろいの魔法だよ。'}
]
export const pinInfo=(p,id)=>{
  const i=PINS.findIndex(x=>x.id===id)
  if(i<0)return null
  const item=PINS[i],gate=i*3+2,bit=1<<i
  const worn=p.pin===id,owned=!!(p.pins&bit),locked=!p.cleared.includes(gate)
  const reason=locked?(i+1)+'-3 クリアで解放':owned?'':p.gold<item.price?'あと '+(item.price-p.gold)+' G':''
  return {item,i,bit,worn,owned,locked,reason}
}

export function tryPin(p,id){
  const q=pinInfo(p,id)
  if(!q || q.reason)return false
  if(!q.owned){
    p.pins|=q.bit
    p.gold-=q.item.price
    p.stats.spent+=q.item.price
    p.stats.purchases++
  }
  p.pin=q.worn?'':id
  return true
}

export function validPins(p){
  const mask=p.pins??0
  if(!Number.isInteger(mask)||mask<0||mask>=(1<<PINS.length))return false
  const gate=PINS.every((it,i)=>!(mask&(1<<i)) || p.cleared.includes(i*3+2))
  return gate && (p.pin==null||p.pin===''||!!pinInfo(p,p.pin)?.owned)
}
