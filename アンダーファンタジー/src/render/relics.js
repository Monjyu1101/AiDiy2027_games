import {GOLD,CREAM,PEARL,INK} from './forge.js'
import {TAU,clamp} from '../math.js'
import {mushroomHat} from './folk.js'
import {mona} from './mona.js'

const bronze=0xa05a3b,wood=0xa64e40,berry=0xf14b68,navy=0x463375,ice=0x61eaff
function pieces(s) {
  s.piece('coin',b=>{
    b.finish(.135,.9)
    const start=b.count
    b.hull(GOLD,[[-.042,.001],[-.042,.174],[-.031,.192,.192,0,0,0xffdb3c],
      [.026,.192,.192,0,0,bronze],[.055,.173],[.063,.001]],24)
    b.transform(start,0,0,0,Math.PI/2)
    for(const d of [1,-1]) {
      b.ring(0xbe6725,0,0,.049*d,.174,.174,.017,'xy',22,5)
      b.ring(0xffe45a,0,0,.064*d,.155,.155,.019,'xy',21,6)
      b.ball(0xff9315,0,0,d*.062,.139,.139,.014,0,14)
      b.finish(.35,.82).star(0xffec76,0,0,d*.087,.133,.021,5,.58)
      b.finish(.92,.32).star(0xfffee1,-.073,.137,d*.079,.056,.016,4,.35)
    }
  },48)
  s.piece('shard',b=>{
    b.finish(.15,.72).star(0xaa437f,0,0,-.04,.479,.154,5,.55)
    b.finish(.14,.64).star(0xff9c30,0,0,.002,.45,.183,5,.56)
    b.finish(.41,.47).star(PEARL,0,0,.051,.394,.152,5,.56)
    b.finish(.35,.48).star(0xff6da2,0,0,.142,.244,.106,5,.6)
    b.finish(.89,.31).star(CREAM,0,0,.24,.092,.022,4)
    b.ring(GOLD,0,0,-.005,.327,.327,.024)
  })
  s.piece('base',b=>{
    b.box(0x783a4f,0,.057,0,1.181,.122,.71)
    for(let j=0;j<3;j++) b.box(j%2?0x9b3748:0xc54b46,0,.158+j*.14,0,1.145,.131,.681)
    for(const side of [-1,1]) {
      b.box(GOLD,.479*side,.295,0,.115,.548,.726)
      b.box(GOLD,.566*side,.306,.343,.066,.48,.035)
      for(const y of [.19,.4])b.ball(PEARL,.48*side,y,.37,.029)
    }
    b.box(GOLD,0,.484,0,1.18,.104,.718)
    b.box(navy,0,.544,0,1,.03,.617)
    b.box(GOLD,0,.428,.374,.298,.314,.081)
    b.ball(INK,0,.448,.421,.066,.068,.016)
    b.box(INK,0,.383,.421,.054,.09,.024)
  })
  s.piece('lid',b=>{
    for(let i=0;i<7;i++) {
      const a=i*Math.PI/6
      const y=.342*Math.sin(a), z=.364+.314*Math.cos(a)
      b.box(i%2?0xe14c54:0xc13f49,0,y,z,1.117,.161,.109,-.013)
    }
    for(const d of [-1,1]) {
      b.ball(0xae4343,.542*d,0,.352,.045,.336,.35,0,14)
      const band=Array.from({length:15},(_,i)=>[d*.489,.437*Math.sin(i*Math.PI/14)*.925,.35+.364*Math.cos(i*Math.PI/14)])
      b.tube(GOLD,band,.064,8)
    }
    b.box(GOLD,0,0,.349,1.233,.117,.789)
    b.star(PEARL,0,.251,.68,.131,.051)
  })
  s.piece('shroom',b=>{
    b.ball(0xfff3c5,0,.162,0,.651,.233,.613)
    mushroomHat(b,.147,0,1.19,berry)
    b.finish(.8,.41)
    for(const d of [-1,1]) {
      b.bar(PEARL,[0,.411,.652],[d*.15,.297,.694],.027,.026)
      b.bar(PEARL,[0,.298,.685],[d*.15,.184,.706],.027,.026)
    }
  })
  s.piece('ferry',b=>{
    b.hull(0x7256ab,[[-.556,.02,.01],[-.45,.37,.293],[-.17,.541,.686],[-.034,.553,.669]],8,Math.PI/8)
    b.hull(PEARL,[[-.182,.584,.741],[-.102,.585,.763],[-.05,.568,.743]],8,Math.PI/8)
    b.box(0xba96f1,0,-.122,0,.994,.161,1.086)
    b.box(GOLD,0,-.076,.044,.989,.097,1.15)
    b.box(CREAM,0,-.02,.018,1,.049,1.144)
    b.star(ice,0,-.318,.605,.148,.047,4)
  })
  s.piece('thorn',b=>{
    b.hull(0xff586b,[[.018,.209,.182,0,0,0x7b3155],[.178,.146,.118],
      [.327,.086,.085,0,0,0xf84e61],[.497,.004,.004,0,0,PEARL]],6,.15,true)
    b.ring(INK,0,.026,0,.179,.161,.038,'xz',8,4)
  })
  s.piece('marker',b=>{
    b.hull(navy,[[.01,.362],[.125,.403],[.215,.313],[.344,.186],[.442,.172]],8)
    b.bar(GOLD,[0,.21,0],[0,1.49,0],.126,.068,8)
    b.bar(navy,[0,.37,0],[0,1.385,0],.089,.062,8)
    b.hull(GOLD,[[1.315,.055],[1.441,.315],[1.525,.272]],7)
    b.hull(0x50498c,[[2.173,.294],[2.193,.334],[2.357,.126],[2.497,.002]],8)
    for(const d of [-1,1])b.bar(GOLD,[d*.241,1.457,0],[d*.226,2.174,0],.039,.028)
    b.ring(GOLD,0,2.46,0,.151,.149,.037)
    b.star(PEARL,0,.316,.19,.11,.023,4)
  })
  for(const lit of [true,false]) s.piece('light'+lit,b=>{
    b.finish(.22,.5).ball(lit?0xffb52c:0x5e5797,0,1.827,0,.226,.319,.219)
    b.finish(.69,.32).star(lit?CREAM:ice,0,1.836,.23,.206,.041,4,.43)
  })
  s.piece('sign',b=>{
    b.box(bronze,0,.562,0,.111,1.125,.112)
    b.box(0x9e584f,0,1.024,0,.98,.472,.181)
    b.box(0xe09256,0,1.053,.103,.916,.389,.06)
    b.tri(CREAM,[.369,1.04,.141],[.025,1.217,.141],[.025,.864,.141])
    b.box(CREAM,-.074,1.04,.149,.49,.14,.023)
    b.leaf(0x42b382,.11,.73,.014,.281,.028,.13,.11)
  })
  s.piece('arch',b=>{
    for(const d of [-1,1]) {
      b.hull(0xb7aafa,[[0,.398,.352,d*1.23],[.281,.34,.294,d*1.23],[.415,.248,.219,d*1.23],
        [2.21,.248,.219,d*1.23],[2.363,.359,.308,d*1.23],[2.557,.35,.307,d*1.23]],8)
      b.ring(GOLD,d*1.23,2.424,0,.359,.339,.067,'xz',12,5)
      b.ring(GOLD,d*1.23,.397,0,.266,.279,.05,'xz',12,5)
      b.gem(ice,d*1.23,2.48,0,.197,.864,.186,d*.135)
    }
    const arc=(r,z)=>Array.from({length:33},(_,i)=>[r*Math.sin(TAU*i/32),
      Math.max(-.296,r*Math.cos(TAU*i/32))+1.801,z]).filter((_,i)=>i<=8||i>=24)
    const ring=(r,z)=>Array.from({length:25},(_,i)=>[-r*Math.cos(Math.PI*i/24),
      2.284+r*Math.sin(Math.PI*i/24),z])
    b.tube(0x645caa,ring(1.214,0),.247,9)
    b.tube(GOLD,ring(1.168,.255),.054,6)
    b.tube(PEARL,ring(1.36,.162),.045,6)
    b.star(navy,0,3.532,.225,.648,.25,4,.48)
    b.star(GOLD,0,3.543,.298,.63,.227,4,.47)
    b.star(ice,0,3.537,.505,.344,.155,4,.57)
    for(let i=1;i<=7;i++) {
      const a=i*Math.PI/8
      b.ball(PEARL,-1.17*Math.cos(a),2.284+1.17*Math.sin(a),.316,.084)
    }
  })
  s.piece('halo',b=>{
    b.finish(.47,.45).ball(0x77dde4,0,1.54,0,1.165,1.786,.11,0,22)
    b.ball(0xbeffff,0,1.51,.048,.942,1.573,.085,0,22)
    b.finish(.76).star(CREAM,0,1.47,.151,.636,.109,4,.24)
    b.ring(GOLD,0,1.543,.08,1.018,1.547,.046)
  })
  for(const [id,color] of Object.entries({ally:0x46dbff,foe:0xff3866,seed:0xf67535,wave:0xff5481})) {
    s.piece('shot'+id,b=>{
      b.finish(.19,.48).ball(id==='ally'?0x554cbd:0x912752,0,0,0,1.12,1.12,.88,0,10)
      b.finish(.4,.57).ball(color,0,0,.291,1,1,.832)
      b.finish(.9,.5).star(0xfffaab,0,0,1.121,.785,.151,id==='ally'?5:4)
    })
  }
}

export function relics(s,g,now,lo,hi) {
  if(!s.library.has('coin')) pieces(s)
  const near=t=>t.x>=lo&&t.x<=hi
  const m=g.map.merchant
  if(m&&near(m))mona(s,g,now,m)
  for(const t of g.map.props) if(near(t)) s.add(t.kind==='arch'?'arch':'sign',t.x,t.y,-.742)
  s.add('arch',g.map.exit,g.map.exitY,-.505)
  if(!g.boss || g.bossDown) s.add('halo',g.map.exit,g.map.exitY,-.49,0,0,0,.966+.03*Math.sin(now*3),1,1)
  for(const [i,t] of g.map.lamps.entries()) {
    if(!near(t))continue
    s.add('marker',t.x,t.y,-.403)
    s.add('light'+(g.data.run.lamp>=i),t.x,t.y,-.403)
  }
  for(const [i,t] of g.map.chests.entries()) {
    if(!near(t)) continue
    s.push(t.x,t.y,-.085,0,-.27)
    s.add('base')
    s.add('lid',0,.537,-.347,g.data.run.chests.includes(i)?-1.66:0)
    s.pop()
  }
  for(const t of g.map.pads) {
    const h=Math.abs(g.h.x-t.x)<.91 && g.h.spring>.58?.71+.29*Math.cos((g.h.spring-.58)*31.4):1
    s.add('shroom',t.x,t.y-.07,0,0,0,0,1,h,1)
  }
  for(const t of g.map.thorns) {
    if(t.a>hi || t.b<lo)continue
    const n=Math.ceil((t.b-t.a)/.39)
    for(let i=0;i<n;i++) for(const z of [-.16,.155])
      s.add('thorn',t.a+(i+.5)*(t.b-t.a)/n,t.y,z,0,i+.4)
  }
  for(const t of g.lifts) if(t.a<hi&&t.b>lo) s.add('ferry',(t.a+t.b)/2,t.y,0,0,0,0,t.b-t.a,1,1)
  s.actors=true
  for(const t of g.lines) if(!t.taken&&near(t))
    s.add('coin',t.x,t.y+.075*Math.sin(3*now+t.x*1.2),.105,0,now*2.83+t.x*.492,0,1.13)
  for(const c of g.data.run.loot) if(near(c)) {
    const w=c.v===10?1.7:c.v===5?1.42:1.17
    s.add('coin',c.x,c.y+.052,.518,.075,.893*Math.sin(now*4.9+c.x*2.9),.11*Math.sin(c.y*5),w)
  }
  for(const [i,t] of g.map.stars.entries()) {
    if(g.data.stars[g.map.index]&(1<<i) || !near(t))continue
    s.add('shard',t.x,t.y+.114*Math.sin(now*2.72),.06,0,.41*Math.cos(now*2),.142*Math.sin(now*3))
  }
  for(const t of g.shots) {
    if(!near(t)||t.dead||t.kind==='echo')continue
    const k=t.ally?'ally':['wave','seed'].includes(t.kind)?t.kind:'foe'
    s.add('shot'+k,t.x,t.y,.312,0,0,(now-(t.ally?0:g.holdTime))*6,t.r,t.r,t.r)
  }
}
