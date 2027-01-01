import {mkdirSync, writeFileSync, readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'

const folder = new URL('../../.check/icons/', import.meta.url)
mkdirSync(folder, {recursive: true})
for (const dir of ['../../assets/icons/', '../../docs/art/']) mkdirSync(new URL(dir, import.meta.url), {recursive: true})
const out = file => new URL(file, folder)
const brand = file => new URL('../../assets/icons/' + file, import.meta.url)
const art = file => new URL('../../docs/art/' + file, import.meta.url)

function draw(small) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  <defs>
    <linearGradient id="back" x1="0" y1="0" x2="0.75" y2="1">
      <stop stop-color="#77e5f2"/><stop offset=".47" stop-color="#e3cdff"/><stop offset="1" stop-color="#fff7bd"/>
    </linearGradient>
    <linearGradient id="mint" x1=".18" y1=".15" x2=".92" y2="1">
      <stop stop-color="#bcfff3"/><stop offset=".4" stop-color="#52e2ca"/><stop offset=".71" stop-color="#24adad"/><stop offset="1" stop-color="#346fb4"/>
    </linearGradient>
    <radialGradient id="face" cx=".47" cy=".77" r=".7"><stop stop-color="#6264a6"/><stop offset="1" stop-color="#221e50"/></radialGradient>
    <linearGradient id="red" x2=".3" y2="1"><stop stop-color="#ffafa2"/><stop offset=".4" stop-color="#ff606d"/><stop offset="1" stop-color="#b42759"/></linearGradient>
    <clipPath id="trim"><rect x="4" y="4" width="248" height="248" rx="63"/></clipPath>
  </defs>
  <g clip-path="url(#trim)">
    <rect width="256" height="256" fill="url(#back)"/>
    <path d="M26 196 Q-6 182 20 130 Q57 49 112 36 Q151 30 177 51 Q225 45 261 128 Q223 113 205 130 Q244 199 197 219 Z" fill="url(#mint)" stroke="#24657e" stroke-width="8"/>
    <path d="M37 175 Q24 155 57 116 Q92 69 114 70 Q144 67 177 123 Q212 181 168 202 Q74 224 37 175 Z" fill="url(#face)" stroke="#ffdd91" stroke-width="9"/>
    <g fill="#fff6a8" stroke="#ffb343" stroke-width="3">
      <ellipse cx="79" cy="150" rx="12" ry="24"/><ellipse cx="139" cy="149" rx="12" ry="24"/>
    </g>
    <path d="M42 179 Q113 205 191 182 Q226 179 255 142 Q259 215 204 222 L224 259 L19 260 Q-5 202 42 179 Z" fill="url(#red)" stroke="#a03a60" stroke-width="7"/>
    <path fill="#ffb3a5" d="M33 190 Q94 203 166 240 Q84 217 33 207Z"/>
    <path d="M143 96 C156 36 183 3 237 6 Q237 26 203 41 L221 42 Q202 72 143 96Z" fill="#fffef3" stroke="#c28f63" stroke-width="4"/>
    <path d="M156 57 L167 82 L198 84 L176 104 L181 133 L156 119 L130 133 L136 104 L115 84 L143 82 Z" fill="#ffcc43" stroke="#a35a51" stroke-width="6" stroke-linejoin="round"/>
    ${small?'':'<path d="M156 61 L157 100 L123 87 L145 85 Z M156 100 L189 86 L173 102 L177 124 Z" fill="#fffac9"/><path d="M38 24 L43 46 L62 52 L43 58 L38 80 L32 58 L12 52 L32 46 Z" fill="white"/>'}
  </g>
  <rect x="4" y="4" width="248" height="248" rx="63" fill="none" stroke="#fffbea" stroke-width="7"/>
</svg>`
}

for (const small of [false, true]) writeFileSync(art(small ? 'icon-small.svg' : 'icon.svg'), draw(small) + '\n')
const electron = createRequire(import.meta.url)('electron')
execFileSync(electron, [fileURLToPath(new URL('./raster.cjs', import.meta.url))], {windowsHide: true, stdio: 'inherit'})
const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]
const header = Buffer.alloc(6 + 16 * sizes.length)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(sizes.length, 4)
let offset = header.length
const data = sizes.map((s, i) => {
  const buf = readFileSync(out(s + '.png')), pos = 6 + i * 16
  if (buf.readUInt32BE(16) !== s || buf.readUInt32BE(20) !== s) throw Error('Wrong icon dimensions')
  header[pos] = header[pos + 1] = s % 256
  header.writeUInt16LE(1, pos + 4)
  header.writeUInt16LE(32, pos + 6)
  header.writeUInt32LE(buf.length, pos + 8)
  header.writeUInt32LE(offset, pos + 12)
  offset += buf.length
  return buf
})
writeFileSync(brand('icon.png'), readFileSync(out('512.png')))
writeFileSync(brand('icon.ico'), Buffer.concat([header, ...data]))
writeFileSync(art('icon.png'), readFileSync(out('1024.png')))
console.log('Ready', sizes.length, 'icon sizes', offset, 'bytes')
