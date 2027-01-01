// Prices are in actual gold picked up by the traveler. Every permanent
// enchantment is owned for the remainder of this save, including retries.
export const GOODS = [
  {key:'blade', name:'星くずの剣', icon:'sword', prices:[8,32,64,112,164],
    text:'剣の切れ味が上がる。強化すると刃の色も変わるよ。', effect:n=>'攻撃力  '+(8+3*n)+' → '+(11+3*n)},
  {key:'heart', name:'ハートの実', icon:'heart', prices:[15,45,78,115],
    text:'最大ハートをひとつ増やし、増えたぶんも回復。', effect:()=> '最大ハート ＋1'},
  {key:'wing', name:'妖精のブーツ', icon:'wing', prices:[28,105],
    text:'空中でもう一度ジャンプ。高いところの宝探しに。', effect:n=>n ? '3段ジャンプを覚える' : '2段ジャンプを覚える'},
  {key:'magnet', name:'まねき磁石', icon:'magnet', prices:[12,56,93],
    text:'遠くに飛んだコインも、ふわっと手元に。', effect:n=>'引き寄せる距離  '+(1.6+1.7*n).toFixed(1)+' → '+(3.3+1.7*n).toFixed(1)+' m'},
  {key:'wand', name:'月のステッキ', icon:'wand', prices:[20,48,88,124],
    text:'星魔法を強くして、一度に飛ばせる星を増やす。', effect:n=>['星の数  2 → 3','魔法の威力 ＋5','星の数  3 → 4','魔法の威力 ＋7'][n]},
  {key:'fairy', name:'星のはちみつ', icon:'honey', prices:[36,75,138],
    text:'おとも星のピコが、近くの敵に星を投げてくれる。', effect:n=>['ピコの援護射撃を解放','援護射撃を強化','援護射撃をさらに強化'][n]},
  {key:'cape', name:'そよ風マント', icon:'cape', prices:[18,35,60],
    text:'ダッシュの待ち時間が短くなる。敵の攻撃をすり抜けよう。', effect:n=>'待ち時間  '+(.8-.12*n).toFixed(2)+' → '+(.68-.12*n).toFixed(2)+' 秒'},
  {key:'bell', name:'いのちの鈴', icon:'bell', prices:[40,80,135],
    text:'敵を何体か倒すごとに、ハートをひとつ回復。', effect:n=>[6,4,3][n]+'体ごとに回復'},
  {key:'milk', name:'いちごミルク', icon:'potion', prices:[7], instant:true,
    text:'その場で飲んで、ハートを3つ回復。何度でも買えるよ。', effect:()=> 'ハート ＋3'}
]
export const PERMANENT = GOODS.filter(i=>!i.instant)
export const levels = () => Object.fromEntries(PERMANENT.map(g=>[g.key,0]))
export const MODES = [
  {key:'story', name:'のんびり', text:'ハート多め。敵の攻撃はゆっくり、落ちても安心。', hearts:7, hurt:.6, hp:.75, rate:.8},
  {key:'normal', name:'わくわく', text:'剣と魔法で探索。最初の冒険におすすめ。', hearts:5, hurt:1, hp:1, rate:1},
  {key:'night', name:'どきどき', text:'素早く手ごわい敵と勝負。腕に自信がある人へ。', hearts:4, hurt:1.4, hp:1.25, rate:1.13}
]
export const mode = p => MODES.find(d=>d.key===p.mode) || MODES[1]
export const maxHealth = p => (mode(p).hearts + p.levels.heart)*2
export const bladePower = p => 8 + 3*p.levels.blade
export const pullRange = p => 1.6 + 1.7*p.levels.magnet
export const dashWait = p => .8 - .12*p.levels.cape
export const bellCount = p => [0,6,4,3][p.levels.bell]
export const magicPower = p => [8,8,13,13,20][p.levels.wand]
export const magicCount = p => [2,3,3,4,4][p.levels.wand]

export function offer(p,key) {
  const item = GOODS.find(g => g.key===key)
  if (!item) return null
  const lv = p.levels[key] || 0
  const full = lv >= item.prices.length
  const price = full ? 0 : item.prices[lv]
  const reason = full ? '強化ずみ' : item.instant && p.hp>=maxHealth(p) ? 'ハート満タン' :
    p.gold<price ? 'あと '+(price-p.gold)+' G' : ''
  return {item, lv, price, full, reason, effect: full ? '最大まで強化したよ' : item.effect(lv)}
}
export function purchase(p,key) {
  const q = offer(p,key)
  if (!q || q.reason) return false
  p.gold -= q.price
  p.stats.spent += q.price
  p.stats.purchases++
  if (!q.item.instant) p.levels[key]++
  if (key==='heart' || key==='milk') p.hp = Math.min(maxHealth(p),p.hp+(key==='milk'?6:2))
  if (key==='bell') p.bell = 0
  return true
}
