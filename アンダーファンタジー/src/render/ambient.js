import {CREAM,GOLD,PEARL} from './forge.js'
import {mod} from '../math.js'

// Miniatures live several metres behind the playing plane. The silhouettes
// use the cave's own depth haze. No pick-ups or collision bodies are added.
function fish(s) {
  s.piece('sky-koi',b=>{
    b.finish(.24,.26).ball(0x72e6ee,0,0,0,.367,.184,.164,0,10)
    b.finish(.39,.29).ball(0xfff1c7,.076,-.064,0,.284,.127,.159,0,9)
    b.finish(.23,.31).leaf(0x4ec9e9,.122,.106,0,-.33,.181,.015,.095)
    for(const k of [-1,1]){
      b.finish(.23,.31).leaf(0xffce83,.047,-.047,.1*k,-.247,-.137,.165*k,.061)
      b.finish(.11,.16).ball(0x32528f,.228,.046,k*.127,.032,.042,.012,0,6)
      b.finish(.87,.34).ball(CREAM,.238,.058,k*.139,.012,.013,.006,0,5)
      b.finish(.74,.16).star(PEARL,-.068,.038,.162*k,.061,.009,4)
      b.ball(0xfffea2,-.169,.006,.15*k,.019,.021,.009,0,5)
    }
  })
  s.piece('koi-tail',b=>{
    b.finish(.33,.39).leaf(0x48cada,.062,0,0,-.343,.23,0,.133)
    b.leaf(0x59e6ff,.069,0,0,-.399,-.164,0,.113)
    b.finish(.41,.29).leaf(PEARL,.052,0,.021,-.284,.171,0,.052)
    b.leaf(0xb8fbf9,.052,0,.022,-.273,-.106,0,.049)
  })
}
function shoal(s,lo,hi,time) {
  fish(s)
  const a=time*.79+5.06
  for(let i=Math.floor((lo-a)/20);i*20+a<hi+2;i++) {
    const at=i*20+a,z=-6.25-2.81*mod(i*.39,1)
    for(let j=0;j<3;j++){
      const u=time-.43*j+i*1.379
      const t=u*1.42
      const x=at-j*.812+.11*Math.cos(t)
      const y=3.54+.48*Math.sin(t*.61)+.42*Math.sin(t*.37+i)+(j===1?.432:j?-.116:0)
      const w=[1.07,.78,.6][j]
      s.push(x,y,z+.54*Math.cos(t*.73)+j*.55,0,.137+.244*Math.sin(t),.142*Math.cos(t*.61),w)
      s.add('sky-koi')
      s.add('koi-tail',-.29,0,0,0,.69*Math.sin(u*6.5),.17*Math.cos(t*2.8))
      s.pop()
    }
  }
}

function wings(s){
  s.piece('honey-sprite',b=>{
    b.finish(.28).ball(0x995695,0,0,0,.044,.178,.046,0,7)
    for(const k of [-1,1])b.bar(GOLD,[0,.15,0],[k*.081,.284,0],.011,.016,5)
  })
  s.piece('honey-wing',b=>{
    b.finish(.31,.23).ball(0xbc66a5,.168,.135,0,.264,.139,.028,.77,8)
    b.ball(0xf47e99,.157,-.091,0,.198,.113,.026,-.62,8)
    b.finish(.51).ball(0xfff2ae,.16,.127,.008,.219,.099,.024,.77,8)
    b.ball(PEARL,.153,-.088,.011,.164,.081,.022,-.62,8)
    b.finish(.75).star(0xfffff4,.239,.183,.039,.081,.011,4)
  })
  s.piece('petal',b=>{
    b.finish(.31).leaf(0xffafbe,-.072,-.074,0,.129,.165,.028,.066)
    b.leaf(0xffebce,-.05,-.073,0,.118,.128,.077,.034)
  })
}
function meadow(s,lo,hi,time){
  wings(s)
  for(let i=Math.floor(lo/8);i*8<hi;i++){
    const t=time*1.4+i*3.14
    for(let j=0;j<2;j++){
      const a=t+j*1.27
      s.push(i*8+3.9+1.36*Math.sin(a*.68)+j,3.03+.51*Math.sin(a)+.36*Math.sin(a*2.28)+.36*j,
        -5.8+1.21*Math.cos(a),.268,.28+.6*Math.cos(a*.89),-.42*Math.cos(a),j?.66:.87)
      s.add('honey-sprite')
      for(const dir of [-1,1])s.add('honey-wing',0,0,0,0,dir*(.12+.974*Math.cos(a*7.42)),0,dir,1,1)
      s.pop()
    }
    for(let k=0;k<8;k++){
      const phase=t+i*2.71+k*1.416
      const x=i*8+k+.49*Math.cos(phase)
      const y=mod((i*2.71+k*1.416)*1.873-time*(.76+.11*(k%3)),9)-1
      s.add('petal',x,y,-3.19-mod(i+k*3.7,5),phase*.54,phase+1,phase*1.45,.582+.441*mod(i+k*1.35,1))
    }
  }
}

function pendants(s) {
  s.piece('chime-thread',b=>{
    b.finish(.43,.42).bar(PEARL,[0,0,0],[0,-1,0],.012,.012,5)
  })
  s.piece('chime-drop',b=>{
    b.finish(.48,.36).ring(0xffd075,0,-.116,0,.081,.112,.023,'xy',9,4)
    b.finish(.28,.6).gem(0x888be9,0,-.172,0,.154,-.69,.124)
    b.finish(.51,.38).gem(0x58edf8,0,-.202,.011,.135,-.604,.121)
    b.finish(.38,.37).ring(0xffce65,0,-.332,0,.162,.153,.027,'xz',12,4)
    b.finish(.76,.39).star(CREAM,0,-.41,.147,.119,.013,4,.27)
    b.finish(.42).ball(0xffc77a,0,-.891,0,.052,.069,.052,0,7)
  })
}
function windChimes(s,lo,hi,time) {
  pendants(s)
  for(let i=Math.floor(lo/11);i*11<hi;i++){
    const center=i*11+3.38
    const z=-6.7+Math.cos(i)*1.6
    for(let j=-1;j<=1;j++){
      const a=i*1.73+time*1.35+j*.744
      const drop=4.52+.58*Math.cos(i)-Math.abs(j)*.523
      s.push(center+j*.64,8.52,z+j*.354,.058*Math.sin(a*.77),0,.069*Math.sin(a))
      s.add('chime-thread',0,0,0,0,0,0,1,drop,1)
      s.add('chime-drop',0,-drop,0,0,.572*Math.sin(a*.81),.143*Math.sin(a+.9),j?.74:1.094)
      s.pop()
    }
  }
}

function sail(s){
  s.piece('moon-ship',b=>{
    b.finish(.27,.42).hull(0xc88966,[[-.29,.121,.122],[-.181,.584,.252,0,0,0xce8479],
      [.036,.787,.283,0,0,GOLD],[.107,.83,.312,0,0,PEARL],[.12,.73,.24,0,0,0xae6c77]],11)
    for(const k of [-1,1]){
      b.finish(.42,.53).tube(0xffbf56,[[k*.3,-.152,0,.135],[k*.618,-.09,0,.164],
        [k*.804,.072,0,.124],[k*.946,.32,0,.071],[k*.956,.486,0,.007]])
    }
    b.finish(.25,.36).bar(0xfabe74,[0,.071,0],[0,1.27,0],.031,.026,6)
    b.finish(.59,.54).star(0xffda83,0,1.326,0,.165,.064,4)
    b.finish(.47,.42).star(0xffe39c,.021,-.083,.319,.128,.039,5)
    for(let i=0;i<6;i++){
      const f=i/6,t=(i+1)/6
      const point=(y,v)=>[-.075*(1-y)+v*(.77-.694*y)+.091*Math.sin(Math.PI*y),
        .199+y*1.003+.061*Math.sin(v*3.14),.229*Math.sin(y*3.14)*Math.sin(1+v)]
      b.finish(.403,.26)
      for(let j=0;j<3;j++) {
        const x=j/3,u=(j+1)/3
        b.quad(j===1?0xffccb1:0xfff5d4,point(f,x),point(f,u),point(t,u),point(t,x))
      }
    }
    b.finish(.46,.41).leaf(0xedc7ff,-.039,1.193,0,-.594,-.226,.04,.112)
    b.finish(.64,.3).star(0xffffd4,.964,.462,0,.129,.022,4)
  })
}
function boats(s,lo,hi,time) {
  sail(s)
  const a=5.7+time*.532
  for(let i=Math.floor((lo-a)/21);i*21+a<hi;i++){
    const x=i*21+a,t=time+i*1.76
    s.add('moon-ship',x,2.97+.261*Math.sin(t*1.11)+.66*Math.cos(t*.47),-9.23+1.21*Math.cos(t*.42),
      .21,.17+.37*Math.cos(t*.6),.094*Math.sin(t*.82),1.07+mod(i*1.127,.49))
  }
}

const regions=[shoal,meadow,windChimes,boats]
export function ambient(s,zone,now,center,half) {
  const margin=half*1.625+2.71
  regions[zone](s,center-margin,center+margin,now)
}
