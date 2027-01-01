import {tint, GOLD,INK,CREAM,PEARL} from './forge.js'
import {TAU,clamp,ease} from '../math.js'

const berry=0xe83875,pale=0xff9cad,fire=0xff4d58,grape=0x8051cc,plum=0x5a366e
const mint=0x4cd7a8,aqua=0x6de5f4,blue=0x347ee9,lemon=0xffdc47
export function eyes(b,y,z,w=.14,size=.08,evil=0,dark=false) {
  for(const d of [-1,1]) {
    const x=d*w
    b.finish(.1,.11).ball(dark?PEARL:INK,x,y,z,size*.74,size*1.19,size*.53,d*-.19,12)
    b.finish(.89).ball(CREAM,x-size*.21,y+size*.48,z+size*.45,size*.26,size*.29,size*.21,0,8)
    if(evil) {
      b.finish().ball(dark?GOLD:INK,x+.009*d,y+size*1.32,z+size*.29,size*1.45,size*.255,size*.31,d*evil,10)
    }
    b.finish(.13,.09).ball(0xff7195,x*1.46,y-.75*size,z-size*.47,size*.71,size*.35,size*.27,0,7)
  }
  b.finish()
}

export function jelly(b,color) {
  const hi=tint(color,0xffefdc,.35)
  b.finish(.04,.64).hull(color,[[.019,.07],[.04,.349,.349,0,0,tint(color,plum,.48)],
    [.14,.492],[.254,.524],[.44,.483],[.602,.395],[.704,.276,.276,0,0,hi],
    [.789,.132,.132,0,0,hi],[.84,.032,.032,0,0,hi],[.896,.004,.004,-.044,0,CREAM]],22)
  b.finish(.13,.12).ball(0xb9eeff,0,.263,.463,.298,.21,.081,0,14)
  eyes(b,.359,.504,.147,.076,.28)
  b.finish(.66,.3).ball(CREAM,-.221,.561,.374,.097,.044,.028,.63,10)
  b.ball(CREAM,-.107,.638,.35,.023)
  b.finish().tube(INK,[[-.06,.252,.549],[0,.276,.555],[.066,.252,.549]],.018)
  b.star(lemon,.224,.579,.334,.073,.036,4)
}
export function mushroomHat(b,y,z,w,c) {
  const k=b.count
  b.finish(.06,.27).hull(c,[[-.085,.107,.107,0,0,GOLD],[-.076,.446,.405,0,0,PEARL],
    [-.037,.639,.565,0,0,CREAM],[.03,.674,.592],[.155,.615,.538],[.324,.468,.421],
    [.426,.31,.29,0,0,tint(c,0xffd4ce,.29)],[.482,.014]],22)
  for(let i=0;i<8;i++) {
    const a=TAU*i/8
    b.finish(.24,.26).ball(CREAM,.591*Math.sin(a),.134,.515*Math.cos(a),.085,.083,.083,0,10)
  }
  for(let i=0;i<5;i++) {
    const a=.57+TAU*i/5
    b.ball(0xffdf9a,.433*Math.sin(a),.329,.394*Math.cos(a),.072,.084,.085,0,9)
  }
  b.transform(k,0,y,z,0,0,-.052,w)
  b.finish()
}

export function mobParts(s) {
  s.piece('jelly',b=>jelly(b,0x219cff))
  s.piece('mob-foot',b=>{
    b.ball(plum,.017,.116,.078,.158,.123,.173)
    b.ball(0x412653,.018,.046,.089,.164,.044,.18)
  })
  s.piece('cap',b=>{
    b.hull(0xffdfa2,[[.109,.186,.172],[.196,.375,.314],[.326,.39,.35],[.642,.312,.31],[.707,.262,.24]],16)
    for(const d of [-1,1]) b.ball(0xe78551,d*.359,.402,.08,.09,.143,.089,.55*d)
    eyes(b,.43,.326,.149,.07,.36)
    mushroomHat(b,.724,0,.921,fire)
    b.ball(berry,0,.325,.35,.046,.04,.028)
    b.ball(0xff714d,.004,1.124,0,.148,.126,.153)
    b.leaf(mint,0,1.09,.024,.196,.219,.025,.105)
    b.leaf(0x66ad7d,0,1.08,0,-.283,.109,.01,.12)
  })
  s.piece('spout',b=>{
    b.ball(0x479394,0,.348,0,.282,.265,.257)
    for(let i=0;i<7;i++) {
      const a=TAU*i/7
      b.leaf(mint,0,.282,.016,Math.sin(a)*.59,.107+.23*Math.cos(a),Math.cos(a)*.462,.178)
      b.ball(i%2?lemon:0xf89a42,.373*Math.sin(a),.83+.373*Math.cos(a),-.093,.157,.192,.107,-a)
    }
    b.finish(.09,.39).ball(0xec6268,0,.8,0,.411,.381,.345,0,16)
    eyes(b,.898,.306,.173,.07,.32)
    b.finish(.06,.3).bar(berry,[0,.735,.27],[0,.703,.525],.12,.188,16)
    b.ring(GOLD,0,.703,.535,.158,.151,.049)
    b.ball(0x68245c,0,.706,.53,.14,.14,.022)
  })
  s.piece('roll',b=>{
    for(let i=0;i<10;i++) {
      const a=i*TAU/10
      b.bar(0xde6a28,[Math.cos(a)*.355,Math.sin(a)*.359,-.06],[Math.cos(a+.176)*.606,Math.sin(a+.176)*.604,-.02],.164,.018,5)
    }
    b.finish(.05,.38).ball(0xff9c43,0,0,0,.498,.501,.45,0,16)
    b.ball(PEARL,0,-.045,.226,.391,.333,.292,0,15)
    eyes(b,.038,.48,.182,.075,.4)
    b.ball(plum,0,-.072,.53,.087,.067,.06)
    for(const side of [-1,1]) {
      b.ball(berry,.319*side,.314,.253,.115,.127,.07)
      b.ball(plum,.263*side,-.367,.215,.127,.13,.12)
    }
  })
  s.piece('guard',b=>{
    b.hull(plum,[[.165,.157],[.245,.419],[.344,.395],[.936,.313],[1.06,.303]],10)
    b.hull(GOLD,[[.315,.425],[.382,.408]],10)
    for(const d of [-1,1]) {
      b.ball(0x7e74ba,d*.405,.754,0,.17,.198,.244)
      b.ball(0x372457,d*.535,.53,.133,.148)
    }
    b.finish(.045,.64).hull(0x5b4b96,[[.795,.31],[.87,.442],[1.215,.461],[1.345,.381],[1.445,.191],[1.511,.001]],12)
    b.ball(INK,0,1.008,.347,.381,.219,.19)
    eyes(b,1,.511,.156,.084,0,true)
    b.ring(GOLD,0,1.158,0,.47,.47,.042,'xz')
    b.star(GOLD,0,1.286,.423,.146,.085,4)
    b.finish(.16,.48).gem(aqua,0,1.388,0,.11,.352,.13,-.095)
  })
  s.piece('shield',b=>{
    b.finish(0,.44).ball(GOLD,0,0,0,.418,.498,.127,0,14)
    b.ball(0x554d9e,0,0,.036,.358,.441,.099,0,12)
    b.star(aqua,0,0,.138,.303,.087,4,.62)
    b.star(PEARL,0,0,.201,.123,.043,4)
  })
  s.piece('bat',b=>{
    for(const d of [-1,1]) {
      b.ball(plum,d*.21,.232,0,.136,.266,.135,d*-.448)
      b.ball(berry,d*.235,.247,.068,.087,.171,.094,d*-.49)
    }
    b.ball(0x764fb7,0,0,0,.368,.336,.322,0,15)
    b.ball(0xffbdcf,0,-.062,.22,.298,.208,.152)
    eyes(b,.011,.355,.134,.06,.28)
    for(const d of [-1,1]) b.bar(CREAM,[d*.056,-.082,.372],[d*.056,-.183,.367],.036,.002)
    b.star(0xffca53,0,.2,.266,.096,.064,4)
  })
  s.piece('bat-wing',b=>{
    const w=[[-.092,0,0],[.123,.27,-.06],[.406,.342,-.01],[.559,.259,.044],
      [.473,.011,.016],[.269,-.052,.06],[.167,-.165,.044]]
    for(let i=1;i<w.length-1;i++) b.tri(i%2?grape:plum,w[0],w[i+1],w[i])
    b.tube(0x59369b,w.slice(0,5),.03,6)
    b.bar(berry,w[1],w[5],.024,.012)
  })
  s.piece('moth',b=>{
    for(const d of [-1,1]) {
      b.tube(berry,[[d*.067,.17,.03],[d*.092,.387,.032],[d*.215,.447,.066]],.023,6)
      b.ball(GOLD,d*.216,.458,.067,.061)
    }
    b.ball(0xff7789,0,-.181,0,.216,.275,.217)
    b.ball(PEARL,0,.062,.061,.294,.278,.251)
    eyes(b,.073,.29,.11,.072,.06)
    b.star(berry,0,-.263,.221,.132,.041)
  })
  s.piece('moth-wing',b=>{
    b.ball(0xca4f86,.274,.262,0,.305,.492,.104,-.718)
    b.ball(0xff9c57,.29,.272,.05,.246,.427,.098,-.718)
    b.ball(GOLD,.229,-.14,0,.22,.35,.11,-1.98)
    b.ball(berry,.222,-.136,.04,.175,.278,.102,-1.98)
    b.star(PEARL,.365,.36,.139,.154,.049,4)
    b.ball(lemon,.188,.226,.135,.066)
    b.ball(PEARL,.342,-.235,.137,.062)
  })
  s.piece('prism',b=>{
    b.finish(.06,.65).hull(0x6854b2,[[-.62,.004],[-.29,.36],[.13,.46],[.35,.276],[.574,.005]],7,.15,true)
    b.ball(0x342262,0,0,.241,.328,.222,.19)
    eyes(b,.026,.409,.122,.063,.2,true)
    b.star(GOLD,0,.29,.301,.126,.06,4)
    for(const d of [-1,1]) b.gem(0xe685ff,d*.405,-.24,.064,.106,.616,.123,d*.211)
  })
  s.piece('ember',b=>{
    b.ball(0xf2648f,0,0,0,.476,.428,.416,0,16)
    b.ball(0xffa262,0,-.003,.135,.419,.372,.338)
    b.ball(PEARL,0,-.035,.262,.372,.297,.235)
    eyes(b,.002,.472,.161,.074,.34)
    b.star(GOLD,0,.277,.353,.15,.05)
    b.bar(0xd0613a,[0,-.11,.453],[0,-.122,.689],.088,.007)
    for(let j=0;j<6;j++) b.ball(0xff604f,-.076,-.202+j*.107,-.272,.107,.117,.457)
  })
  s.piece('ember-wing',b=>{
    for(let i=0;i<3;i++) b.ball(i%2?GOLD:0xff867e,.191,.121-i*.125,0,.116,.346-i*.046,.082,-.92-i*.35)
  })
}
function flaps(s,kind,f,t) {
  const k=kind==='moth'?10:18
  for(const d of [-1,1]) {
    const v=kind==='bat'?.266:kind==='ember'?.303:.103
    s.add(kind+'-wing',d*v,.012,-.036,.16,d*(.22+Math.cos(t*k)*.53),d*Math.sin(t*k)*.489,d,1,1)
  }
}
export function creatureModel(s,f,now) {
  const t=f.step
  const warn=f.state==='warn'?ease(f.age/f.windup):0
  const pulse=Math.sin(t*5.6), dir=f.dir
  const move=clamp(Math.abs(f.vx),0,1)
  const hop=Math.sin(t*10)
  const squish=1-.25*warn+(.028+.041*move)*pulse+Math.max(0,f.vy)*.032
  const tilt=.055*pulse-.096*move
  s.push(f.x,f.y,0,0,0,0,dir,1,1)
  s.light(f.hit>0?f.hit/.15:0,warn*(.49+.26*Math.sin(now*33)),warn*.63)
  switch(f.kind) {
    case 'jelly':
      s.add('jelly',0,0,0,0,.536,tilt,1/squish**.46,squish,1)
      break
    case 'roll':
      s.add('roll',0,.542-.09*warn,0,0,.48,f.danger?-f.age*14:tilt,1,squish,1)
      break
    case 'cap':case 'guard':case 'spout':{
      if(f.kind!=='spout')for(const d of [-1,1]) {
        const x=d*(.14-move*hop*.135)
        s.add('mob-foot',x,.096*Math.max(0,d*Math.cos(t*10))*move,-d*.138,0,.54)
      }
      const bounce=f.kind==='spout'?0:Math.abs(hop)*.083*move
      s.add(f.kind,0,bounce,0,0,f.kind==='spout'?1:.56,tilt,1,squish,1)
      if(f.kind==='guard') {
        const open=f.state==='rest'
        s.add('shield',.53+(f.danger?.51:0),.59+bounce,.327,open?1.29:0,.97,0,open?.77:1)
      }
      break
    }
    default:{
      s.push(0,f.h*.48,0,0,.36,tilt,1,squish,1)
      s.add(f.kind)
      if(f.kind!=='prism') flaps(s,f.kind,f,t)
      s.pop()
    }
  }
  s.pop()
  s.light()
}
