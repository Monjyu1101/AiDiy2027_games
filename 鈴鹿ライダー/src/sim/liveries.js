import {stages} from './gates.js'

// Progress is derived from existing bests. No duplicate unlock flags to migrate.
export const liveries=[
  {name:'鈴鹿レッド',body:'#ff263c',accent:'#163378',stripe:'#243e94'},
  {name:'コバルトブルー',body:'#2865ff',accent:'#111838',stripe:'#55dbff'},
  {name:'ライムグリーン',body:'#b6f526',accent:'#073e49',stripe:'#028e82'},
  {name:'サクラピンク',body:'#ff72ae',accent:'#491c5a',stripe:'#7c367c',goal:'ゲートで銀以上を獲得'},
  {name:'トワイライト',body:'#8945df',accent:'#131844',stripe:'#20dfdc',goal:'タイムアタックで1周を計測'},
  {name:'ブラックゴールド',body:'#222535',accent:'#eda723',stripe:'#ffd552',goal:'クイックレースで優勝'},
  {name:'パールホワイト',body:'#e0f4ff',accent:'#097f98',stripe:'#e6a720',goal:'全5区間で金メダル'}
]

export function colorsAvailable(history={},laps={},gates={}){
  const medals=stages.map((_,i)=>Math.max(0,...[0,1,2].map(a=>gates[a+'-'+i]?.medal||0)))
  const timed=[0,1,2].some(i=>Number.isFinite(laps[i]?.time)&&laps[i].time>0)
  return [true,true,true,medals.some(m=>m>=2),timed,history.wins>0,medals.every(m=>m===3)]
}

export function newlyAvailable(before,after){
  return liveries.filter((_,i)=>after[i]&&!before[i])
}
