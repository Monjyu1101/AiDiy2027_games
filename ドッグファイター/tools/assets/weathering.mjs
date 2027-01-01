import {randomSource,lerp} from '../../src/math.js'

// Run once while baking. Following the gradient (with inertia) cuts connected
// drainage channels into the mountain noise, then transports the sediment to
// the coast. Heights are in metres, horizontal distances in grid cells.
export function weather(heights,n,drops) {
  const rand=randomSource(1130717)
  const {min,max,hypot}=Math
  for (let i=0;i<drops;i++) {
    let x=4+rand()*(n-8), z=4+rand()*(n-8)
    if (heights[(x|0)+(z|0)*n]<4) continue
    let vx=0,vz=0,sediment=0,water=1,speed=1
    for(let j=0;j<54;j++) {
      const a=x|0, b=z|0
      const p=a+n*b, u=x-a, v=z-b
      const h00=heights[p],h10=heights[p+1],h01=heights[p+n],h11=heights[p+n+1]
      const h=lerp(lerp(h00,h10,u),lerp(h01,h11,u),v)
      if (h< -2) break
      const dx=lerp(h10-h00,h11-h01,v),dz=lerp(h01-h00,h11-h10,u)
      vx=vx*.48-dx
      vz=vz*.48-dz
      const l=Math.sqrt(vx*vx+vz*vz)
      if(l<.01)break
      x+=vx/l
      z+=vz/l
      if (x<3||z<3||x>=n-3||z>=n-3) break
      const q=(z|0)*n+(x|0),r=x-(x|0),s=z-(z|0)
      const downhill=h-lerp(lerp(heights[q],heights[q+1],r),lerp(heights[q+n],heights[q+n+1],r),s)
      const capacity=max(.1,downhill)*water*speed*1.7
      if (downhill<0 || sediment>capacity) {
        const deposit=downhill<0?min(sediment,-downhill):(sediment-capacity)*.3
        sediment-=deposit
        heights[p]+=deposit*(1-u)*(1-v)
        heights[p+1]+=deposit*u*(1-v)
        heights[p+n]+=deposit*(1-u)*v
        heights[p+n+1]+=deposit*u*v
      } else {
        const amount=min(6,downhill*.38,(capacity-sediment)*.14)
        sediment+=amount
        const c=Math.round(x-vx/l)+Math.round(z-vz/l)*n
        heights[c]-=amount*.32
        heights[c-1]-=amount*.12
        heights[c+1]-=amount*.12
        heights[c+n]-=amount*.12
        heights[c-n]-=amount*.12
        heights[c-n+1]-=amount*.05
        heights[c-n-1]-=amount*.05
        heights[c+n-1]-=amount*.05
        heights[c+n+1]-=amount*.05
      }
      water*=.968
      speed=Math.sqrt(max(.1,min(9,speed*speed+downhill*.013)))
    }
  }
  // Short thermal pass removes isolated spikes on ridgelines.
  const tmp=heights.slice()
  for (let pass=0;pass<4;pass++) {
    for(let i=n+1;i<n*n-n-1;i++) {
      const h=heights[i]
      if (h< -4) continue
      const m=(heights[i-1]+heights[i+1]+heights[i-n]+heights[i+n])*.25
      tmp[i]=lerp(h,m,.3+.33*min(1,Math.abs(h-m)/32))
    }
    heights.set(tmp)
  }
}
