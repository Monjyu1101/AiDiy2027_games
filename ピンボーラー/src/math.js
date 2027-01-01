export const TAU = Math.PI * 2
export const RAD = Math.PI / 180
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export const saturate = x => clamp(x, 0, 1)
export const mix = (a, b, t) => a + (b - a) * t
export const damp = (a, b, response, dt) => mix(a, b, 1 - Math.exp(-response * dt))
export const wrapAngle = a => a - TAU * Math.floor((a + Math.PI) / TAU)

export function smooth(a, b, x) {
  const u = saturate((x - a) / (b - a))
  return u * u * (3 - 2 * u)
}

// Gameplay, effects and decorative geometry use independent repeatable streams.
export function randomStream(seed) {
  let state = seed | 0
  const next = () => {
    state = state + 0x6d2b79f5 | 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  next.copy = () => randomStream(state)
  return next
}

export function digits(n) {
  return Math.floor(n).toLocaleString('en-US')
}

export function clock(seconds) {
  const t = Math.ceil(Math.max(0, seconds))
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')
}
