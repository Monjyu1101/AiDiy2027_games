import {hypercube,edges} from '../dimension.js'
// Layered lettering, pearl rim and a small custom constellation.
export function brand() {
  const spark=(x,y,r,c)=>'<path transform="translate('+x+' '+y+') scale('+r+')" d="M0-1Q.12-.13.71 0Q.12.13 0 1Q-.12.13-.71 0Q-.12-.13 0-1" fill="'+c+'" stroke="#ffffee" stroke-width=".084"/>'
  let type=''
  const lines=[
    ['アンダー',135,115,91,79,[[-7,-4],[2,2],[-2,-2],[-4,4]]],
    ['ファンタジー',64,209,93,78,[[-4,2],[2,5],[-5,-2],[3,1],[-4,1],[-6,5]]]
  ]
  for(const [str,start,y,size,step,rot] of lines) {
    const center=start+(str.length-1)*step*.5
    for(const [i,k] of [...str].entries()) {
      const x=start+i*step
      const zoom=i===0?1.13:1
      type+='<text text-anchor="middle" font-size="'+(k==='ァ'?size*1.03:size*zoom)+'" transform="translate('+
        (x+42)+' '+(y+rot[i][1]+.00016*(x-center)**2)+') rotate('+rot[i][0]+')">'+k+'</text>'
    }
  }
  return `<svg class="wordmark" viewBox="0 0 602 304" role="img" aria-label="アンダーファンタジー">
    <defs>
      <linearGradient id="sea" x2=".1" y2="1">
        <stop stop-color="#bffcf5"/><stop offset=".27" stop-color="#3ed9cb"/><stop offset=".53" stop-color="#28aabd"/>
        <stop offset=".79" stop-color="#516ed0"/><stop offset="1" stop-color="#945ac5"/>
      </linearGradient>
      <linearGradient id="wing-l" x2="0" y2="1">
        <stop stop-color="white"/><stop offset=".62" stop-color="#fff7e3"/><stop offset="1" stop-color="#ffd282"/>
      </linearGradient>
      <g id="letters" style="font-family:'Noto Sans JP','Yu Gothic',sans-serif;font-weight:1000;">${type}</g>
    </defs>
    <g stroke-linejoin="round" paint-order="stroke" transform="translate(-2 1) skewX(-3)">
      <use href="#letters" y="7" stroke="#617fa1" stroke-width="23" opacity=".31"/>
      <use href="#letters" y="4" stroke="white" stroke-width="23"/>
      <use href="#letters" y="6" stroke="#ce7b39" stroke-width="16"/>
      <use href="#letters" y="2" stroke="#ffe48e" stroke-width="16"/>
      <use href="#letters" y="4" stroke="#4c377f" stroke-width="12"/>
      <use href="#letters" stroke="#383477" stroke-width="10"/>
      <use href="#letters" stroke="url(#wing-l)" stroke-width="4.6" fill="url(#sea)"/>
    </g>
    <g fill="none" stroke-linecap="round">
      <path stroke="#bd7049" stroke-width="4" d="M115 256Q38 254 36 206M493 256Q560 246 565 203"/>
      <path stroke="#ffdc73" stroke-width="3" d="M115 254Q38 252 36 204M493 254Q560 244 565 201"/>
    </g>
    ${spark(477,62,39,'#ed8a4c')}${spark(477,61,29,'#ffdb65')}${spark(506,41,14,'#f7969e')}
    ${spark(96,92,28,'#ec8c45')}${spark(96,92,17,'#ffe489')}${spark(64,70,13,'#24ceb8')}
    ${spark(123,255,13,'#f9ac4d')}${spark(478,255,13,'#f9ac4d')}
    <text x="301" y="264" text-anchor="middle" style="font:900 24px Georgia,serif;letter-spacing:5.2px"
      fill="#56478c" stroke="white" stroke-width="6" paint-order="stroke" stroke-linejoin="round">UNDER FANTASY</text>
  </svg>`
}

export function tesseract(t) {
  const pts=hypercube(t).map(([x,y,z])=>{
    const k=18/(1-z*.135)
    return [(50+x*k).toFixed(2),(50+y*k).toFixed(2)]
  })
  return edges.map(([i,j])=>'M'+pts[i]+'L'+pts[j]).join('')
}
