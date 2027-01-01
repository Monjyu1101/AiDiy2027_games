// Convert the square RGBA master to Windows icons. Premultiplied area
// sampling preserves the partially transparent pixels at the rounded edges.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {PNG} from 'pngjs'

const root=fileURLToPath(new URL('../../',import.meta.url))
const master=PNG.sync.read(readFileSync(join(root,'docs','art','icon.png')))
const w=master.width
if(w!==master.height||w<256)throw Error('Expected a square icon master, 256px or larger.')
// A navy Windows tile under the transparent illustration matches the
// in-game background. Keep the antialiased exterior contour of the artwork.
function tile(x,y){
  const dx=Math.max(0,Math.abs((x+.5)/w-.5)-.33)
  const dy=Math.max(0,Math.abs((y+.5)/w-.5)-.33)
  return dx*dx+dy*dy<.148**2
}
const sizes=[16,20,24,32,40,48,64,96,128,256]
const header=Buffer.alloc(6+16*sizes.length)
header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4)
let offset=header.length
mkdirSync(join(root,'assets','icons'),{recursive:true})
const images=sizes.map((n,i)=>{
  const preview=n===256?new PNG({width:n,height:n}):null
  const stride=Math.ceil(n/32)*4,mask=40+4*n*n
  const dib=Buffer.alloc(mask+stride*n)
  dib.writeUInt32LE(40,0);dib.writeUInt32LE(n,4);dib.writeUInt32LE(n*2,8)
  dib.writeUInt16LE(1,12);dib.writeUInt16LE(32,14);dib.writeUInt32LE(n*n*4,20)
  const s=w/n,src=master.data
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let r=0,g=0,b=0,a=0
    const x0=x*s,y0=y*s,x1=Math.min(w,x0+s),y1=Math.min(w,y0+s)
    for(let v=Math.floor(y0);v<y1;v++){
      const dy=Math.min(v+1,y1)-Math.max(v,y0)
      for(let u=Math.floor(x0);u<x1;u++){
        const p=4*(v*w+u),area=dy*(Math.min(u+1,x1)-Math.max(u,x0))
        const weight=src[p+3]*area
        const base=tile(u,v)?(255-src[p+3])*area:0
        r+=weight*src[p]+base*5;g+=weight*src[p+1]+base*22
        b+=weight*src[p+2]+base*43;a+=weight+base
      }
    }
    const row=n-y-1,k=40+4*(row*n+x)
    dib[k+3]=Math.round(a/(s*s))
    if(dib[k+3]){
      dib[k]=Math.round(b/a);dib[k+1]=Math.round(g/a);dib[k+2]=Math.round(r/a)
    }else dib[mask+row*stride+(x>>3)]|=128>>(x&7)
    if(preview){
      const p=4*(y*n+x)
      preview.data[p]=dib[k+2];preview.data[p+1]=dib[k+1]
      preview.data[p+2]=dib[k];preview.data[p+3]=dib[k+3]
    }
  }
  if(preview)writeFileSync(join(root,'assets','icons','icon.png'),PNG.sync.write(preview))
  const h=6+i*16
  header[h]=header[h+1]=n&255
  header.writeUInt16LE(1,h+4);header.writeUInt16LE(32,h+6)
  header.writeUInt32LE(dib.length,h+8)
  header.writeUInt32LE(offset,h+12)
  offset+=dib.length
  return dib
})
writeFileSync(join(root,'assets','icons','icon.ico'),Buffer.concat([header,...images]))
console.log('Windows icon sizes',sizes.join(', '))
