import {noise} from './noise.mjs'
import {writeRGB} from './png.mjs'
import {randomSource,clamp} from '../../src/math.js'
const rng=randomSource(733787)
const size=512
const waves=Buffer.alloc(size*size*3),grain=Buffer.alloc(size*size*3)
const fields=new Float32Array(size*size)
const b=x=>clamp(Math.round(x),0,255)
for (let j=0;j<size;j++)for(let i=0;i<size;i++) {
  const x=i/size,z=j/size
  let h=0,n=0,m=0,rough=0
  for(let k=0;k<7;k++) {
    const s=4<<k, mask=s-1
    const w=noise((x+z)*s+71,z*s*2+24,mask)
    h+=w*Math.pow(.6,k)
    n+=noise(z*s,x*s,mask)*Math.pow(.56,k)
    m+=noise(x*s+19,z*s-11,mask)*Math.pow(.79,k)
    rough+=Math.abs(w)*Math.pow(.85,k)
  }
  fields[j*size+i]=h
  const p=(j*size+i)*3
  grain[p]=b(128+83*n)
  grain[p+1]=b(128+52*m+40*(rng()-.5))
  grain[p+2]=b(128+57*(rough-1)+56*(rng()-.5))
}
const height=(x,y)=>fields[((y+size)%size)*size+((x+size)%size)]
for (let j=0;j<size;j++)for(let i=0;i<size;i++) {
  const p=(j*size+i)*3
  const vx=height(i+1,j)-height(i-1,j),vz=height(i,j+1)-height(i,j-1)
  waves[p]=b(128+339*vx)
  waves[p+1]=b(128+294*vz)
  waves[p+2]=b(128+82*height(i,j))
}
for(const [file,pixels] of [['wave',waves],['grain',grain]]) {
  writeRGB(new URL('../../assets/images/'+file+'.png',import.meta.url),size,size,pixels)
}
