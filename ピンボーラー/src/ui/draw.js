export const WHITE = '#f7fbff', FROST = '#76eeff', PEACH = '#ff834c', GOLD = '#ffce4c'
export const INK = '#060e25', PANEL = 'rgba(4,11,35,.86)', LINE = 'rgba(114,189,255,.53)'
export const NUM = 'Bahnschrift,"Arial Black",sans-serif'
export const JP = '"Noto Sans JP","Yu Gothic UI",Meiryo,sans-serif'
export const CORES = ['#29dfff', '#ffcb3c', '#ff5943']

export function label(c, text, x, y, size, color = WHITE, align = 'left', max = 9999, font = JP, weight = '780') {
  c.fillStyle = color
  c.font = weight + ' ' + size + 'px ' + font
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillText(text, x, y, max)
}

export function outlined(c, text, x, y, size, color, width, font = JP) {
  c.font = 'italic 950 ' + size + 'px ' + font
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.strokeStyle = '#050b24'
  c.lineWidth = size * .163
  c.strokeText(text, x, y, width)
  c.fillStyle = color
  c.fillText(text, x, y, width)
}

export function poly(c, coords, color, line = 0) {
  c.beginPath()
  c.moveTo(coords[0], coords[1])
  for (let k = 2; k < coords.length; k += 2) c.lineTo(coords[k], coords[k + 1])
  if (line) {
    c.strokeStyle = color
    c.lineWidth = line
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}

export function panel(c, x, y, w, h, fill = PANEL, stroke = LINE, cut = 12) {
  c.beginPath()
  c.moveTo(x + cut, y)
  c.lineTo(x + w, y)
  c.lineTo(x + w, y + h - cut)
  c.lineTo(x + w - cut, y + h)
  c.lineTo(x, y + h)
  c.lineTo(x, y + cut)
  c.closePath()
  c.fillStyle = fill
  c.fill()
  if (!stroke) return
  c.lineWidth = 1
  c.strokeStyle = stroke
  c.stroke()
}

export function disk(c, x, y, radius, fill, line = 0) {
  c.beginPath()
  c.arc(x, y, radius, 0, Math.PI * 2)
  if (line) {
    c.strokeStyle = fill
    c.lineWidth = line
    c.stroke()
  } else {
    c.fillStyle = fill
    c.fill()
  }
}

export function cap(c, name, x, y, w = 26, h = 22, fill = INK, col = WHITE) {
  c.beginPath()
  c.roundRect(x - w / 2, y - h / 2, w, h, 4)
  c.lineWidth = 1.4
  c.fillStyle = fill
  c.strokeStyle = col
  c.fill()
  c.stroke()
  label(c, name, x, y + 1, /←|→/.test(name) ? h * .84 : h * .693, col,
    'center', w - 5, NUM, '820')
}

export function pip(c, x, y, r, color, lit, width = 1.62) {
  disk(c, x, y, r, '#060a21')
  disk(c, x, y, r, color, width)
  if (!lit) return
  disk(c, x, y, r * .73, color)
  disk(c, x - .19 * r, y - .21 * r, r * .32, '#fffad3')
}
