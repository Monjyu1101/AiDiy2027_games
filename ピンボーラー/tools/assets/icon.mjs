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
    <linearGradient id="ink" x2=".85" y2="1">
      <stop stop-color="#05102d"/><stop offset=".36" stop-color="#062684"/>
      <stop offset=".7" stop-color="#07091d"/><stop offset="1" stop-color="#30154a"/>
    </linearGradient>
    <linearGradient id="rim" x2=".35" y2="1">
      <stop stop-color="#a7fffd"/><stop offset=".4" stop-color="#0091fc"/>
      <stop offset=".7" stop-color="#181773"/><stop offset="1" stop-color="#fe7729"/>
    </linearGradient>
    <linearGradient id="fire" x2=".8" y2=".1">
      <stop stop-color="#ed2b09"/><stop offset=".42" stop-color="#ff7900"/>
      <stop offset=".72" stop-color="#ffed39"/><stop offset="1" stop-color="#ff8d08"/>
    </linearGradient>
    <linearGradient id="chrome" x1="0" y1=".05" x2=".3" y2="1">
      <stop stop-color="#fff"/><stop offset=".13" stop-color="#4363aa"/>
      <stop offset=".26" stop-color="#8dc3ff"/><stop offset=".47" stop-color="#fff"/>
      <stop offset=".5" stop-color="#0e2d68"/><stop offset=".61" stop-color="#02041d"/>
      <stop offset=".79" stop-color="#677eaf"/><stop offset=".91" stop-color="#ecf6ff"/>
      <stop offset="1" stop-color="#ff9b25"/>
    </linearGradient>
    <clipPath id="ball"><circle cx="155" cy="103" r="74"/></clipPath>
    <clipPath id="badge"><rect x="5" y="5" width="246" height="246" rx="53"/></clipPath>
  </defs>
  <g clip-path="url(#badge)">
    <rect x="3" y="3" width="250" height="250" fill="url(#ink)"/>
    ${small ? '' : `<g fill="#00acff">
      <path d="M-5 114L98 38L31 100L56 92L-4 143ZM34 242L241 105L187 162L221 149L64 263Z"/>
      <path fill="#fff" d="M37 38L41 56L55 61L41 63L38 81L35 64L19 60L34 57ZM214 169L217 181L231 184L217 186L214 197L211 186L201 183L211 181Z"/>
    </g>`}
    <path fill="url(#fire)" d="M-5 244L54 157L14 173Q45 147 83 85L53 95Q85 27 138 19A90 90 0 1 1 201 183L124 221L140 199L3 259Z"/>
    <path fill="#fff78b" d="M15 230L111 115L72 137L120 66L206 156L84 207L101 181Z"/>
    <circle cx="155" cy="103" r="79" fill="url(#chrome)" stroke="#fff" stroke-width="6"/>
    <g clip-path="url(#ball)">
      <path fill="#061942" d="M72 89Q148 152 208 71L256 13V110Q152 167 72 120Z"/>
      <path fill="#1ba7fa" d="M65 76Q150 145 222 48Q161 162 65 100Z"/>
      <path fill="#fff" d="M78 57Q129 109 210 18Q152 28 132 23Z"/>
      ${small ? '' : `<path fill="#071434" d="M74 130Q141 181 253 61L242 86Q155 188 74 134Z"/>
      <path fill="#ff9f32" d="M68 111Q137 180 234 93Q140 197 68 111Z"/>
      <path fill="#fff" d="M95 82Q116 28 161 36Q122 44 95 82ZM88 116Q113 167 177 161Q113 189 88 116Z"/>`}
    </g>
    <path fill="#fff" d="M193 1L199 48L235 43L200 57L211 92L191 62L149 74L184 53L178 25L190 45Z"/>
    <rect x="6" y="6" width="244" height="244" rx="52" fill="none" stroke="url(#rim)" stroke-width="6"/>
  </g>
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
