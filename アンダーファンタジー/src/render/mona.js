import {CREAM,GOLD,PEARL} from './forge.js'
import {clamp,smooth,TAU} from '../math.js'
import {hypercube,edges} from '../dimension.js'

const fur=0x322954,mane=0x4e437c,inner=0xee8eb2,plum=0x673296
const violet=0xa153c1,thistle=0xe49ada,brass=0xba682d,sky=0x39dddd

function makeBook(b){
  const red=0x953c70
  for(const d of [-1,1]){
    const k=b.count
    b.finish(.12,.31).box(red,.337,0,0,.685,.055,.735)
    b.box(0xffcc58,.341,.026,0,.663,.017,.686)
    b.finish(.34,.18).box(0xffde92,.332,.086,0,.639,.102,.67)
    for(let i=0;i<3;i++)b.box(i===2?CREAM:0xffedbf,.332,.074+.033*i,0,.644,.018,.683)
    for(const z of [-1,1])b.finish(.22,.54).box(GOLD,.617,.02,z*.336,.119,.084,.071)
    for(let i=0;i<4;i++)b.finish(.12).box(0xc98787,.31,.152,.076+i*.06,.31+i*.04,.006,.013)
    b.transform(k,0,0,0,0,0,d*.083,d,1,1)
  }
  b.finish(.15,.46).box(plum,0,.028,0,.146,.109,.748)
  b.finish(.36,.51).star(GOLD,0,.038,.389,.098,.032,4)
  b.finish(.22).tube(0xf46593,[[-.083,.15,.16],[-.103,.16,.341],[-.08,.096,.411],[-.039,-.103,.422]],.027)
  b.finish(.46,.46).gem(0xffcf61,-.039,-.092,.422,.057,-.159,.034)
  for(const d of [-1,1])for(let i=0;i<3;i++) {
    b.finish(.45,.2).leaf(i===1?PEARL:CREAM,.461*d,.05,-.192,.546*d-i*.072*d,.394-.16*i,.021,.109)
  }
}

function makeHead(b){
  b.finish(.135,.12).ball(fur,0,0,0,.487,.398,.372,0,19)
  for(const d of [-1,1]){
    // Triangular ears with a folded inner edge and a soft outer tuft.
    b.finish(.13,.16).hull(fur,[[.112,.196,.105,.306*d,-.023],[.214,.199,.115,.319*d,-.018],
      [.411,.119,.093,.425*d,-.034,mane],[.614,.01,.012,.493*d,-.037,0x675d9c]],9)
    b.finish(.23).tri(inner,[d*.208,.255,.112],[d*.487,.254,.086],[d*.475,.531,.035])
    b.finish(.24).leaf(0xf8a9bf,d*.373,.294,.091,.064*d,.132,.011,.039)
    b.finish(.12,.14)
    for(let i=0;i<3;i++){
      b.leaf(i===1?mane:fur,.337*d,-.015-i*.042,.058,d*(.195-i*.02),.053-i*.095,.059,.075)
    }
    b.finish(.22,.21).ball(mane,.103*d,-.123,.325,.135,.079,.066,0,11)
    b.finish(.43,.27).ball(inner,.295*d,-.119,.276,.06,.023,.028,d*.193,9)
    for(let i=0;i<2;i++){
      b.finish(.51,.1).bar(0xffd4be,[.268*d,-.113-i*.046,.278],[.503*d,-.064-i*.115,.223],.008,.002,5)
    }
    b.finish(.09,.16).bar(0x21193c,[.035*d,-.112,.402],[.1*d,-.16,.391],.019,.009,6)
    // The gold frames sit clear of the muzzle. Their bridge is one piece.
    b.finish(.21,.57).ring(brass,.18*d,.004,.382,.145,.137,.021,'xy',22,5)
    b.finish(.39,.47).ring(0xffcf63,.18*d,.01,.394,.143,.136,.014,'xy',22,5)
    b.bar(GOLD,[.32*d,.022,.377],[.432*d,.079,.097],.012,.013,6)
    const top=b.count
    b.finish(.25,.13).leaf(mane,-.04,0,0,.12,.112,.05,.05)
    b.transform(top,.159*d,.172,.303,0,.21*d,.132*d)
  }
  b.finish(.16,.15).ball(0x371334,0,-.162,.37,.083,.063,.029,0,11)
  b.finish(.37,.14).ball(0xf58291,0,-.194,.385,.056,.029,.019,0,9)
  b.finish(.29,.43).ball(0xff96a5,0,-.089,.4,.049,.031,.028,0,11)
  b.finish(.32,.46).tube(GOLD,[[-.042,.02,.39],[0,.043,.416],[.042,.02,.39]],.016,6)
  b.finish(.34,.19).star(0xffc94e,0,.157,.356,.052,.022,4)
  // Beret, crescent badge and feather.
  const hat=b.count
  b.finish(.21,.34).hull(0xbd79df,[[0,.277,.255],[.061,.326,.296,.02,0,plum],
    [.073,.355,.327,.021,.038,GOLD],[.102,.383,.365,.04,0,0x8141ad],
    [.181,.397,.356,.088,0,violet],[.247,.313,.302,.071,0,0xc873de],
    [.302,.185,.145,.053,0,0xd282e2],[.311,.012,.007,.05,0,thistle]],18)
  b.finish(.22,.43).ring(0xffdb8e,.061,.129,.012,.384,.36,.019,'xz',23)
  b.ball(GOLD,.053,.31,0,.061,.044,.057,0,9)
  const curve=[]
  for(let i=0;i<=12;i++){
    const f=i/12,a=.36*Math.PI+Math.PI*1.412*f
    curve.push([-.042+.127*Math.cos(a),.209+.133*Math.sin(a),.374,.007+.043*Math.sin(f*Math.PI)])
  }
  b.finish(.44,.66).tube(0xffc544,curve,.035,7)
  b.finish(.72,.59).star(PEARL,.009,.231,.405,.069,.018,4)
  b.finish(.4,.33).leaf(0x40dabc,.253,.171,.081,.36,.309,-.142,.101)
  b.leaf(0xa7ffe3,.287,.181,.102,.316,.294,-.147,.051)
  b.bar(PEARL,[.218,.181,.133],[.583,.46,-.03],.015,.005,5)
  b.transform(hat,.091,.255,.081,0,.109,-.221)
}

function parts(s){
  s.piece('mona-book',makeBook,2)
  s.piece('mona-head',makeHead,2)
  s.piece('mona-eyes',b=>{
    for(const d of [-1,1]){
      const x=.171*d
      b.finish(.1,.25).ball(0x251a41,x,0,0,.103,.125,.056,0,11)
      b.finish(.41,.42).ball(sky,x,-.012,.021,.089,.108,.045,0,12)
      b.finish(.13).ball(0x21304c,x,.016,.044,.073,.086,.035,0,10)
      b.finish(.96).ball(0xffffff,x-.029,.067,.071,.032,.034,.016,0,7)
      b.finish(.91,.27).star(PEARL,x+.034,-.037,.07,.037,.017,4)
    }
  },2)
  s.piece('mona-coat',b=>{
    b.finish(.14,.26).hull(plum,[[.154,.123,.166],[.193,.425,.317,0,0,0xae4aa6],
      [.251,.424,.322,0,0,GOLD],[.278,.417,.315,0,0,violet],[.456,.329,.295,0,0,plum],
      [.633,.308,.271,0,0,thistle],[.719,.186,.171]],16)
    for(const d of [-1,1]){
      b.finish(.15).ball(fur,d*.207,.24,.168,.117,.104,.154)
      b.finish(.24).ball(0xff9c95,d*.107,.581,.293,.128,.059,.076,.46*d)
      b.leaf(0xff8189,d*.037,.57,.312,d*.129,-.198,.107,.053)
      b.finish(.32).star(PEARL,.224*d,.352,.267,.049,.022,4)
    }
    b.finish(.41).star(GOLD,0,.557,.376,.126,.041,5,.595)
    b.finish(.58,.73).ball(sky,0,.559,.412,.047)
  },2)
  s.piece('mona-tail',b=>{
    b.finish(.14,.19).tube(mane,[[0,0,0,.067],[.216,.014,0,.072],[.377,.083,-.053,.082],
      [.451,.246,-.093,.083],[.438,.436,-.117,.084],[.366,.516,-.121,.077],[.266,.493,-.127,.059]],.069,8)
    b.finish(.32).star(0xffb753,.273,.482,-.121,.119,.053,4)
  },2)
  s.piece('mona-sleeve',b=>{
    b.finish(.19,.24).ball(violet,0,.133,0,.111,.189,.113)
    b.finish(.35,.51).ring(GOLD,0,.243,0,.101,.11,.022,'xz',13)
    b.finish(.13,.23).ball(fur,0,.337,0,.116,.12,.109)
    b.finish(.4).ball(inner,0,.326,.106,.054,.042,.015,0,8)
    for(let i=-1;i<=1;i++)b.ball(inner,.054*i,.389-.012*Math.abs(i),.086,.021,.024,.01,0,6)
  })
  s.piece('cube-ray',b=>b.finish(.56,.37).bar(0xffc933,[0,0,0],[0,1,0],1,1,5),32)
  s.piece('cube-node',b=>b.finish(.93,.64).ball(PEARL,0,0,0,1,1,1,0,5),16)
  s.piece('book-twinkle',b=>b.finish(.81,.67).star(0xffffab,0,0,0,1,.211,4,.32),8)
}
function wire(s,time){
  const pts=hypercube(time*1.42)
  for(const [i,j] of edges){
    const [x,y,z]=pts[i],v=pts[j]
    const dx=v[0]-x,dy=v[1]-y,dz=v[2]-z
    const n=Math.hypot(dx,dy,dz)
    s.add('cube-ray',x,y,z,Math.acos(clamp(dy/n,-1,1)),Math.atan2(dx,dz),0,.071,n,.071)
  }
  for(const [x,y,z] of pts)s.add('cube-node',x,y,z,0,0,0,.131)
}
export function mona(s,g,time,m){
  if(!s.library.has('mona-head'))parts(s)
  const wave=1-smooth(1.36,5.8,Math.abs(g.h.x-m.x))
  const face=clamp((g.h.x-m.x)*.117,-.41,.41)
  const bob=.076*Math.sin(time*2.63)
  s.push(m.x,m.y+.52+bob,-.74,0,face*.44,.022*Math.sin(time*2.31),.933)
  s.add('mona-book',0,0,0,.069)
  s.add('mona-coat')
  s.add('mona-tail',.25,.283,-.152,0,.35*Math.cos(time*2.18),.167+.234*Math.sin(time*2.9))
  s.add('mona-sleeve',.277,.43,.142,.23,0,-1.47+wave*(.863+.35*Math.cos(time*10)))
  s.add('mona-sleeve',-.28,.43,.131,.39,0,1.39+.083*Math.cos(time*3.6))
  s.push(0,.926+.019*Math.cos(time*4.2),0,.011+.056*wave*Math.cos(time*3.7),face*.56,.038*Math.sin(time*2.55))
  s.add('mona-head')
  s.add('mona-eyes',0,.014,.317,0,0,0,1,Math.cos(time*1.76+1.16)>.995?.062:1,1)
  s.pop()
  s.push(-.826,.889+.069*Math.cos(time*4),.219,0,0,.166,.113)
  wire(s,time)
  s.pop()
  for(let i=0;i<6;i++){
    const a=time*1.62+i*TAU/6
    s.add('book-twinkle',Math.cos(a)*1.009,.42+.6*Math.sin(a*3.016),Math.sin(a)*.446,0,0,-a*.29,
      .035+.038*(.5+.5*Math.sin(a*2.34)))
  }
  s.pop()
}
