// Build-time only. All maps are data (no embedded display profile).
import {fbm, noise} from './noise.mjs'
import {weather} from './weathering.mjs'
import {writeRGB} from './png.mjs'
import {lerp, sat, smooth, clamp, randomSource} from '../../src/math.js'
import {BASE_HEIGHT,GRID as N,STEP,HALF,SCALE,FIELD,BRIDGE,CITIES} from '../../src/sim/world.js'

const output = name => new URL('../../assets/images/'+name+'.png',import.meta.url)
const rng=randomSource(154731)
const {abs,max,min,hypot,sqrt,floor,round} = Math

// Centre, radii in kilometres, rotation, summit height in metres. Several
// overlapping ridges form each island. A deep channel runs over the origin.
const ranges = [
 [-6.0,2.6,3.8,6.4, 27,1140], [-4.4,5.3,4.2,2.8,32,465],
 [-6.6,-1.25,2.3,4.2,42,1410],[-3.3,-1.3,1.72,2.85,-19,625],
 [-3.3,2.6,1.8,3.8,5,175],[-7.6,6.9,3.4,2.1,-16,780],
 [-13.0,-5.3,3.8,6.7,-34,1180],[-16.2,-10,3,5,15,1470],
 [-15,-15.4,3.75,2.8,-3,1660],[-14.6,0,2.4,2.5,0,907],
 [-16.1,2.0,1.4,1.5,0,810],[-19.8,6.5,1.5,5.2,-38,750],
 [4.55,4.8,3.1,4.2,37,853], [6.7,1.25,2.4,4.1,-29,1130],
 [5.3,-1.3,3.7,2.2,11,1220],[8.7,-2.4,3.6,3.7,18,744],
 [10.5,-5.8,3.85,2.95,25,820],[14.6,-6.4,2,3.8,35,520],
 [8.4,6.1,1.2,3.7,22,623],[12.5,9.6,5.3,2.4,42,1360],
 [8.6,13.2,4.5,2.6,22,670],[13.9,13.2,4.7,3.4,26,1360],
 [17.5,12.6,2.6,6.5,15,1820],[18.5,3.2,1.4,3.3,21,760],
 [16,-10.7,2.3,4.3,-18,1460],[13.8,-15.1,3.7,3,-5,940],
 [1.38,-5.82,2.2,3.8,56,810],[-2.92,-7.24,2.6,1.38,34,685],
 [1.75,-10.7,1.6,1.14,0,553],[-5.35,-13.25,3.75,5.2,17,1830],
 [-6.43,-17.8,3.4,2.4,-33,740],[0.9,-17.7,6.45,2.3,-5,1670],
 [6.75,-16.05,3.45,5.1,51,1520], [8.72,-12.42,3.85,2.1,45,980],
 [-5.7,14.3,2.9,5,34,1430],[-13.7,16.2,5.6,2.61,-30,1270],
 [-14.35,10.65,2.75,3.3,15,680],[-1.6,18.25,5.05,2.9,8,1130],
 [2.4,12.3,1.2,2.4,26,595],[1.2,7.15,1.3,1.6,0,213],
 [-.47,-2.37,.58,.41,0,105],[.88,.4,.68,.55,29,146],
 [-1.4,1.2,.52,.37,-25,83],[-1.34,6.7,.98,.78,0,126]
].map(([x,z,w,h,angle,level])=>{
  const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180)
  return {x,z,a:c/w,b:s/w,d:-s/h,e:c/h,r:max(w,h)*1.56,level}
})

function relief(X,Z) {
  const u=X*.001,v=Z*.001
  const x=u+.57*fbm(u*.63+12,v*.63,4,.49)
  const z=v+.54*fbm(u*.63+6,v*.63-12,4,.49)
  let top=-800
  for (const m of ranges) {
    const dx=x-m.x,dz=z-m.z
    if (abs(dx)>m.r || abs(dz)>m.r) continue
    const a=dx*m.a+dz*m.b,b=dx*m.d+dz*m.e
    let k=1-sqrt(a*a+b*b)
    // The foot of each peak flattens into valleys and a low coastal shelf.
    const h=k>0 ? k*(k*.69+.31)*m.level : k*min(900,m.level+130)
    top=max(h,top)
  }
  if (top < -585) return BASE_HEIGHT
  const ridges=fbm(x*1.22+5,z*1.22,6,.5,true)
  const regional=fbm(u*.46-9,v*.46,5,.59)
  const shape=fbm(u*2.3+3,v*2.3,5,.55)
  let h=top+regional*82+shape*39+ridges*(44+min(1.0,max(0,top)/350)*245)
  if (h>=0) h*=.45+.55*smooth(0,320,h)
  if (h<0) h*=.48+.52*smooth(0,190,-h)
  // Hand-placed summit, crater and radial lava channels at the north end.
  const dx=u+5.35,dz=v+13.25
  const r=sqrt(dx*dx+dz*dz)
  if (r<5.4) {
    const volcano=2920*Math.exp(-.49*r)-1070*Math.exp(-16*r*r)
      +97*fbm(r*.87,Math.atan2(dx,dz)*4.8,4,.65,true)+shape*18
    h=lerp(h,volcano,smooth(5.4,1.6,r))
  }
  function flatten(x,z,w,d,y,blend) {
    const edge=max(abs(X-x)-w*.5,abs(Z-z)-d*.5)
    h=lerp(h,y,1-smooth(0,blend,edge))
  }
  for (const c of CITIES) flatten(c.x,c.z,c.w,c.h,c.alt,320)
  flatten(FIELD.x-30,FIELD.z,635,FIELD.length+200,FIELD.alt,355)
  for (const i of [-1,1]) flatten((i<0? BRIDGE.x1:BRIDGE.x2)+i*170,BRIDGE.z,420,210,BRIDGE.alt-6,180)
  if (Z>BRIDGE.z-650&&Z<BRIDGE.z+650&&X>BRIDGE.x1&&X<BRIDGE.x2) {
    h=lerp(h,min(h,-71+regional*22),smooth(0,380,min(X-BRIDGE.x1,BRIDGE.x2-X))*smooth(650,160,abs(Z-BRIDGE.z)))
  }
  return clamp(h,BASE_HEIGHT,3500)
}

console.time('height')
const heights=new Float32Array(N*N)
let peak=0,land=0
for(let j=0;j<N;j++) for(let i=0;i<N;i++) {
  const h=heights[j*N+i]=relief(i*STEP-HALF,j*STEP-HALF)
  peak=max(h,peak)
  if(h>=0)land++
}
console.timeEnd('height')
console.time('erosion')
weather(heights,N,2430000)
console.timeEnd('erosion')
// Grading is done after erosion so deposited material never covers a runway.
for(const {x,z,w,h,alt} of [...CITIES,{...FIELD,w:585,h:2480}]) {
  const r=round((x+HALF)/STEP),t=round((z+HALF)/STEP)
  for(let j=t-75;j<=t+75;j++) for(let i=r-55;i<=r+55;i++) {
    const edge=max(abs(i*STEP-HALF-x)-w/2,abs(j*STEP-HALF-z)-h/2)
    heights[j*N+i]=lerp(alt,heights[j*N+i],smooth(42,290,edge))
  }
}
console.log('peak',peak,'land',land/N/N)
const at=(x,z)=>heights[clamp(x,0,N-1)+clamp(z,0,N-1)*N]
const elev=Buffer.alloc(3*N*N)
const normals=Buffer.alloc(3*N*N)
const paint=Buffer.alloc(3*N*N)
const preview=Buffer.alloc(3*N*N)
const loam=[95,113,60],fir=[24,73,42],meadow=[146,155,76],cliff=[112,103,93],snow=[229,237,245],sand=[235,219,169]
const colorMix=(a,b,x)=>[lerp(a[0],b[0],x),lerp(a[1],b[1],x),lerp(a[2],b[2],x)]
const sea=[9,51,92],lagoon=[40,188,201]
const b8=x=>clamp(round(x),0,255)
console.time('material')
for (let j=0;j<N;j++) for(let i=0;i<N;i++) {
  const h=at(i,j),x=i*STEP-HALF,z=j*STEP-HALF
  const p=(j*N+i)*3,code=round((h-BASE_HEIGHT)*SCALE)
  elev[p]=code>>8
  elev[p+1]=code&255
  elev[p+2]=b8((h+125)*1.6)
  if(h< -144) {
    normals[p]=normals[p+1]=128
    normals[p+2]=255
    for (let c=0;c<3;c++) preview[p+c]=sea[c]
    continue
  }
  const dx=(at(i-1,j)-at(i+1,j))/(2*STEP)
  const dz=(at(i,j-1)-at(i,j+1))/(2*STEP)
  const l=1/hypot(dx,dz,1)
  let ao=0
  for(let r=2;r<=16;r*=2) {
    const avg=(at(i+r,j)+at(i-r,j)+at(i,j+r)+at(i,j-r))*.25
    ao+=sat((avg-h)/(r*STEP))
  }
  ao=max(.45,1-ao*.47)
  normals[p]=b8(127.5+dx*l*127.5)
  normals[p+1]=b8(127.5+dz*l*127.5)
  normals[p+2]=b8(ao*255)
  const patch=fbm(x/440,z/440,3,.51),forest=fbm(x/135+33,z/135,3,.56)
  const scatter=rng()-.5,noise1=patch*.6+forest*.34+scatter*.28
  const steep=1-l
  let color=colorMix(fir,loam,smooth(-.51,.27,noise1))
  color=colorMix(color,meadow,smooth(.18,.7,noise1+.21*(1-steep*4)))
  color=colorMix(color,cliff,smooth(.22,.43,steep+forest*.16+scatter*.11+smooth(960,1700,h)*.52))
  color=colorMix(color,snow,smooth(1320,1700,h-steep*660+noise1*330))
  color=colorMix(color,sand,smooth(20,2,h+steep*76+noise1*6))
  // Roof districts and the airfield are also visible at long range.
  for(const c of CITIES) if(abs(c.x-x)<c.w*.91 && abs(c.z-z)<c.h*.91) {
    // Woodland fingers and fields separate the outer neighbourhoods.
    // The gridded core dissolves into the terrain instead of a square pad.
    const u=(x-c.x)/c.w, v=(z-c.z)/c.h
    const ring=hypot(u,v)+.149*patch+.077*forest
    const qx=abs((u+.5)*floor(c.w/116)),qz=abs((v+.5)*floor(c.h/122))
    const street=abs(qx-round(qx))<.08||abs(qz-round(qz))<.08
    const neighbourhood=noise(floor(qx)*.77+45,floor(qz)*.83)
    const amount=(1-smooth(.296,.65,ring-neighbourhood*.079))*(1-smooth(.032,.2,steep))
    const m=street?79:125+scatter*69+neighbourhood*29
    const suburban=neighbourhood<-.035&&ring>.296&&!street
    const tint=suburban?[m*.72,m*.91,m*.57]:[m*1.03,m*1.017,m*.95]
    color=colorMix(color,tint,amount)
  }
  if(abs(x-FIELD.x)<420&&abs(z-FIELD.z)<FIELD.length*.5+180) {
    const pad=max(abs(x-FIELD.x)-256,abs(z-FIELD.z)-FIELD.length*.5)
    const amount=1-smooth(-12,151,pad+56*patch)
    const lawn=(floor(z/65)%2===0)?[133,145,86]:[118,139,78]
    const runway=abs(x-FIELD.x)<42&&abs(z-FIELD.z)<FIELD.length*.5
    color=colorMix(color,runway?[71,78,84]:lawn,amount)
  }
  const light=(dx*.47-dz*.49+.71)*l
  const mul=1+scatter*.19+forest*.074
  const view=h<0 ? colorMix(sea,lagoon,smooth(-124,-2,h)) : color
  for (let c=0;c<3;c++) {
    paint[p+c]=b8(color[c]*mul)
    preview[p+c]=b8(view[c]*(h<0?1:mul*ao*(.49+.73*sat(light))))
  }
}
console.timeEnd('material')
writeRGB(output('elevation'),N,N,elev)
writeRGB(output('terrain'),N,N,paint)
writeRGB(output('normal'),N,N,normals)
const w=1024,map=Buffer.alloc(w*w*3)
for(let j=0;j<w;j++)for(let i=0;i<w;i++)for(let k=0;k<3;k++) {
  const p=(j*w+i)*3+k,t=(2*j*N+2*i)*3+k
  map[p]=(preview[t]+preview[t+3]+preview[t+3*N]+preview[t+3*N+3])/4
}
writeRGB(output('chart'),w,w,map)
