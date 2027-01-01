// The cube above Mona's paw and the emblem above the shelves are the
// same 16 vertices and 32 edges, seen by two different cameras.
export const edges=[]
for(let i=0;i<16;i++)for(const bit of [1,2,4,8]){
  if(i&bit)edges.push([i,i^bit])
}
export function hypercube(t) {
  const pts=[]
  const cos=Math.cos(t*.47),sin=Math.sin(t*.47),a=Math.cos(.31*t),b=Math.sin(.31*t)
  for(let i=0;i<16;i++) {
    let x=i&1?1:-1,y=i&2?1:-1,z=i&4?1:-1,w=i&8?1:-1
    ;[x,w]=[cos*x-sin*w,sin*x+cos*w]
    ;[y,z]=[a*y-b*z,b*y+a*z]
    const r=1/(1-w*.267)
    x*=r;y*=r;z*=r
    ;[x,z]=[.89*x-.456*z,.456*x+.89*z]
    ;[y,z]=[.946*y-.325*z,.325*y+.946*z]
    pts.push([x,y,z])
  }
  return pts
}
