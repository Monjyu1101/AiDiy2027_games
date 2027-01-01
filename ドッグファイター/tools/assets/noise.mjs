import {randomSource,lerp} from '../../src/math.js'
const rand=randomSource(917727)
const angles=Array.from({length:1024},()=>rand()*Math.PI*2)
const u=Float32Array.from(angles,Math.cos),v=Float32Array.from(angles,Math.sin)
function hash(x,y) {
  let h=Math.imul(x,0x5bd1e995)^Math.imul(y,0x27d4eb2d)
  h=Math.imul(h^(h>>>15),0x85ebca6b)
  return (h^(h>>>13))&1023
}
function fade(t) {return t*t*t*(t*(t*6-15)+10)}
export function noise(x,y,mask=0xffff) {
  const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
  const n0=hash(i&mask,j&mask), n1=hash((i+1)&mask,j&mask),
    n2=hash(i&mask,(j+1)&mask), n3=hash((i+1)&mask,(j+1)&mask)
  const k=fade(a)
  return 1.5*lerp(lerp(u[n0]*a+v[n0]*b,u[n1]*(a-1)+v[n1]*b,k),
    lerp(u[n2]*a+v[n2]*(b-1),u[n3]*(a-1)+v[n3]*(b-1),k),fade(b))
}
export function fbm(x,y,n,gain=.5,ridge=false) {
  let sum=0,amp=1
  for(let i=0;i<n;i++) {
    const s=noise(x,y)
    sum+=amp*(ridge ? .36-Math.abs(s):s)
    amp*=gain
    const nx=1.68*x+1.2*y+15.2
    y=-1.2*x+1.68*y+7.83
    x=nx
  }
  return sum
}
