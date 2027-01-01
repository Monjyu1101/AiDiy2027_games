// Original scalable application emblem. Keep an alternate drawing for
// small UI icons with broader wings, a single jet and no fine panel lines.
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
const folder=new URL('../../.check/icons/',import.meta.url)
mkdirSync(folder,{recursive:true})
for(const dir of ['../../assets/icons/','../../docs/art/'])mkdirSync(new URL(dir,import.meta.url),{recursive:true})
const out=file=>new URL(file,folder)
const brand=file=>new URL('../../assets/icons/'+file,import.meta.url)
const art=file=>new URL('../../docs/art/'+file,import.meta.url)
function gradient(id,...stops) {
  return '<linearGradient id="'+id+'">'+stops.map((c,i)=>'<stop offset="'+(100*i/(stops.length-1)).toFixed(1)+'%" stop-color="#'+c+'"/>').join('')+'</linearGradient>'
}
function draw(small) {
  const tail=small?'<path fill="#ff671d" d="M-15 63H15L10 190H-10Z"/><path fill="#ffd559" d="M-8 56H8L0 142Z"/>':
    [-1,1].map(i=>'<g transform="translate('+(11*i)+' 0)"><path fill="#ff350b" d="M-10 64H10L7 170H-7Z"/><path fill="#ffa023" d="M-7 64H7L4 145H-4Z"/><path fill="#fff5a3" d="M-5 69H5L0 120Z"/></g>').join('')
  const half=small?'M0 -142Q13 -129 18 -70L30 -29L107 29L109 49L28 29L23 52L49 84L50 96L14 86H0Z':
    'M0 -145Q9 -131 12 -100L14 -69L23 -54L27 -24L110 31L110 45L27 28L23 53L49 80L49 93L18 82L0 85Z'
  const wings=[1,-1].map(i=>{
    const base=i<0?'#ffffff':'#c2daf1'
    const accent=i<0?'#ff551c':'#e83911'
    return `<g transform="scale(${i} 1)">
      <path d="${half}" fill="${base}"/>
      <path d="${small?'M28 -19L108 31V43L28 10Z':'M25 -16L110 34V43L26 9Z'}" fill="${accent}"/>
      ${small?'':`
      <path fill="#fbe2ce" d="M25 -22L110 33V35L26 -12Z"/>
      <path fill="#7295b4" d="M28 18L101 42L29 26Z"/>
      <path fill="#0b274a" d="M14 -62L21 -52L26 -21L24 33L19 62L11 75Z"/>
      <path fill="${i<0?'#628bb2':'#3a608b'}" d="M17 -50L20 -45L23 -16L19 36Z"/>
      <path fill="#aac6dd" d="M10 52L21 47L21 72L8 79Z"/>
      <path fill="${accent}" d="M23 56L49 81V90L23 74Z"/>
      <path fill="#173e69" d="M14 30L21 42L31 79L24 75L14 56Z"/>
      <path fill="#ff7628" d="M23 57L27 62L31 79L27 75Z"/>
      <path fill="#f4fbff" d="M107 23L111 28L112 53L108 51Z"/>
      <path fill="#e83b0a" d="M107 23L111 28L111 32H107Z"/>
      <path fill="#102e51" d="M5 67H18L20 80L17 85H5L3 80Z"/>
      <path fill="#6c8da8" d="M5 72H18L19 77H4Z"/>
      <path fill="#ffb43c" d="M6 83H17L16 86H6Z"/>`}
    </g>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="1024" height="1024">
  <title>ドッグファイター</title>
  <defs>
    <clipPath id="tile"><rect x="3" y="3" width="250" height="250" rx="54"/></clipPath>
    <linearGradient id="sky" x1=".19" y1="0" x2=".73" y2=".95">
      <stop stop-color="#185891"/><stop offset=".5" stop-color="#07335e"/><stop offset="1" stop-color="#021028"/>
    </linearGradient>
    <radialGradient id="sunlight" cx=".85" cy=".05" r=".79">
      <stop stop-color="#ffa456"/><stop offset=".49" stop-color="#ff631f"/><stop offset="1" stop-color="#f12f12"/>
    </radialGradient>
    <linearGradient id="glass" x1="0" y1=".8" x2=".8" y2=".7">
      <stop stop-color="#08244b"/><stop offset=".31" stop-color="#0e526d"/><stop offset=".36" stop-color="#4edcef"/><stop offset=".68" stop-color="#136695"/><stop offset=".78" stop-color="#072045"/><stop offset="1" stop-color="#02122c"/>
    </linearGradient>
    ${gradient('metal','82b2d1','f3fcff','ffffff','d4effc','9abfdc','c9dfec')}
    <linearGradient id="rim" x2="0" y2="1">
      <stop stop-color="#d5f1ff" stop-opacity=".62"/><stop offset="1" stop-color="#45658d" stop-opacity=".06"/>
    </linearGradient>
  </defs>
  <g clip-path="url(#tile)">
    <path fill="url(#sky)" d="M0 0H256V256H0Z"/>
    ${small?'':`<path fill="#2366a0" opacity=".66" d="M0 91Q90 22 217 -10Q66 50 0 151Z"/>
    <path fill="#055782" d="M-12 222Q109 129 278 132Q131 155 65 269H0Z"/>
    <path fill="#0b2249" d="M-6 250Q170 97 289 131L286 276H0Z"/>
    <circle cx="178" cy="79" r="89" stroke="#e3faff" opacity=".45" stroke-width="1.9" fill="none"/>
    <circle cx="178" cy="79" r="82" stroke="#feb764" opacity=".65" stroke-width="1" fill="none"/>`}
    <circle cx="178" cy="79" r="${small?81:75}" fill="url(#sunlight)"/>
    ${small?'':`<path fill="#ffc975" d="M81 48L185 27L85 56Z" opacity=".8"/>
    <path fill="#ffc891" d="M182 107L257 84L252 92Z"/>
    <path fill="#c8f5ff" d="M4 52L93 27L6 60Z" opacity=".34"/>
    <path fill="#ffe0b7" d="M239 9L198 31L242 18Z"/>
    <path fill="#1c7eb1" d="M142 267L265 155L251 175Z" opacity=".48"/>`}
    <g transform="translate(128 131) rotate(35)">
      ${small?'':`<path fill="#58caff" opacity=".75" d="M-112 46L-108 46L-122 188ZM112 46L108 46L122 188Z"/>
      <path fill="#057bae" d="M-34 67L-30 69L-55 200ZM34 67L30 69L55 200Z"/>`}
      ${tail}
      <g transform="translate(3 5)" fill="#020c1e" stroke="#020c1e" stroke-width="${small?5:4}" opacity=".8">
        <path d="${half}"/><path transform="scale(-1 1)" d="${half}"/>
      </g>
      <g fill="none" stroke="#072044" stroke-width="${small?8:4}" stroke-linejoin="round">
        <path d="${half}"/><path transform="scale(-1 1)" d="${half}"/>
      </g>
      ${wings}
      ${small?`<path fill="#fff" d="M0 -142L7 -128L7 74L-6 75L-7 -123Z"/>
      <ellipse cy="-59" rx="10" ry="27" fill="#092848"/>`:
      `<path d="M0 -145Q13 -124 13 -79L14 19Q13 57 0 91Q-13 62 -14 19L-13 -79Q-13 -124 0 -145" fill="url(#metal)"/>
      <path fill="#6795b6" d="M6 -34Q12 -22 12 14L2 70Z"/>
      <path fill="#153758" d="M0 -106Q16 -94 11 -42Q0 -29 -11 -42Q-16 -94 0 -106Z"/>
      <path fill="url(#glass)" d="M-1 -103Q13 -92 9 -46Q0 -34 -10 -46Q-14 -92 -1 -103Z"/>
      <path fill="#9ef9ff" d="M-1 -101Q-11 -83 -8 -60L-5 -83L2 -97Z"/>
      <path fill="#fff" d="M-1 -138L1 -131L2 -113L-2 -114Z"/>
      <path d="M-10 -71Q0 -77 10 -71" stroke="#061833" fill="none" stroke-width="2"/>
      <path fill="#fff" d="M-9 -37L2 -32L-1 56Z"/>`}
    </g>
    <rect x="4" y="4" width="248" height="248" rx="53" fill="none" stroke="url(#rim)" stroke-width="2.5"/>
  </g>
</svg>`
}
for (const small of [false, true]) {
  const svg = draw(small).replace(/[ \t]+$/gm, '') + '\n'
  writeFileSync(art(small ? 'icon-small.svg' : 'icon.svg'), svg)
}
const electron=createRequire(import.meta.url)('electron')
execFileSync(electron,[fileURLToPath(new URL('./raster.cjs',import.meta.url))],{windowsHide:true,stdio:'inherit'})
const sizes=[16,20,24,32,40,48,64,96,128,256]
const header=Buffer.alloc(6+16*sizes.length)
header.writeUInt16LE(1,2)
header.writeUInt16LE(sizes.length,4)
let offset=header.length
const data=sizes.map((s,i)=>{
  const buf=readFileSync(out(s+'.png')),pos=6+i*16
  if(buf.readUInt32BE(16)!==s||buf.readUInt32BE(20)!==s)throw Error('Wrong icon dimensions')
  header[pos]=header[pos+1]=s%256
  header.writeUInt16LE(1,pos+4)
  header.writeUInt16LE(32,pos+6)
  header.writeUInt32LE(buf.length,pos+8)
  header.writeUInt32LE(offset,pos+12)
  offset+=buf.length
  return buf
})
writeFileSync(brand('icon.png'),readFileSync(out('512.png')))
writeFileSync(brand('icon.ico'),Buffer.concat([header,...data]))
writeFileSync(art('icon.png'),readFileSync(out('1024.png')))
console.log('Ready',sizes.length,'icon sizes',offset,'bytes')
