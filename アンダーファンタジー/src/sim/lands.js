export const LANDS = [
  {id:'dew', name:'しずくの洞窟', stone:'水の灯', boss:'しずく王 ポロン', guard:'王の水鏡',
    trials:['水音の入口','こだまの水路'], story:'水の灯が消えて、滝の奥から王さまが出てこないの。\nいっしょに、様子を見に行こう！',
    farewell:'ポロンの王冠から、水色の灯が戻った！\n次は、甘い香りのするキノコの森。'},
  {id:'honey', name:'はちみつ茸の森', stone:'花の灯', boss:'きのこ魔女 マロネ', guard:'魔女の茶会',
    trials:['桃色の木かげ','はずむ蜜の里'], story:'マロネの魔法で、キノコが屋根より大きくなった！\nまあるいキノコを踏んで、上へ飛んでみよう。',
    farewell:'森に花の灯が戻ったよ。\n水晶の奥から、小さな鈴の音が聞こえるね。'},
  {id:'chime', name:'鈴鳴り水晶窟', stone:'音の灯', boss:'水晶の番人 ガラン', guard:'眠れる大結晶',
    trials:['風琴の回廊','浮かぶ音の橋'], story:'風が下から吹いてる。羽の柱に乗れば、\nずっと上まで行けそう！　音の灯を探そう。',
    farewell:'番人が守っていたのは、やさしい音の灯。\n最後の灯は、星の竜が眠るお城にあるよ。'},
  {id:'luna', name:'星降る地底宮', stone:'星の灯', boss:'まどろみの星竜 ノクス', guard:'夜明けのゆりかご',
    trials:['月舟の岸辺','天球の階段'], story:'洞窟のいちばん奥に、こんなにたくさんの星！\nさあ、ノクスを長い夢から起こしてあげよう。',
    farewell:'夜明けの光が、竜の翼を包んだ。\n4つの灯が、ランタンの中で輝いている。'}
]
export const COUNT = LANDS.length*3
export const landOf = i => Math.floor(i/3)
export const isArena = i => i%3===2
export const code = i => (landOf(i)+1)+'-'+(i%3+1)
export const nameOf = i => {
  const land = LANDS[landOf(i)]
  return isArena(i)? land.guard : land.trials[i%3]
}
export const shardCount = data => data.stars.reduce((a,b)=>a+((b&1)>0)+((b&2)>0)+((b&4)>0),0)
export const earnedLamps = data => LANDS.filter((_,i)=>data.cleared.includes(i*3+2)).length
export const SHARDS = COUNT*2
// These colors are also used by the equipment preview, save slots and map.
export const OUTFITS = [
  {name:'ミントの旅人', need:0, hood:0x37c5ae, edge:0x187d96, scarf:0xf85b63},
  {name:'桜もち', need:3, hood:0xff92b1, edge:0xae427e, scarf:0x40c1a3},
  {name:'はちみつレモン', need:8, hood:0xffb047, edge:0xc15723, scarf:0x54b7eb},
  {name:'すみれの魔法', need:14, hood:0xb39cff, edge:0x6149b3, scarf:0xff8cb1},
  {name:'星空の王子', need:20, hood:0x5262b8, edge:0x352671, scarf:0xffbd3b},
  {name:'夜明けの羽', need:24, hood:0xfff7e8, edge:0xe09661, scarf:0xc86ae6}
]
