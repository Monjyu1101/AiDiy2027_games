import {FOLK} from './foes.js'
import {LANDS,isArena,landOf} from './lands.js'

// Stable order. The corresponding bit in the book is set on the last hit.
// Each illustration uses the same rig as combat. The last two values frame
// that specific sculpture without changing the world collision box.
const rows=[
  ['jelly',0,'滝のしぶきから生まれた、ぷるぷるの子。ぺたんと縮んだら飛び跳ねる合図。少し手前から剣を振ろう。',1.35,.42],
  ['cap',0,'赤い笠がお気に入り。地面を歩いてくるところを迎え撃とう。足場のキノコと違って、顔があるよ。',1.73,.585],
  ['bat',0,'甘酸っぱいベリーが大好き。空から狙ってくるよ。上に剣を振り上げるか、星魔法を使ってね。',1.84,.39],
  ['spout',1,'ぽんっと種を飛ばす小さな花。種が届く瞬間に剣を合わせて、送り返しちゃおう。',1.75,.56],
  ['king',2,'宝物は金の王冠。跳んだ先に赤い印が出るよ。着地したら、地面を走る波をジャンプでかわせば反撃のチャンス！',3.89,1.25],
  ['roll',3,'全身を丸めてころころ突進。転がり出す前に少し縮むよ。飛び越えて後ろから追いかけよう。',1.7,.55],
  ['moth',3,'花の蜜を集めに飛び回る、大きな羽の持ち主。離れたところから飛んでくる弾は剣ではじけるよ。',2.06,.45],
  ['witch',5,'きのこでお茶会を開く魔女。足もとから芽が出る場所は赤い印が目印。杖を振ったら動き続けてね。',4.21,1.43],
  ['guard',6,'金色の盾は正面からの一撃に強いよ。下から斬り上げるか、すれ違いざまに振り向いて攻撃しよう。',2.48,.866],
  ['prism',6,'高い音で水晶を震わせて、何本も光の弾を飛ばすよ。剣でまとめてはじき返すと気持ちいい！',1.87,.55],
  ['golem',8,'水晶の腕で大地を揺らす番人。飛び込んでくるときは着地点から離れて、波を飛び越えよう。',4.88,1.55],
  ['ember',9,'小さな流れ星が迷い込んで、火の玉になっちゃった。急降下の合図に合わせてダッシュですり抜けよう。',1.71,.47],
  ['dragon',11,'星の海で長い夢を見ている竜。翼を広げたら突進に備えよう。流星の落ちる場所は足もとに印が出るよ。',5.07,1.44]
]
export const SPECIES=rows.map(([kind,first,note,height,cy],i)=>{
  const def=FOLK[kind],zone=landOf(first),boss=isArena(first)
  return {kind,first,note,height,cy,i,bit:1<<i,boss,zone,def,
    name:boss?LANDS[zone].boss:def.name,reward:def.gold+(boss?0:zone)}
})
export const ALL_SPECIES=(1<<SPECIES.length)-1
export const creatureBit=kind=>SPECIES.find(s=>s.kind===kind)?.bit||0
export const discoveries=p=>SPECIES.filter(s=>p.catalog&s.bit).length
export function restoreAlbum(p,foes) {
  // Older books know which guardians were beaten and which creatures
  // disappeared in the current stage. Other pages fill on the next visit.
  let flags=0
  for(const k of SPECIES)if(k.boss&&p.cleared.includes(k.first))flags|=k.bit
  for(const f of foes)if(f.dead)flags|=creatureBit(f.kind)
  return flags
}
