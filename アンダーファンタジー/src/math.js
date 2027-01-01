export const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi))
export const sat = x => clamp(x, 0, 1)
export const mix = (a,b,t) => a + (b-a)*t
export const ease = t => (t=sat(t), t*t*(3-2*t))
export const smooth = (a,b,x) => ease((x-a)/(b-a))
export const approach = (x,to,d) => x + clamp(to-x,-d,d)
export const damp = (x,to,k,dt) => mix(x,to,1-Math.exp(-k*dt))
export const TAU = Math.PI * 2
export const mod = (a,n) => (a%n+n)%n
export const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
export function stream(seed) {
  let state = seed >>> 0
  const rng = () => {
    let n = state = state + 0x6D2B79F5 | 0
    n = Math.imul(n ^ n >>> 15, n | 1)
    n ^= n + Math.imul(n ^ n >>> 7, n | 61)
    return ((n ^ n >>> 14) >>> 0)/4294967296
  }
  rng.state = () => state >>> 0
  return rng
}
export const number = n => n.toLocaleString('ja-JP')
export const timeString = seconds => {
  const n = Math.floor(seconds)
  const f = v => (v+'').padStart(2,'0')
  return (n>=3600 ? Math.floor(n/3600)+':' : '') + f(Math.floor(n/60)%60) + ':' + f(n%60)
}
