import {CanvasTexture, LinearFilter, Texture} from '../three.js'

export const imageUrl = name => new URL('../../assets/images/' + name + '.png', import.meta.url).href

export async function loadImages(progress) {
  const names = ['title', 'playfield', 'crest', 'space']
  let n = 0
  const images = {}
  await Promise.all(names.map(async name => {
    const image = new Image()
    image.src = imageUrl(name)
    await image.decode()
    images[name] = image
    progress(++n / names.length)
  }))
  return images
}

export function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')
}

export function texture(source, dynamic = false) {
  const map = source.canvas ? new CanvasTexture(source.canvas) : new Texture(source)
  if (dynamic) {
    map.generateMipmaps = false
    map.minFilter = LinearFilter
  } else map.anisotropy = 4
  map.needsUpdate = true
  return map
}

export const css = (n, a = 1) => 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'
export const rgb = n => [n >> 16, (n >> 8) & 255, n & 255].map(x => x / 255)

export function glow(c, x, y, r, color, alpha = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, css(color, alpha))
  g.addColorStop(.45, css(color, alpha * .48))
  g.addColorStop(1, css(color, 0))
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}
