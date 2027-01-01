import {Vector3,CatmullRomCurve3} from '../three.js'
import {RAD,clamp} from '../math.js'

export const MISSIONS=[
  {id:'01',title:'群青の海峡',call:'BLUE STRAIT',zone:'凪島海峡',sky:0,count:3,
    start:[0,1520,4820,0],approach:0,pace:.75,
    brief:'北から3機が接近中。海峡の上空で迎撃し、飛行場への進入を阻止せよ。',
    tip:'正面の敵を約1秒間とらえ、照準が橙色に変わったら F で発射。',
    radio:'こちら管制。海峡の北に敵編隊を確認。アストラ63、迎撃を許可する。'},
  {id:'02',title:'夕映えの追撃',call:'LAST LIGHT',zone:'西岬沖',sky:1,count:4,
    start:[-9580,1840,7390,350],approach:1,pace:.91,
    brief:'西岬沖で2組の編隊が合流した。先行する2機を追い、増援の挟撃に備えよ。',
    tip:'敵のミサイルに注意。接近警報が出たら C でフレアを放ち、旋回しよう。',
    radio:'西の海上に4機。敵は誘導弾を装備している。フレアを準備せよ。'},
  {id:'03',title:'嵐の回廊',call:'SQUALL LINE',zone:'東雲諸島',sky:2,count:5,
    start:[5900,1970,1910,25],approach:2,pace:1.055,
    brief:'雨雲に紛れた5機が東雲諸島に展開している。レーダーを頼りに全機を捕捉せよ。',
    tip:'T で目標を切り替え、R を押し続けて追尾。山越しの敵にはロックできない。',
    radio:'FLR 装備機を確認。1 km 以内に近づき、フレアを封じろ。'},
  {id:'04',title:'暁の決戦',call:'FIRST LIGHT',zone:'白嶺火山',sky:3,count:6,
    start:[-1240,2730,-10650,222],approach:3,pace:1.16,
    brief:'白嶺火山の上空に最後の6機が集結。精鋭の隊長機を含む全機を撃墜し、空域を確保せよ。',
    tip:'隊長機は耐久が高い。FLR 装備の敵には 1 km 以内から発射しよう。',
    radio:'これが最後の編隊だ。隊長機の旋回は鋭い。アストラ63、空を取り戻せ。'}
]
export const DIFFICULTY=[
  {name:'イージー',en:'EASY',skill:.76,damage:.56,spread:1.4,lock:.79,cone:.39,gun:.089,score:.8},
  {name:'ノーマル',en:'NORMAL',skill:1,damage:1,spread:1,lock:1.04,cone:.31,gun:.058,score:1},
  {name:'ハード',en:'HARD',skill:1.25,damage:1.35,spread:.73,lock:1.18,cone:.28,gun:.032,score:1.32}
]
export const CONTROL_NAMES=['アシスト','スタンダード','マニュアル']
export const MODES={campaign:'キャンペーン',battle:'フリーバトル',rush:'連続迎撃',ace:'エース対決',flight:'フリーフライト',trial:'スカイゲート',school:'飛行訓練'}
export const SKIES=['青空','夕焼け','通り雨','朝焼け']

export function mission(config) {
  const {mode,stage=0}=config
  const base=MISSIONS[stage]
  if(mode==='campaign') return base
  if(mode==='ace')return {...base,title:'エース対決',call:'ACE DUEL',sky:config.sky,count:3,pace:1,approach:0,
    brief:'エースを相手に1対1の3連戦。勝つたびに耐久を10回復し、ミサイルを2発補給します。',
    radio:'1機目はオルカ。すれ違う前に機銃で迎え撃て。'}
  if(mode==='rush')return {...base,title:'連続迎撃',call:'SCRAMBLE',sky:config.sky,count:2,pace:.82,approach:0,
    brief:'3分間のスコアアタック。編隊を全滅させると耐久を15回復し、ミサイルを8発まで補給。',
    radio:'3分間、空域を守れ。3編隊ごとに隊長機が現れる。'}
  if(mode==='battle') return {...base,title:'フリーバトル',call:'FREE BATTLE',
    sky:config.sky,count:config.count,pace:.96,approach:config.count>4?2:0,
    brief:'選択した空域で1回の迎撃に挑戦。敵を全機撃墜すれば任務達成。',
    radio:'敵編隊を確認。自由に交戦せよ。'}
  if(mode==='flight') return {...base,count:0,title:'フリーフライト',call:'FREE FLIGHT',sky:config.sky,
    brief:'戦闘のない空域を自由に飛行。飛行場や海峡のつり橋、白嶺火山を探してみよう。',radio:''}
  if(mode==='trial') return {...MISSIONS[0],title:'スカイゲート',call:'SKY GATES',count:0,
    start:[0,658,5030,0],sky:config.sky,
    brief:'海峡のゲートを順番に通過し、ベストタイムを目指そう。通過を逃すと5秒加算。',
    radio:'計測開始。青いゲートの中心を狙い、海峡を駆け抜けろ。'}
  return {...MISSIONS[0],title:'飛行訓練',call:'TRAINING',count:0,radio:'訓練を始める。こちらの指示に従ってくれ。'}
}

// Each row is lateral offset, altitude offset, range ahead, initial heading relative to ours.
const formations=[
  [[0,0,2480,171],[3010,162,3140,110],[-4110,-155,1605,259],[1440,287,3300,210],
    [-2040,320,2920,112],[2030,-210,1810,238],[-2160,-160,920,106],[2680,504,-230,278]],
  [[-180,30,1520,39],[483,130,1960,-65],[-4140,-150,-2980,48],[5240,510,-2120,312]],
  [[144,30,2680,155],[-1764,-211,4280,80],[3610,245,3290,290],[-4680,512,-2410,57],
    [5040,-340,-3280,313],[-1970,-263,-2920,31],[4080,288,-2020,302],[0,510,5370,168]],
  [[-142,85,2030,136],[-2473,560,3850,33],[1909,180,4560,215],[4580,-312,-1210,252],
    [-4170,-395,-1790,25],[1020,774,-6740,349]]
]
export function formation(m,terrain) {
  const [x,y,z,h]=m.start,a=h*RAD,c=Math.cos(a),s=Math.sin(a)
  return formations[m.approach].slice(0,m.count).map(([side,d,range,yaw],i)=>{
    const X=x+c*side+s*range,Z=z+s*side-c*range
    return {id:i+1,x:X,z:Z,y:Math.max(y+d,terrain.at(X,Z)+522),heading:(yaw+h)*RAD,
      leader:m.approach===3&&i===m.count-1}
  })
}

export function makeGates(field) {
  const anchors=[
    [0,658,5030],[0,650,4050],[-503,561,2910],[338,458,1720],[-210,550,320],[-50,831,-1270],
    [1230,1220,-2510],[3730,1430,-1840],[4320,1550,359],[3670,1390,2710],
    [2320,1100,3980],[354,697,4790],[-1370,445,4010],[-2380,182,2780],[-2380,183,1710]
  ].map(v=>new Vector3(...v))
  const curve=new CatmullRomCurve3(anchors)
  const gates=[]
  const len=curve.getLength()
  for(let i=1;i<=22;i++) {
    const t=i/22, pos=curve.getPointAt(t)
    let h=field.at(pos.x,pos.z)
    for(let j=-2;j<=2;j++) {
      const pt=curve.getPointAt(clamp(t+j*.008,0,1))
      h=Math.max(h,field.at(pt.x,pt.z))
    }
    pos.y=Math.max(pos.y,h+274)
    gates.push({pos,dir:curve.getTangentAt(t),r:i<3?259:212})
  }
  return gates
}
