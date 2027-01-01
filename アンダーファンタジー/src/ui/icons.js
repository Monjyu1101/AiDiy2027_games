// Shared enamel icons are drawn at 64 units. No glyph, web-font or network
// dependency (including the keyboard and gamepad hints in menus).
const star='M32 4 41 21 60 24 46 38 49 57 32 48 15 57 18 38 4 24 23 21Z'
const heart='M32 56C24 50 4 36 4 20 4 3 23 1 32 15 41 1 60 3 60 20 60 36 40 50 32 56Z'
const stroke=(d,c='currentColor',w=4)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>'
const path=(d,c='#fff',border='none',w=2.5)=>'<path d="'+d+'" fill="'+c+'" stroke="'+border+'" stroke-width="'+w+'" stroke-linejoin="round"/>'
const el=(x,y,r,c,k=r,line='none',w=2)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+k+'" fill="'+c+'" stroke="'+line+'" stroke-width="'+w+'"/>'
const light='#fffbe3', gold='#ffbf41',choc='#934725', violet='#59457f',ink='#46375c'
const gem=(x,y,r,c=light)=>path('M'+x+' '+(y-r)+'l'+r*.28+' '+r*.72+' '+r*.72+' '+r*.28+' -'+r*.72+' '+r*.28+' -'+r*.28+' '+r*.72+' -'+r*.28+' -'+r*.72+' -'+r*.72+' -'+r*.28+' '+r*.72+' -'+r*.28+'Z',c)
const glitter=gem(11,16,8,'#fffbd2')+gem(50,47,5)
const fill=id=>'url(#uf-'+id+')'
const h=(t)=>path(heart,t,'#fffdf1',4)+path(heart,'none','#932f59',2.5)+stroke('M13 23Q13 15 21 15','#fff1ca',4)
const leaf=path('M32 34Q16 17 8 30Q8 43 32 34M32 34Q50 17 56 32Q53 43 32 34','#44cda8','#34667e')
const wing=path('M47 47Q30 55 19 48Q9 44 12 37Q3 34 6 25Q0 18 6 8Q17 18 30 17Q47 18 49 32L54 42Z',fill('ice'),'#6571a8')+
  stroke('M7 25Q19 32 29 28M13 37Q21 41 34 36','#8fb8ec',2.7)
const cube=stroke('M32 4 57 17V46L32 60 7 46V17ZM7 17 32 31 57 17M32 31V60','currentColor',3.4)+stroke('M20 24 32 17 44 24V38L32 45 20 38ZM32 17V4M7 46 20 38M44 38 57 46','currentColor',2.4)
const ico={
  pool:path('M32 3Q40 5 55 9V28Q55 48 32 61Q9 48 9 28V9Q23 6 32 3Z',fill('sun'),'#904739',2.7)+
    path('M32 9Q44 13 50 13V28Q50 43 32 54Q14 43 14 28V13Q21 13 32 9Z',fill('aqua'),'#366ca0',2)+
    path('M32 15Q27 23 23 31A10 10 0 1 0 41 31Q37 24 32 15Z',fill('ice'),'#3367a4',2)+
    stroke('M29 37Q29 34 31 32','#fff',3)+gem(47,15,6),
  bloom:wing+Array.from({length:5},(_,i)=>'<g transform="rotate('+i*72+' 39 38)">'+
    el(39,27,8,fill('red'),11,'#a4467d',2)+'</g>').join('')+
    el(39,38,7.5,fill('sun'),7.5,choc,2)+gem(39,38,5),
  echo:'<g transform="rotate(36 32 32)">'+stroke('M20 6V23Q20 35 32 35Q44 35 44 23V6 M32 35V57',ink,10)+
    stroke('M20 6V23Q20 35 32 35Q44 35 44 23V6 M32 35V57',gold,6)+
    stroke('M20 6V23Q20 35 32 35Q44 35 44 23V6','#fff1b1',2)+
    el(32,29,10,'#b478fa',10,violet,2)+gem(32,29,8)+'</g>'+gem(14,15,10,'#fcb453')+gem(51,43,8,'#e582dc'),
  hour:el(32,9,7,'none',7,choc,5)+el(32,9,7,'none',7,gold,2.3)+
    el(32,35,26,fill('sun'),26,choc,3)+el(32,35,20,'#504186',20,'#fff294',2)+
    Array.from({length:12},(_,i)=>'<g transform="rotate('+i*30+' 32 35)">'+el(32,18,1.3,light)+'</g>').join('')+
    stroke('M32 23V35L44 38',gold,4)+gem(32,35,6)+gem(11,12,8)+gem(49,50,5),
  heart:h(fill('red')),
  half:h('#614779')+'<g clip-path="url(#uf-half)">'+h(fill('red'))+'</g>',
  empty:h('#715987'),
  star:path(star,fill('sun'),'#ae5b31',3)+path('M32 6 31 32 7 25 24 23Z M31 32 57 25 45 37 47 53Z',light)+gem(35,25,6),
  pinkstar:path(star,fill('red'),'#fff9e5',4)+path(star,'none','#b4387c',2.3)+gem(31,27,10)+gem(40,35,4),
  dimstar:path(star,'#8272a8','#fbecff',2.8),
  shard:path('M32 2 53 26 32 62 11 26Z',fill('aqua'),'#295690',3)+
    path('M32 5 25 26 15 26ZM32 5 39 26 25 26ZM25 27 39 27 32 58Z','#d9fffe')+gem(44,19,7),
  coin:el(32,33,28,'#ffcc3e',28,choc,3.5)+el(32,31,25,fill('sun'))+
    el(32,32,19,fill('amber'),19,'#fff393',2.6)+
    '<g transform="translate(12,12) scale(.625)">'+path(star,'#fff480','#da721d',2)+'</g>'+glitter,
  sword:path('M9 48 40 14 59 5 53 25 20 57Z',fill('ice'),'#39527d',3)+
    path('M59 5 53 25 20 56 16 51Z','#72c8e7')+stroke('M7 56 21 43',ink,11)+stroke('M7 56 21 43','#e07967',5)+
    path('M6 27Q19 34 31 34Q29 46 37 56L29 57 20 45 6 35Z',fill('sun'),choc)+
    el(21,42,6,'#54f3e1',6,violet,2)+gem(46,16,9)+gem(39,48,6,'#ffc341'),
  wing:wing+path('M36 17 56 20 52 39Q39 57 13 55Q4 53 8 46Q12 43 24 43L32 38Z',fill('red'),violet,2.5)+
    stroke('M34 18 59 21M11 55Q38 58 54 40','#ffc347',5)+gem(43,33,9)+gem(17,19,5,'#fff'),
  magnet:path('M11 10H25V37C25 47 39 47 39 37V10H53V37C53 65 11 65 11 37Z',fill('red'),violet,3)+
    path('M11 10H25V23H11ZM39 10H53V23H39Z',fill('ice'),violet)+stroke('M17 28V37Q17 44 21 47','#ffb7b5',4)+gem(32,14,8,'#ffce4c')+gem(55,42,7),
  wand:stroke('M10 55 38 26',violet,10)+stroke('M10 55 38 26','#eb88dc',5)+
    path('M49 7A20 20 0 1 0 59 28Q39 38 35 20Q35 11 49 7Z',fill('sun'),choc)+
    gem(48,16,14,'#53e1dc')+el(12,54,6,gold,6,choc)+gem(18,14,7,'#cf71dc')+gem(50,46,8,'#eaa05d'),
  honey:'<g transform="translate(3 3) scale(.68)">'+wing+'</g>'+
    path('M20 23H44L53 39Q59 59 32 59Q5 59 11 39Z',fill('sun'),choc,3)+
    path('M18 16L46 16 49 29Q46 37 39 28Q32 40 26 29Q17 38 14 28Z',fill('red'),violet)+
    stroke('M20 17H44','#ffd683',7)+el(31,44,11,'#fff4c5',9,'#e39035')+gem(31,44,8,'#ff9148')+gem(51,12,9,'#fecc57'),
  cape:path('M35 12Q19 21 5 18Q12 28 24 28Q14 34 3 33Q9 52 32 42Q42 37 51 27L43 18Z',fill('red'),violet,3)+
    path('M37 18Q45 38 16 49Q43 63 58 28L50 18Z','#ec5889',violet)+
    path('M31 14Q45 2 58 11L56 25 36 25Z','#ff916e',violet)+el(43,21,7,'#ffe479',7,choc)+gem(43,21,6)+
    stroke('M8 57Q16 57 19 54M12 9H23','#56c6c3',3),
  bell:el(32,12,8,'none',8,choc,4)+el(32,12,7,'none',7,gold,3)+leaf+
    el(32,51,8,fill('amber'),8,choc)+path('M9 49Q16 41 16 29C16 9 48 9 48 29Q48 41 55 49Z',fill('sun'),choc)+
    stroke('M10 49H55',choc,7)+stroke('M10 48H55','#ffde50',4)+
    '<g transform="translate(21 21) scale(.34)">'+h('#ff587a')+'</g>'+glitter,
  potion:path('M23 11H41V21Q59 34 53 49Q49 58 32 58Q14 58 11 49Q5 34 23 21Z',fill('ice'),'#65548d',3)+
    path('M16 34Q22 30 32 34Q42 38 48 33Q57 55 32 55Q9 55 16 34Z',fill('red'))+
    path('M21 4H43L41 14H23Z','#ee9962',choc)+stroke('M21 15H43',violet,5)+
    stroke('M23 26Q14 34 18 41','white',4)+gem(35,43,9)+gem(52,17,8,'#edab2e'),
  lantern:path('M12 25H52L49 49H15Z',fill('sun'),choc,3)+
    el(32,13,10,'none',10,choc,4)+path('M8 25 32 11 56 25Z M9 49H55L32 61Z',gold,choc,3)+gem(32,37,11),
  cube,play:path('M19 9 55 32 19 55Z','currentColor','currentColor',4),
  pause:stroke('M21 14V50M43 14V50','currentColor',9),
  close:stroke('M16 16 48 48M48 16 16 48','currentColor',7),
  next:stroke('M22 12 42 32 22 52','currentColor',6),
  prev:stroke('M42 12 22 32 42 52','currentColor',6),
  ok:stroke('M9 34 24 48 54 17','currentColor',7),
  back:stroke('M25 16 8 32 25 48 M8 32H54','currentColor',5),
  home:stroke('M6 30 32 8 58 30M14 27V54H26V38H38V54H50V27'),
  help:el(32,32,25,'none',25,'currentColor',4)+stroke('M23 24C24 10 45 14 41 26Q41 29 36 32Q32 34 32 38','currentColor',5)+el(32,46,3,'currentColor'),
  book:stroke('M32 18Q20 10 6 13V49Q18 46 32 54Q46 46 58 49V13Q44 10 32 18V54M16 24 24 26M16 33 24 35M40 26 48 24'),
  map:stroke('M6 16 23 9 41 16 58 9V48L41 55 23 48 6 55ZM23 9V48M41 16V55'),
  gear:el(32,32,20,'none',20,'currentColor',4)+el(32,32,8,'none',8,'currentColor',4)+
    [0,45,90,135].map(i=>'<g transform="rotate('+i+' 32 32)">'+stroke('M32 5V10M32 54V59','currentColor',7)+'</g>').join(''),
  quit:stroke('M32 5V29 M17 16A23 23 0 1 0 47 16','currentColor',5),
  lock:stroke('M18 26V18A14 14 0 0 1 46 18V26 M11 26H53V54H11Z M32 37V44','currentColor',5),
  shop:path('M9 27V54H55V27M16 11H48L58 27Q56 39 44 31Q32 39 21 31Q6 39 6 27Z',fill('red'),'#6d3966',3)+
    path('M23 54V38H41V54Z','#fff2c9','#6d3966',3)+stroke('M24 14 19 28M40 14 45 28','#fff8de',7),
  camera:stroke('M6 20H20L25 12H39L44 20H58V53H6Z')+el(32,36,10,'none',10,'currentColor',4),
  jump:stroke('M13 32 32 13 51 32M32 13V52','currentColor',6),
  dash:stroke('M10 16 27 32 10 48 M33 16 50 32 33 48','currentColor',6),
  spark:gem(32,32,30,'currentColor')
}
const colors={sun:['#ffef9c','#ffb11e','#ef7324'],amber:['#ff9121','#ffc328','#ffdf64'],
  ice:['#ffffff','#d9fbff','#98a8ec'],aqua:['#dcfffe','#3ce2f3','#4271f5'],red:['#ffaea1','#ff5179','#da3061']}
export function symbols() {
  const defs=Object.entries(colors).map(([id,v])=>'<linearGradient id="uf-'+id+'" x2=".25" y2="1">'+
    v.map((c,i)=>'<stop offset="'+i*.5+'" stop-color="'+c+'"/>').join('')+'</linearGradient>').join('')
  return '<svg id="sprites" width="0" height="0" aria-hidden="true" style="position:absolute"><defs>'+defs+
    '<clipPath id="uf-half"><rect x="0" y="0" width="32" height="64"/></clipPath>'+
    Object.entries(ico).map(([k,v])=>'<symbol id="uf-i-'+k+'" viewBox="0 0 64 64">'+v+'</symbol>').join('')+'</defs></svg>'
}
export const icon = (id,cls='')=>'<svg class="ic '+cls+'" aria-hidden="true" viewBox="0 0 64 64"><use href="#uf-i-'+id+'"/></svg>'
