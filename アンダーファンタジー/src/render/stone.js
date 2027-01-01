import {GOLD,CREAM,tint,PEARL} from './forge.js'
import {TAU,clamp} from '../math.js'

// Strata are irregular sections, cut to the physical outline at the top.
// The rim is rolled over toward the viewer, the shale below it recedes.
function course(b,t,y,depth,rx,rz,rows,n,rand,jitter=0) {
  const start=b.count
  const noise=[]
  for(let j=0;j<n;j++) noise.push((rand()-.5)*jitter)
  for(const [dy,growth,swell,c] of rows) {
    for(let j=0;j<n;j++) {
      const a=TAU*j/n, s=Math.sin(a), q=Math.cos(a)
      const x=Math.sign(s)*Math.abs(s)**.44
      const z=Math.sign(q)*Math.abs(q)**.51
      b.pt(c,t+x*(rx+growth+noise[j]),y+dy+noise[j]*.28,depth+z*(rz+swell+noise[j]))
    }
  }
  for(let k=0;k+1<rows.length;k++) b.link(start+k*n,n)
  const i=b.pt(rows.at(-1)[3],t,y+rows.at(-1)[0],depth)
  for(let j=0;j<n;j++) b.tris.push(i-n+j,i-n+(j+1)%n,i)
}

// A continuous fractured face. Neighbouring fragments share the same edge
// coordinates, but use their own pigments and normals.
function strata(b,c,left,right,height,rand) {
  const w=right-left
  b.finish(0,.025)
  b.box(c.shadow,(left+right)*.5,(height-5.6)*.5,0,w-.16,height+5.08,1.13)
  const n=Math.max(3,Math.round(w/.79)),levels=Math.ceil((height+5.7)/.76)
  let prev
  for(let i=0;i<=levels;i++) {
    const row=[]
    for(let j=0;j<=n;j++) {
      const edge=j===0||j===n
      const x=left+(j+(edge?(j===0?.052:-.052):(rand()-.5)*.78))*w/n
      const y=height-(i===0?.209:.19+i*.741+.19*Math.sin(x*.896+i*.57)+(rand()-.5)*.54)
      const z=(edge?.57:.71)+rand()*.23
      row.push([x,y,z])
    }
    if(prev){
      const facet=(a,d,f)=>{
        const t=clamp(.03+.94*rand()-.09*(i-1),0,1)
        let core=tint(c.shadow,c.stone,.43+t*.45)
        if(rand()>.6)core=tint(core,c.middle,.39)
        const pigment=tint(core,c.rock,t*.57)
        const k=b.pt(pigment,...a)
        b.pt(tint(pigment,c.shadow,.099),...d)
        b.pt(tint(pigment,c.rock,.107),...f)
        b.tris.push(k,k+1,k+2)
      }
      for(let j=0;j<n;j++) {
        const a=prev[j],d=row[j],e=row[j+1],f=prev[j+1]
        if(rand()<.5){facet(a,d,e);facet(a,e,f)}
        else {facet(a,d,f);facet(d,e,f)}
      }
      for(const j of [0,n]) {
        const a=row[j],d=prev[j]
        const u=[a[0],a[1],-.62],v=[d[0],d[1],-.62]
        if(j)b.quad(c.stone,d,a,u,v)
        else b.quad(c.stone,d,v,u,a)
      }
    }
    prev=row
  }
  // Embedded quartz, tiny flecks of mica and pale veins catch the light
  // below the moss. Leave space between clusters for a quiet silhouette.
  for(let x=left+.8+rand()*2.8;x<right-.23;x+=2.25+rand()*2.51) {
    const y=height-.94-rand()*.89
    const color=tint(c.gem,c.rock,rand()*.58)
    const wide=.155+rand()*.127
    b.finish(.025,.12)
    for(let j=-1;j<=1;j++){
      const k=wide*(j===0?1:.72)
      const h=(j===0?2.86:1.77)*wide
      b.gem(tint(color,c.light,j===1?.26:.08),x+j*.152,y-h*.57,.921,k*.64,h,k*.69,j*.151-.06)
    }
    b.finish(.48,.29)
    b.star(CREAM,x-.043,y+.181,1.056,.067,.026,4,.25)
    for(let j=0;j<7;j++) {
      const a=rand()*TAU
      const dx=Math.cos(a)*(.34+rand()*.51)
      const dy=Math.sin(a)*(.178+rand()*.214)
      if(x+dx<left+.11 || x+dx>right-.11)continue
      const r=.013+rand()*.044
      b.star(j%2===0?color:PEARL,x+dx,y+dy,.958,r,.017,4,.47,.064)
    }
    if(rand()<.79) {
      const points=[[x-.58,y+.19,.926,.008],[x-.4,y+.23,.954,.023],
        [x-.292,y+.15,.954,.012],[x+.081,y+.194,.949,.009]]
      b.tube(tint(c.gem,c.rock,.56),points,.012,4)
    }
  }
  b.finish()
}

export function capstone(b,c,x0,x1,y,bank,rand) {
  const w=(x1-x0)*.5,x=x0+w
  const z=bank?.96:.67
  const top=tint(c.light,c.grass,.79)
  b.finish(-1,0)
  course(b,x,y,0,w,z,[[-.39,-.08,-.04,c.stem],[-.35,.012,.064,c.rim],
    [-.175,.038,.084,c.grass],[-.057,.034,.035,c.light],[0,-.01,-.035,top]],26,rand,.037)
  b.finish()
  if(bank) {
    strata(b,c,x0,x1,y,rand)
  } else {
    course(b,x,y,0,w-.035,z-.045,[[-.86,-w*.58,-.31,c.shadow],[-.71,-.22,-.085,c.stone],
      [-.48,-.009,.028,c.rock],[-.289,-.035,-.018,c.middle]],14,rand,.096)
    for(let k=x0+.48;k<x1-.21;k+=.65+rand()*.5) {
      const h=.17+rand()*.39
      b.gem(tint(c.rock,c.gem,.44),k,y-.625,.13,.255,-h,.33,.05,5)
    }
  }

  // Tufts on the lip cast colored scallops. Keep the walking line clear.
  for(let k=x0+.16;k<x1-.03;k+=.29+rand()*.28) {
    const dist=Math.min(k-x0,x1-k)
    const edge=z*(.78+.21*Math.min(1,dist/.48))
    const rad=.155+rand()*.19
    const fresh=rand()
    b.ball(tint(c.rim,c.grass,fresh),k,y-.247,edge-.017,rad*1.35,rad*.79,rad*.59,0,7)
    if(fresh<.69) b.ball(tint(c.light,c.grass,.28),k-.065,y-.142,edge+.028,rad*.86,.115,rad*.62,0,7)
    if(fresh<.25) {
      const col=fresh<.12?0xff93b7:CREAM
      const a=y-.235-rand()*.08,p=edge+rad*.63
      const r=.041+rand()*.04
      for(let j=0;j<5;j++){
        const t=j*TAU/5
        b.ball(col,k+r*Math.cos(t),a+r*Math.sin(t),p,r*.83,r*.78,r*.51,0,5)
      }
      b.ball(GOLD,k,a,p+.021,r*.74,r*.75,r*.61,0,6)
    }
    if(rand()<.21 && (k>x0+.57 && k<x1-.41)) vine(b,c,k,y-.25,z+.14,(bank?.54:.21)+rand()*.91,rand)
    if(rand()<.64) grass(b,c,k,y-.033,edge*.68,.075+rand()*.12,rand)
    if(rand()<.36) grass(b,c,k,y-.075,-z*.7,.15+rand()*.26,rand)
  }
}

export function vine(b,c,x,y,z,h,rand) {
  let last=[x,y,z]
  const n=Math.ceil(h/.157)
  for(let i=1;i<=n;i++) {
    const a=[x+Math.sin(i*.85)*.067,y-i*h/n,z-.006*i]
    b.bar(c.stem,last,a,.024,.021,4)
    const side=i%2?1:-1
    const col=tint(c.rim,c.light,rand()*.729)
    b.leaf(col,...a,side*(.106+rand()*.104),-.134,.06,.067+rand()*.04)
    last=a
  }
  if(rand()>.68) b.ball(c.cap,...last,.068,.089,.067,0,7)
}

export function grass(b,c,x,y,z,r,rand) {
  for(let i=0;i<4;i++) {
    const a=i*1.63+rand()
    const col=tint(c.stem,c.grass,rand())
    b.leaf(col,x,y,z,r*Math.cos(a),(.66+rand())*r,r*Math.sin(a),r*(.14+rand()*.2))
  }
}

export function fungus(b,c,x,y,z,k,rand,accent=c.cap) {
  const o=b.count
  b.hull(CREAM,[[0,.12],[.05,.149],[.26,.092],[.47,.112],[.53,.192]],9)
  b.hull(accent,[[.458,.033,.033,0,0,GOLD],[.493,.33,.33,0,0,PEARL],
    [.528,.393,.393,0,0,CREAM],[.574,.408],[.71,.326],
    [.82,.22,.22,0,0,tint(accent,CREAM,.31)],[.884,.012,.012,0,0,PEARL]],12)
  for(let i=0;i<4;i++) {
    const a=i*1.12-1.44
    b.ball(PEARL,Math.sin(a)*.35,.658,Math.cos(a)*.35,.062,.054,.057,0,6)
  }
  b.transform(o,x,y,z,0,0,(rand()-.5)*.51,k)
}
export function blooms(b,c,x,y,z,r,rand) {
  grass(b,c,x,y,z,r*.73,rand)
  for(let j=0;j<3;j++){
    const col=[0xff90b9,0xfffded,0xffcc63,0x99edff][Math.floor(rand()*4)]
    const dx=x+(j-1)*r*.49, h=r*(.65+rand()*.36), u=r*(.125+rand()*.119)
    b.bar(c.stem,[dx,y,z],[dx,y+h,z],.018,.012,4)
    for(let i=0;i<5;i++) {
      const a=i*TAU/5
      b.ball(col,dx+u*Math.cos(a),y+h+u*Math.sin(a),z,u*.86,u*.84,u*.57,0,5)
    }
    b.ball(GOLD,dx,y+h,z+.024,u*.74,u*.74,u*.59,0,6)
  }
}

export function garden(b,c,t,rand) {
  const z=t.kind==='bank'?-.59:-.39
  for(let k=t.a+.66;k<t.b-.17;k+=.93+rand()*1.38) {
    const h=.25+.44*rand()
    const type=rand()
    if(type<.28) {
      const color=rand()<.77?c.cap:0xffc76f
      fungus(b,c,k,t.y,z,h*1.56,rand,color)
      fungus(b,c,k-.295,t.y,z+.16,h*.91,rand,color)
    } else if(type<.53) {
      for(let j=-1;j<=1;j++) {
        b.finish(.07,.57).gem(j===0?c.gem:c.rock,k+j*.148,t.y-.12,z-.047*j,
          .095+rand()*.122,h*(j?1:1.84),.171,j*.14)
      }
      b.finish()
    } else if (type<.87) blooms(b,c,k,t.y,z,h,rand)
    else grass(b,c,k,t.y,z,h,rand)
  }
}
