import {cloth} from './cloth.js'
import {GOLD,PEARL,CREAM,tint} from './forge.js'
import {OUTFITS} from '../sim/lands.js'
import {PINS} from '../sim/charms.js'
import {companion} from '../sim/battle.js'
import {clamp,sat,ease,mix,TAU} from '../math.js'

const leather=0x854853, deep=0x593551, lining=0xffdaa1
const blue=0x294284, silver=0xdaeeff
export const bladeGems=[0x8ef5fa,0x29e4d9,0x75c7ff,0xc68bff,0xff709e,0xffc741]
function setCostume(s,index) {
  const {hood,edge,scarf}=OUTFITS[index]
  const dark=tint(hood,edge,.69)
  // The hood's tip hooks back, with a curling seam and two-tone lining.
  s.piece('hood'+index,b=>{
    b.hull(hood,[
      [-.39,.055,.06,0,-.05,edge],[-.32,.375,.34,0,-.02,edge],[-.17,.52,.48,0,-.046,dark],
      [.02,.505,.5,0,-.05],[.25,.433,.41,0,-.08],[.38,.36,.35,-.04,-.165],
      [.507,.26,.291,-.11,-.282],[.573,.16,.185,-.189,-.406],
      [.60,.008,.008,-.256,-.5]],24)
    b.tube(hood,[[-.073,.33,-.17,.292],[-.178,.421,-.377,.244],[-.257,.446,-.55,.171],
      [-.301,.417,-.703,.126],[-.362,.328,-.83,.082],[-.395,.234,-.923,.04],[-.389,.158,-1.01,.007]],0,16)
    b.tube(dark,[[-.03,.44,-.024],[-.113,.531,-.172],[-.26,.59,-.475],[-.34,.528,-.718],
      [-.397,.393,-.856],[-.407,.221,-.976]],.012,5)
    b.ball(GOLD,-.39,.145,-1.01,.052)
    // Sewn opening. The lining and face use separate rings without
    // intersecting shells, even at an oblique camera angle.
    const from=b.count
    b.hull(hood,[[-.024,.418,.338],[.12,.5,.408],[.26,.472,.422],
      [.419,.465,.4,0,0,dark],[.477,.453,.384,0,0,hood],
      [.50,.446,.371,0,0,GOLD],[.526,.439,.357,0,0,PEARL],
      [.526,.407,.333,0,0,GOLD],[.477,.391,.314,0,0,0x8f4c4b]],36)
    b.finish(.38,.04).hull(0x242151,[[.467,.403,.324],[.51,.394,.323],[.569,.329,.282],
      [.616,.203,.209],[.639,.001,.001]],36)
    b.transform(from,0,.039,0,Math.PI/2)
    // Star brooch and feather.
    b.finish(.13,.15)
    // Quill with overlapping vanes, pinned outside the gold seam.
    const wing=b.count
    b.hull(CREAM,[[0,.013,.012],[.12,.057,.026],[.27,.075,.032],
      [.395,.061,.026,.014],[.476,.02,.016,.046],[.507,.002,.001,.065]],13)
    for(let i=0;i<6;i++){
      const v=i*.056
      const l=.096-Math.abs(i-2.5)*.009
      for(const side of [-1,1]) b.leaf(side<0?0xffe9d4:0xfffffd,0,.088+v,.021,side*l,.09,.006,.025)
    }
    b.tube(lining,[[0,.025,.039,.012],[0,.26,.041,.009],[.023,.394,.033,.006],[.056,.476,.019,.001]],.009,6)
    b.transform(wing,-.39,.286,.487,.073,0,-.185)
    const pin=b.count
    b.finish(.15,.41).star(0xb76438,0,0,0,.162,.049,5,.53,.15)
    b.star(GOLD,0,.006,.018,.152,.063,5,.49,.15)
    b.finish(.61,.39).ball(PEARL,0,.009,.074,.036,.037,.024)
    b.transform(pin,-.379,.266,.524,0,-.13,.032)

  })
  s.piece('coat'+index,b=>{
    b.hull(hood,[[.385,.272,.195,0,0,edge],[.401,.377,.242,0,0,edge],
      [.43,.372,.24,0,0,GOLD],[.468,.36,.234,0,0,PEARL],
      [.487,.35,.231],[.655,.257,.21],[.851,.283,.207],[.95,.206,.166],[1,.11,.105]],18)
    b.quad(blue,[-.13,.416,.245],[.136,.416,.245],[.046,.92,.212],[-.04,.92,.212])
    for(const side of [-1,1]){
      b.tube(GOLD,[[side*.152,.429,.233],[side*.069,.65,.211],[side*.052,.925,.202]],.016,6)
      b.ball(GOLD,side*.102,.795,.199,.034,.034,.024)
      b.star(PEARL,side*.246,.534,.153,.048,.022,4)
    }
    b.hull(leather,[[.632,.28,.228],[.704,.27,.223]],18)
    b.finish(.05,.45).box(GOLD,0,.674,.237,.156,.102,.027)
    b.box(deep,0,.674,.254,.105,.061,.019)
    b.box(GOLD,.034,.674,.267,.053,.017,.011)
    b.finish().hull(scarf,[[.841,.172,.138],[.897,.332,.251],
      [1,.357,.311],[1.083,.264,.207],[1.11,.08,.09]],18)
    b.ball(scarf,0,.956,.296,.353,.113,.186,-.15,18)
    b.ball(tint(scarf,0xffffff,.18),-.066,1.018,.321,.348,.098,.197,.18,18)
    b.ball(scarf,-.254,.994,.015,.174,.121,.128)
  })
  s.piece('sleeve'+index,b=>{
    b.hull(hood,[[-.056,.084,.09],[.027,.137,.13],[.203,.117,.108],
      [.273,.152,.137,0,0,edge],[.28,.157,.145,0,0,GOLD],[.312,.158,.139,0,0,PEARL],
      [.332,.116,.112,0,0,deep]])
    b.ball(leather,0,.345,0,.116,.124,.116)
    b.ball(tint(leather,0xfac482,.26),0,.347,.089,.06,.063,.048)
  })

}

export function travelerParts(s) {
  s.piece('eyes',b=>{
    for(const side of [-1,1]){
      b.finish(.96).ball(0xffaa2d,side*.15,.012,.614,.05,.105,.032,side*-.073,14)
      b.ball(0xfff3a1,side*.15,.018,.627,.042,.096,.028,side*-.065,14)
      b.ball(CREAM,side*.143,.064,.651,.025,.04,.012,0,10)
    }
  })
  s.piece('boot',b=>{
    b.ball(CREAM,0,.308,0,.132,.151,.129,0,12)
    b.hull(leather,[[.024,.158,.122,.042],[.11,.144,.115,.023],[.21,.115,.109],[.239,.14,.131]],14)
    b.ball(leather,.098,.11,.009,.161,.101,.127,-.08)
    b.ball(deep,.069,.046,.008,.205,.045,.133)
    b.hull(GOLD,[[.201,.137,.128],[.244,.15,.139]])
    b.star(GOLD,-.015,.153,.116,.048,.02,4)
  })
  s.piece('boot-wings',b=>{
    for(let j=0;j<3;j++) b.finish(.14,.38).ball(j===0?CREAM:0xffe8dc,
      -.116+.015*j,.141-j*.046,.086,.048,.152-j*.024,.038,1.02+j*.23,9)
    b.finish(.31,.34).ball(GOLD,-.056,.101,.128,.041)
  })
  s.piece('halo-feathers',b=>{
    for(let i=0;i<5;i++) {
      const a=.41+i*.198
      b.finish(.18,.26).ball(i===0?0xffffe3:0xeffeff,-(.184+i*.042),.223-i*.12,.008*i,.088,.38-i*.023,.064,a,11)
      b.finish(.5,.21).star(PEARL,-.239-i*.046,.341-i*.118,.067,.033,.019,4)
    }
    b.finish(.09,.42).star(GOLD,-.117,.062,.074,.149,.058)
  })
  s.piece('lamp',b=>{
    b.finish(.17,.61)
    b.ring(GOLD,0,-.075,0,.099,.109,.022)
    b.hull(0xc77c32,[[-.245,.167,.167],[-.23,.161],[-.154,.071],[-.107,.04],[-.092,.001]],8)
    b.hull(GOLD,[[-.483,.02],[-.449,.113],[-.412,.155],[-.39,.137]],8)
    b.finish(.98,.6).ball(0xffda51,0,-.315,0,.145,.146,.145,0,10)
    b.ball(CREAM,0,-.314,.096,.084,.116,.079,0,8)
    b.finish(.38,.48)
    for(const a of [0,Math.PI])
      b.bar(GOLD,[.122*Math.cos(a),-.234,.028],[.117*Math.cos(a),-.424,.028],.016)
    b.star(0xffffff,0,-.324,.174,.084,.015,4)
  })
  for (const [i,c] of bladeGems.entries()) {
    s.piece('sword'+i,b=>{
      const l=.96+i*.036, h=.093+i*.003
      b.finish(.07,.28).bar(0x562d59,[-.239,0,0],[.14,0,0],.051,.05)
      b.finish(.15,.83)
      b.ball(GOLD,-.24,0,0,.078)
      b.hull(GOLD,[[-.221,.027,.027,.07],[-.175,.052,.045,.107],[0,.07,.08,.14],[.175,.052,.045,.107],[.221,.022,.026,.063]],8)
      b.finish(.27,.65)
      for(const side of [1,-1]) {
        const a=[.14,0,.054*side],tip=[l+.17,0,0],p=[l-.1,0,.034*side]
        for(const j of [-1,1]) {
          const b1=[.215,h*j,0],b2=[l-.115,h*j*.74,0]
          const color=j>0?0xfafffd:tint(silver,c,.57)
          if(j*side>0) {b.quad(color,a,p,b2,b1);b.tri(tint(c,0xffffff,.46),p,tip,b2)}
          else {b.quad(color,a,b1,b2,p);b.tri(c,p,b2,tip)}
        }
      }
      b.finish(.29,.46).star(GOLD,.13,0,.08,.158,.044,4,.64)
      b.finish(.7,.6).star(c,.14,0,.122,.089,.042,4,.6)
      b.finish(.58,.26).star(c,.41,0,.064,.061,.01,4)
      b.bar(c,[.47,0,.057],[l-.028,0,.04],.014,.002,5)
    })
  }
  s.piece('pico',b=>{
    b.finish(.25,.34)
    b.star(0xff759b,0,0,-.011,.244,.124,5,.62)
    b.star(0xffcab5,0,.009,.018,.227,.115,5,.62)
    b.ball(0xffdaaf,0,0,.081,.132,.132,.088)
    for(const i of [-1,1]) b.finish(.1).ball(0x9a485f,i*.051,.015,.163,.019,.043,.015)
    b.finish(.95).star(0xfffbad,0,-.051,.182,.031,.013,4)
  })
  s.piece('pico-tiara',b=>{
    b.finish(.23,.46).hull(GOLD,[[0,.102,.078],[.045,.143,.116],[.064,.137,.109,0,0,PEARL]],9)
    for(let i=-1;i<=1;i++){
      b.finish(.22,.59).gem(0xffc733,.093*i,.039,0,.066,i?.146:.201,.051,.049*i)
      b.finish(.52,.33).ball(0xffe084,.144*i,i?.17:.216,0,.028,.032,.028,0,7)
    }
    b.finish(.58,.43).star(0xff6d9a,0,.058,.112,.067,.029,4)
  })
  s.piece('pico-wing',b=>{
    for(let i=0;i<3;i++) {
      b.finish(.25,.35).ball(i===2?0xffcae0:CREAM,.054-i*.015,.133-i*.053,0,.054,.174-i*.039,.038,-.88-i*.23,9)
    }
  })
}

// Angles here and in all actor rigs are local radians. Feet roll from heel
// to toe, the free hand swings the lantern like a pendulum, and the scarf
// follows the gait with a delay increasing along its length.
export function traveler(s,g,now,options={}) {
  const p=g.h,o=g.data.outfit
  if(!s.library.has('hood'+o)) setCostume(s,o)
  const walk=options.pose?0:clamp(Math.abs(p.vx)/5.6,0,1), ground=p.ground>=0
  const t=p.step, run=walk*(ground?1:0), fall=!ground && p.vy<0
  const hit=p.stun/.18,dash=Number(p.dash>0),bob=Math.sin(now*3.4)*.015+(1-Math.cos(t*2))*.036*run
  const slash=p.span&&p.swing ? 1-p.swing/p.span : 0, action=p.plunge||p.swing>0
  const swing=Math.sin(slash*Math.PI)
  const squeeze=1-.15*p.land/.16-.075*dash
  const lean=-.123*walk-.33*dash+.17*hit-.13*swing
  const flash=p.invincible && p.invincible<1.2 && p.recover && !options.snap ? .21+.18*Math.sin(now*30) : 0
  s.light(flash,hit*.43)
  s.push(p.x,p.y,.08,0,0,0,p.dir*squeeze**(-.5),squeeze,1)
  for(const side of [-1,1]) {
    const phase=t+(side<0?0:Math.PI)
    const flex=(ground?Math.sin(phase)*run:side*.81)*(p.plunge?.18:1)
    const x=side*.103+flex*.21+(.09*side*dash)
    const y=ground? Math.max(0,Math.cos(phase))*.155*run:.075+side*.045
    s.add('boot',x,y,-side*.132,0,.1,ground?-.31*flex:side*.34)
    if(g.data.levels.wing) s.add('boot-wings',x-.037,y+.023,-side*.132+.016,0,0,.54*Math.sin(now*16)*(ground?.17:1),g.data.levels.wing===2?1:.745)
  }
  s.push(0,.46+bob,0,0,0,lean)
  s.push(0,-.46,0)
  if(o===5)s.add('halo-feathers',-.159,.99,-.154,0,.26,Math.sin(now*5.1)*.11)
  cloth(s,o,p,now,walk,dash)
  const arm=.19+Math.sin(t)*run*.23-.26*hit
  s.push(-.186,.891,-.027,0,0,1.98+arm)
  s.add('sleeve'+o)
  s.push(0,.37,0,0,0,-1.98-arm+Math.sin(now*3.3)*.084+.39*walk-.116*Math.sin(t)*run)
  s.add('lamp')
  s.pop();s.pop()
  s.add('coat'+o,0,0,0,0,.51)
  const face=options.front??(.549+walk*.133)
  s.push(.018,1.359,0,Math.sin(now*3.4)*.02+(fall?.17:0),face,-lean*.49)
  s.add('hood'+o)
  if(g.data.pin) {
    const k='gem-'+g.data.pin
    if(!s.library.has(k)){
      const jewel=PINS.find(it=>it.id===g.data.pin)
      s.piece(k,b=>{
        b.finish(.14,.45).ball(0xffed92,0,0,0,.084,.084,.049)
        b.finish(.28,.7).ball(jewel.stone,0,.002,.024,.07,.07,.058)
        b.finish(.87).star(0xfffee9,-.025,.023,.08,.027,.01,4)
      })
    }
    s.add(k,-.392,.273,.609,0,-.13,.032)
  }
  s.add('eyes',0,.035,.012,0,0,0,1,!options.snap && Math.cos(now*2.35+1.61)>.994?.12:1,1)
  s.pop()
  let angle=-.415+.059*Math.sin(now*3.6)+.14*run*Math.sin(t)
  if(p.plunge) angle=-1.64
  else if(p.dash) angle=.19
  else if(p.magic>.03) angle=1.26
  else if(action) {
    const k=ease(clamp((slash-.046)/.7,0,1))
    angle=p.style==='rise'?mix(.26,2.17,k):p.style==='round'?mix(2.4,-3.93,k):
      p.style==='back'?mix(-1.16,1.64,k):mix(1.94,-1.23,k)
  }
  const armRot=action?Math.min(1.1,Math.max(-.83,angle*.47)):-.37+Math.sin(t)*run*.33
  s.push(.185,.841,.183,0,0,armRot-Math.PI*.5)
  s.add('sleeve'+o)
  s.add('sword'+g.data.levels.blade,0,.352,.094,0,0,angle-armRot+Math.PI*.5,1+.11*swing)
  s.pop()
  s.pop();s.pop();s.pop()
  s.light()
  const star=companion(g)
  s.push(star.x,star.y,.06,0,.37*p.dir,Math.sin(now*4.13)*.23,1.065+g.data.levels.fairy*.052)
  s.add('pico')
  if(g.data.rush?.wins)s.add('pico-tiara',-.017,.187,-.06,0,0,.109)
  for (const sign of [-1,1]) s.add('pico-wing',.156*sign,.036,-.024,0,0,Math.sin(now*16)*.57*sign,sign,1,1)
  s.pop()
  s.paint.uniforms.torch.value.set(p.x-.55*p.dir,p.y+.68,.45)
}
