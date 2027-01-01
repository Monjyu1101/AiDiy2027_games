import {GOLD,CREAM,PEARL,INK,tint} from './forge.js'
import {jelly,mushroomHat,eyes} from './folk.js'
import {TAU,ease,clamp} from '../math.js'

const violet=0x7351b7,lav=0xbea7ff,sky=0x53ddff,navy=0x353875,rose=0xf9528f
const peach=0xffc9ab, magenta=0xff62bb, chalk=0xd5d9fb

function crown(b) {
  b.finish(.09,.74).hull(GOLD,[[0,.537],[.07,.625],[.134,.562],[.336,.627],[.356,.644]],24)
  b.finish(.1,.27).ball(0xce356d,0,.314,0,.566,.274,.553,0,22)
  for(let i=0;i<9;i++) {
    const a=i*TAU/9,x=Math.sin(a),z=Math.cos(a),y=i%3===0?.697:.548
    b.finish(.21,.68).bar(GOLD,[.509*x,.296,.509*z],[.693*x,y,.693*z],.197,.019,5)
    b.ball(PEARL,.699*x,y,.699*z,.068)
    b.finish(.49,.47).ball(i%3===0?0x64f8ff:rose,.583*x,.214,.583*z,.076)
  }
  b.finish(.18,.6).star(GOLD,0,.43,.676,.307,.156,4,.56)
  b.star(sky,0,.43,.794,.179,.083,4,.54)
}

function witchParts(s) {
  s.piece('robe',b=>{
    b.finish(.04,.15).hull(violet,[[.127,.051],[.211,.617],[.27,.843,.719,0,0,PEARL],
      [.418,.769,.65,0,0,rose],[.522,.689,.579],[1.16,.383],[1.307,.438]],20)
    b.hull(rose,[[.706,.526,.488],[.828,.512,.479]],18)
    for(const d of [-1,1]) {
      b.tube(PEARL,[[d*.467,.35,.59],[d*.271,.537,.52],[d*.17,.891,.406],[d*.106,1.21,.479]],.029,7)
      b.ball(0xff8eb7,d*.513,.941,0,.252,.426,.309,d*.69)
      b.ball(0x553574,d*.727,.732,.08,.18)
      b.star(GOLD,d*.54,.456,.458,.149,.076,4)
    }
    b.finish(.25,.73).star(GOLD,0,1.032,.51,.258,.123,5,.56)
    b.star(0xec4e9e,0,1.02,.61,.131,.049)
  })
  s.piece('witch',b=>{
    b.ball(0xff8581,0,.08,-.077,.713,.646,.623,0,18)
    b.finish(.16,.12).ball(0x392458,0,.004,.191,.569,.48,.495,0,20)
    eyes(b,.018,.649,.229,.104,.27,true)
    b.tube(PEARL,[[-.09,-.137,.662],[0,-.176,.68],[.09,-.124,.666]],.024)
    for(const side of [-1,1]){
      b.ball(0xffac75,side*.51,.066,.39,.16,.347,.161,.165*side)
      b.ball(rose,side*.57,-.215,.211,.236,.242,.214)
      b.ball(0xffc344,side*.619,-.372,.25,.127)
    }
    mushroomHat(b,.451,-.067,1.63,0xec4866)
    b.tube(0xa43882,[[0,.706,-.13,.627],[-.027,1.064,-.14,.427],
      [-.127,1.309,-.26,.234],[-.306,1.385,-.356,.093],[-.491,1.257,-.315,.005]],.35,14)
    b.ball(GOLD,-.484,1.231,-.316,.113)
    b.ring(GOLD,0,1.012,-.095,.466,.461,.043,'xz',23)
    b.star(PEARL,-.489,.705,.741,.263,.074,5,.54,.27)
    b.ball(rose,-.477,.71,.794,.084)
  })
  s.piece('staff',b=>{
    b.bar(0x875178,[0,-.754,0],[0,1.184,0],.061,.071)
    for(const y of [-.721,.817]) b.ring(GOLD,0,y,0,.079,.067,.032,'xz')
    b.ring(GOLD,0,1.47,0,.382,.386,.062)
    b.finish(.47,.61).star(rose,0,1.47,.06,.315,.139,5,.61)
    b.star(CREAM,0,1.47,.198,.158,.056,4)
    b.ball(PEARL,0,-.779,0,.094)
    b.leaf(0x4de9be,0,.931,.046,.36,.153,.09,.118)
  })
}

function stoneParts(s) {
  s.piece('golem',b=>{
    b.hull(navy,[[.01,.44],[.198,.814,.587],[.731,1,.73],[1.111,.653,.52],[1.211,.468,.467]],8,.33,true)
    b.hull(0x8793cf,[[.105,.596],[.249,.853,.635],[.692,1.043,.74],[.878,.92,.701]],9,.346,true)
    for(const y of [.194,.915]) b.ring(GOLD,0,y,0,y>.9?.889:.765,y>.9?.652:.641,.057,'xz',9)
    b.finish(.17,.55).star(navy,0,.655,.754,.706,.164,4,.61)
    b.star(GOLD,0,.655,.866,.566,.161,4,.61)
    b.star(0x3dcdea,0,.655,.999,.381,.153,4,.61)
    b.finish(.7,.71).star(0xfffee2,0,.655,1.137,.166,.075,4)
    for(const d of [-1,1]) b.gem(lav,d*.755,.631,0,.295,.985,.358,d*.474,5)
  })
  s.piece('sentinel',b=>{
    b.hull(violet,[[-.521,.542],[-.369,.791,.577],[.314,.71,.531],[.513,.368,.35],[.587,.014]],9,.31,true)
    b.ball(INK,0,-.066,.393,.651,.378,.26,0,16)
    for(const d of [-1,1]) {
      b.finish(.77,.51).ball(sky,d*.259,-.118,.648,.172,.069,.055,d*.41)
      b.finish(.1,.34).gem(lav,d*.405,.119,-.083,.281,.942,.209,d*.382,5)
      b.tube(GOLD,[[0,-.055,.677],[d*.431,.157,.621],[d*.76,.208,.014]],.069,5)
    }
    b.gem(sky,0,.338,.004,.261,.842,.241,.048)
    b.star(GOLD,0,.248,.627,.319,.185,4,.66)
    b.star(rose,0,.25,.774,.156,.075,4)
  })
  s.piece('fist',b=>{
    b.hull(0x7771b5,[[-.535,.197],[-.405,.453],[.285,.542],[.438,.34],[.44,.004]],7,.4,true)
    b.ring(GOLD,0,.134,0,.501,.501,.064,'xz',8)
    b.gem(0x67e6ff,.047,.244,0,.211,.566,.21,.237)
    for(const d of [-1,0,1]) b.ball(navy,d*.212,-.248,.289,.157,.229,.184,0,7)
  })
  s.piece('pillar-foot',b=>{
    b.hull(navy,[[.015,.31,.434,.118],[.212,.333,.48,.074],[.326,.27],[.703,.247]],7,.47,true)
    b.ring(GOLD,0,.404,0,.297,.287,.049,'xz',8)
  })
}

function dragonParts(s) {
  s.piece('drake',b=>{
    b.finish(.035,.37).ball(0x644cb9,0,0,0,.969,1.018,.839,0,22)
    b.ball(0xffdeb0,0,-.091,.348,.743,.841,.598,0,19)
    for(let i=0;i<3;i++){
      const y=-.49+i*.239,z=.878+.039*i
      b.tube(0xe79475,[[-.505,y,.758],[0,y-.142,z],[.505,y,.758]],.027,7)
    }
    b.tube(GOLD,[[-.796,.532,.433],[-.522,.341,.786],[0,.168,.966],[.519,.341,.786],[.808,.53,.42]],.036)
    b.star(GOLD,0,.138,.983,.283,.102,5)
    b.star(0xff74ab,0,.138,1.039,.187,.073)
    for(let d of [-1,1]) {
      b.ball(lav,.722*d,-.042,.447,.269,.44,.29,d*-.347)
      for(let i=-1;i<=1;i++) b.ball(PEARL,.67*d+i*.134,-.381,.661,.073,.124,.079)
    }
  })
  s.piece('dragon-head',b=>{
    for(const d of [-1,1]) {
      b.finish(.082,.49).tube(GOLD,[[d*.55,.304,-.056,.246],[d*.854,.718,-.227,.201],
        [d*.964,1.09,-.42,.123],[d*.865,1.478,-.622,.005]],.2,12)
      b.tube(PEARL,[[d*.813,.77,-.076,.041],[d*.935,1.033,-.302,.031],[d*.916,1.252,-.447,.009]])
      for(let i=0;i<3;i++) b.gem(i===1?sky:lav,d*.626,-.44+.22*i,-.01,.242,.486,.23,d*(.507+i*.068))
    }
    b.finish(.08,.51).ball(0x7770dd,0,0,0,.956,.772,.71,0,24)
    b.ball(lav,0,-.051,.094,.885,.657,.726,0,19)
    for (const d of [-1,1]) {
      b.ball(PEARL,d*.403,.032,.686,.236,.291,.116,-d*.19,0+14)
      b.ball(0x2e2256,d*.408,.046,.738,.195,.235,.113,-d*.16,14)
      b.finish(.56,.55).ball(sky,d*.421,.003,.806,.121,.157,.083)
      b.finish(.09).ball(0x472460,d*.435,.03,.872,.053,.114,.025)
      b.finish(.84).ball(CREAM,d*.416,.117,.882,.053)
      b.finish(.09,.33).ball(0x5f429f,d*.445,.265,.713,.291,.079,.096,d*.41)
    }
    b.finish(.1,.24).ball(0xffddc3,0,-.252,.69,.592,.331,.458,0,18)
    for(const d of [-1,1]) {
      b.ball(0x794e75,d*.189,-.168,1.101,.052,.067,.035)
      b.bar(CREAM,[d*.325,-.43,.949],[d*.308,-.631,.999],.085,.013)
    }
    b.gem(sky,0,.442,.032,.204,.736,.242,-.03)
    b.finish(.34,.67).star(GOLD,0,.464,.658,.326,.159,4,.52)
    b.star(rose,0,.465,.777,.147,.063,4)
  })
  s.piece('jaw',b=>{
    b.ball(violet,0,0,.03,.495,.236,.434)
    b.ball(0xc04879,0,.094,.078,.446,.171,.429)
  })
  s.piece('drake-wing',b=>{
    const p=[[.02,0,0],[.44,1.07,-.105],[1.06,1.636,-.23],[1.981,1.71,-.29],
      [1.632,.824,-.314],[1.181,.612,-.263],[1.154,.187,-.212],[.672,.254,-.054],[.45,-.142,-.044]]
    for(let i=1;i<p.length-1;i++) b.tri(i%2?0xce87ec:0xffacd9,p[0],p[i+1],p[i])
    b.tube(violet,p.slice(0,4),.099)
    for(let i=4;i<9;i+=2) {
      b.bar(0x8852bd,p[1],p[i],.056,.033)
      b.star(PEARL,...p[i],.174,.054,4)
    }
    b.star(GOLD,...p[3],.238,.084,4)
  })
  s.piece('drake-foot',b=>{
    b.ball(0x6146a8,0,.23,.091,.381,.287,.506)
    for(let i=-1;i<=1;i++) b.ball(PEARL,i*.202,.123,.502,.105,.112,.232)
  })
  s.piece('tail-scale',b=>{
    b.ball(0x704fbb,0,0,0,.389,.312,.326,0,11)
    b.gem(sky,0,.186,0,.108,.481,.113,-.207)
  })
  s.piece('tail-star',b=>b.finish(.31,.48).star(GOLD,0,0,0,.381,.155))
}

export function guardianParts(s) {
  s.piece('king',b=>jelly(b,0x318bff))
  s.piece('crown',crown)
  s.piece('orb',b=>{
    b.finish(.19,.85).ball(0x51e6ff,0,0,0,.222)
    b.ring(GOLD,0,0,0,.223,.223,.039,'xz')
    b.finish(.67,.45).star(CREAM,0,0,.211,.122,.028,4)
  })
  witchParts(s)
  stoneParts(s)
  dragonParts(s)
}

export function guardian(s,f,now) {
  if(!s.library.has('king')) guardianParts(s)
  const t=f.step
  const wind=f.state==='warn'?ease(f.age/f.windup):0
  const rest=f.state==='rest',asleep=f.state==='sleep'
  const move=Number(f.state==='rush')
  const air=Number(f.state==='leap')
  const bounce=Math.sin(now*3.8)*.04
  const squash=1-wind*.164+bounce+air*.085-move*.119
  const look=asleep?.1:radians(f)
  s.light(f.hit/.15,wind*(.38+.3*Math.sin(now*26))+(f.enraged?.115:0),f.enraged?.32:0)
  s.push(f.x,f.y,0,0,0,0,f.dir,1,1)
  switch(f.kind) {
    case 'king':{
      s.push(0,0,0,0,look)
      s.add('king',0,0,0,0,0,.03*Math.sin(t*4),2.53/Math.sqrt(squash),2.51*squash,2.45)
      s.add('crown',-.138,1.761*squash,0,0,0,.108+Math.sin(t*2)*.104,1.22)
      for(let i=0;i<3;i++){
        const a=i*TAU/3+now*1.7
        s.add('orb',Math.cos(a)*1.5,.92+Math.sin(a*2)*.417,Math.sin(a)*1.052,.37+a,0,.57,.76)
      }
      s.pop()
      break
    }
    case 'witch': {
      s.push(0,0,0,0,look,-move*.19)
      s.add('robe',0,.061,0,0,0,0,1/squash,squash,1)
      s.add('witch',0,1.514*squash,0,.03,0,.052*Math.cos(now*2),1.036)
      s.add('staff',.818,.732,.21,.12,0,-.26+wind*.462+.14*Math.sin(t*3.41))
      s.pop()
      break
    }
    case 'golem': {
      for(const d of [-1,1]) s.add('pillar-foot',.519*d,.03-Math.min(0,d*bounce*move),-d*.294,0,.414)
      s.push(0,.504,0,0,look,-.217*move,1,squash,1)
      s.add('golem')
      s.add('sentinel',0,1.703+.073*Math.cos(now*4),0,.12)
      for (const d of [-1,1]) {
        s.add('fist',d*1.16+move*.34,.328+d*bounce*2+wind*1.58+air,.26,-.11,.3,.194*d)
      }
      s.pop()
      break
    }
    case 'dragon': {
      for(let i=0;i<8;i++){
        const u=i/7
        s.add('tail-scale',-.631-u*2.36,.52+.366*u+.475*Math.sin(t*3.9-u*2.96)*u,
          -.257-u*.4,0,0,.05,1-u*.37)
      }
      s.add('tail-star',-3.052,.887+.47*Math.sin(t*3.9-2.96),-.63,0,0,now*1.5)
      for(const d of [-1,1])s.add('drake-foot',.478*d,0,-d*.295,0,.485)
      s.push(0,1.024*squash,0,0,look*.65,-move*.235)
      for(const d of [-1,1]) s.add('drake-wing',.56*d,.36,-.362,.27,d*Math.sin(t*5.15)*.283,
        d*(.226*Math.sin(t*(f.enraged?5.5:4))-.05+wind*.27),d*.951,.913,.92)
      s.add('drake')
      s.push(.193,1.084+bounce*1.92,.455,.049+wind*.11,look*.32,.062*Math.sin(t*2))
      s.add('dragon-head')
      s.add('jaw',0,-.513-wind*.16,.532,-.14+.41*wind)
      s.pop()
      s.pop()
    }
  }
  s.pop()
  s.light()
}
function radians(f) {return f.kind==='dragon'?.748:.531}
