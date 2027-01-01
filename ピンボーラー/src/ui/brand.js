// Lettering drawn for this game's marquee. Keep the dakuten and handakuten
// on separate silhouettes so the bevel survives at compact window sizes.
export function brand() {
  const letters = [
    'M4 18H40V54L121 33V66L40 86V102L48 110H123L117 141H28L4 118Z',
    'M106 0a19 19 0 1 0 .01 0ZM106 11a8 8 0 1 0 .01 0Z',
    'M141 17L199 29V63L141 51ZM143 107L186 100Q224 92 238 31L273 25Q263 110 204 130L143 143Z',
    'M327 13H362V39H410V68H362V140H307V113H327V68H277V39H327ZM285 78H316L303 132H269ZM374 78H405L418 132H387Z',
    'M370 4H388L396 31H378ZM394 4H412L420 31H402Z',
    'M435 61H531L526 96H430Z',
    'M552 15H665V43H552ZM542 54H671L663 86Q650 133 600 141H552L558 113H587Q623 110 628 83H542Z',
    'M688 61H795L790 96H683Z'
  ].join(' ')
  return `<svg class="brand" role="img" aria-label="ピンボーラー PINBALLER" viewBox="0 0 913 252" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="silver" x1="0" x2="0" y1="0" y2="1">
        <stop stop-color="#fff"/><stop offset=".23" stop-color="#fff"/>
        <stop offset=".47" stop-color="#c5ecff"/><stop offset=".51" stop-color="#faffff"/>
        <stop offset=".54" stop-color="#62b7ff"/><stop offset=".77" stop-color="#c7edff"/>
        <stop offset="1" stop-color="#fff"/>
      </linearGradient>
      <linearGradient id="extrude" x1=".12" x2=".19" y1="0" y2="1">
        <stop stop-color="#00eaff"/><stop offset=".65" stop-color="#1758f2"/>
        <stop offset=".99" stop-color="#062998"/>
      </linearGradient>
      <linearGradient id="ignite" x1=".03" x2="1" y1="1" y2="0">
        <stop stop-color="#ff3a09"/><stop offset=".4" stop-color="#ff9000"/>
        <stop offset=".7" stop-color="#fff886"/><stop offset="1" stop-color="#ff4509"/>
      </linearGradient>
      <path id="pin-title" fill-rule="evenodd" d="${letters}"/>
    </defs>
    <path fill="#071337" d="M12 218L75 87L898 47L764 163L668 235H155L113 219Z"/>
    <path fill="url(#ignite)" d="M6 220L161 150L905 46L804 127L887 111L756 163L289 204Z"/>
    <g transform="translate(75 18) skewX(-11)" stroke-linejoin="round">
      <use href="#pin-title" transform="translate(-5 13)" stroke="#02b8fe" stroke-width="29"/>
      <use href="#pin-title" transform="translate(-5 13)" stroke="#041334" stroke-width="25"/>
      <use href="#pin-title" stroke="#061133" stroke-width="22"/>
      <use href="#pin-title" transform="translate(-4 10)" stroke="url(#extrude)" stroke-width="9" fill="#002c85"/>
      <use href="#pin-title" stroke="#081538" stroke-width="10" fill="#09298b"/>
      <use href="#pin-title" stroke="#fff" stroke-width="2.4" fill="url(#silver)"/>
    </g>
    <path fill="#071337" stroke="#ff6f11" stroke-width="2" d="M116 188H754L690 234H145L184 202H91Z"/>
    <text x="434" y="226" text-anchor="middle" font-family="Arial Black,Arial" font-weight="1000"
      font-size="44" letter-spacing="11" textLength="472" lengthAdjust="spacingAndGlyphs"
      fill="url(#ignite)" stroke="#ffe595" stroke-width=".9" font-style="italic">PINBALLER</text>
    <path fill="#fff176" d="M0 203L171 188L141 200ZM708 194L867 180L700 207Z"/>
    <path fill="#fff" d="M327 0L334 22L373 23L333 28L324 56L323 28L279 29L323 22Z"/>
  </svg>`
}

const icons = {
  nudge: '<path d="M6 7L1 12L6 17M18 7L23 12L18 17"/><circle cx="12" cy="12" r="4"/>',
  camera: '<path d="M2 7H7L9 4H15L17 7H22V20H2Z"/><circle cx="12" cy="13" r="4"/><path d="M18 10H19"/>',
  play: '<path d="M6 3L21 12L6 21Z" fill="currentColor" stroke="none"/>',
  modes: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  book: '<path d="M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20"/>',
  cup: '<path d="M6 4H18V10Q18 16 12 16Q6 16 6 10ZM6 6H2Q2 13 7 12M18 6H22Q22 13 17 12M12 16V20M7 21H17"/>',
  gear: '<circle cx="12" cy="12" r="3.6"/><path d="M9 4L10 2H14L15 4L18 6L20 6L22 10L20 12V14L22 16L20 19H17L14 21V22H10L9 20L6 18H4L2 14L4 12V10L2 8L4 5H7Z"/>',
  power: '<path d="M12 2V12M7 5A9 9 0 1 0 17 5"/>',
  back: '<path d="M10 4L2 12L10 20M2 12H22"/>',
  loop: '<path d="M4 12A8 8 0 1 0 7 5.7L4 8M4 2V8H10"/>',
  flipper: '<path d="M5 15L16 7Q22 4 22 10Q22 12 19 13L8 19Q4 20 5 15Z"/><circle cx="18" cy="10" r="1"/><circle cx="6" cy="6" r="3.4"/>',
  bolt: '<path d="M13.7 2H19L13 10H20L7 22L10 14H4L11 2Z"/>',
  coil: '<path d="M20 21Q12 19 8 15C-5 2 25 -3 20 12C16 24 -1 4 12 6C16 7 14 12 11 11"/>',
  rush: '<circle cx="12" cy="6" r="4.2"/><circle cx="5.8" cy="16.8" r="4.2"/><circle cx="18.2" cy="16.8" r="4.2"/>',
  film: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 8H22M7 4V8M12 4V8M17 4V8M10 11L15 14L10 17Z"/>',
  home: '<path d="M2 11L12 2L22 11M5 9V21H10V15H14V21H19V9"/>',
  pause: '<path stroke-width="5" stroke-linecap="butt" d="M8 4V20M16 4V20"/>',
  eye: '<path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="4"/>',
  close: '<path d="M5 5L19 19M19 5L5 19"/>',
  sound: '<path d="M3 9H7L13 4V20L7 15H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19"/>',
  check: '<path d="M3 12L9 18L21 5"/>',
  full: '<path d="M3 9V3H9M15 3H21V9M3 15V21H9M15 21H21V15"/>',
  left: '<path d="M15 5L8 12L15 19"/>',
  right: '<path d="M9 5L16 12L9 19"/>'
}

export function icon(name) {
  return `<svg viewBox="0 0 24 24" class="symbol" aria-hidden="true" fill="none" stroke="currentColor"
    stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${icons[name] || ''}</svg>`
}
