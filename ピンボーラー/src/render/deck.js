import {Mesh, PlaneGeometry, ShaderMaterial, Vector3, Matrix4} from '../three.js'
import {canvas, css, glow, texture} from './assets.js'
import {BAT, BUMPERS, DRAIN, EDGE, LANES, POSTS, RAMPS, SHOOTER, SIDES, TARGETS, WALLS} from '../sim/table.js'
import {TAU} from '../math.js'

const W = 24, H = 39, CX = 1, CZ = -.25
export const CYAN = 0x24e6ff, RED = 0xff572a, GOLD = 0xffc43c
const outline = '#09102c', copper = '#cd8941', white = '#eefcff'

function circle(c, x, z, r, color, line = 0) {
  c.beginPath()
  c.arc(x, z, r, 0, TAU)
  if (line) {
    c.lineWidth = line
    c.strokeStyle = color
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}
function path(c, pts, color, width = 0) {
  c.beginPath()
  for (const [x, y] of pts) c.lineTo(x, y)
  if (width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}
function text(c, str, x, z, size, color, w = 100, shadow = 0) {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'italic 900 ' + size + 'px "Bahnschrift","Arial Black",sans-serif'
  c.fillStyle = color
  if (shadow) {
    c.lineWidth = shadow
    c.lineJoin = 'round'
    c.strokeStyle = '#050a1e'
    c.strokeText(str, x, z, w)
  }
  c.fillText(str, x, z, w)
}
function chevron(c, x, z, w, color) {
  path(c, [[x - w, z + .52 * w], [x, z], [x + w, z + .52 * w], [x + w, z + .22 * w],
    [x, z - .36 * w], [x - w, z + .22 * w]], color)
}

function printTable(image, maxTextureSize) {
  // Tiny curves on the glass are visible at eye height. Keep the longest
  // side within a 4K texture, even on older GPUs with smaller limits.
  const density = Math.min(104, Math.floor(maxTextureSize / H))
  const c = canvas(W * density, H * density)
  c.scale(density, density)
  c.translate(W / 2 - CX, H / 2 - CZ)
  c.lineCap = c.lineJoin = 'round'
  c.fillStyle = '#060f29'
  c.fillRect(-11, -20, W, H + 1)
  c.drawImage(image, -9.72, -18.43, 19.44, 36.1)
  const tint = c.createLinearGradient(0, -19, 0, 17)
  for (const [p, a] of [[0, .58], [.35, .54], [.58, .3], [.7, .3], [.77, .71], [1, .83]]) {
    tint.addColorStop(p, css(0x050a24, a))
  }
  c.fillStyle = tint
  c.fillRect(-9.73, -19, 19.46, 37)
  for (const s of SIDES) {
    const color = s < 0 ? CYAN : RED
    const hot = css(color, .9)
    glow(c, 9 * s, 1, 5.6, color, .32)
    glow(c, 6 * s, -2.55, 3.6, color, .34)
    glow(c, 4.3 * s, 12.1, 4.3, color, .22)
    c.save()
    c.scale(s, 1)
    for (const [inset, weight] of [[.39, .08], [.57, .038], [1.91, .05]]) {
      path(c, [[EDGE - inset, -9.45], [EDGE - inset, -.6], [8.44 - inset, 3.23]], copper, weight)
    }
    path(c, [[3.3, 11.2], [5.84, 6.25], [7.1, 4.3], [8.13, .68]], hot, .089)
    path(c, [[2.74, 11.35], [5.36, 6.3], [7.65, .78]], '#cfa754', .037)
    path(c, [[6.13, 2.48], [7.02, .15], [8.44, -1.01]], copper, .035)
    path(c, [[6.38, 5.47], [8.26, 2.86], [9.05, 3.48], [7.76, 5.66]], outline)
    path(c, [[7.12, 6.4], [7.12, 11.21], [4.9, 12.65]], hot, .087)
    path(c, [[8.92, 6.8], [8.92, 12], [8.3, 16]], '#ae562c', .09)
    // Inlaid aprons behind each flipper leave the full glass rollable.
    const apron = [[2.55,17.8],[5.38,15.82],[7.08,14.02],[7.52,12.99],[7.28,15.87],[5.37,17.88]]
    path(c,apron,'#121c3e')
    path(c,apron.slice(0,4),outline,.32)
    path(c,apron.slice(0,4),hot,.118)
    path(c,[[3.91,17.23],[5.55,16.07],[7.14,14.39]],copper,.055)
    for (let i=0;i<5;i++) {
      const xx=4.84+i*.42, zz=17.08-i*.321
      path(c,[[xx,zz],[xx+.28,zz-.15]],i<2 ? hot : '#51699c',.095)
    }
    for (let i = 0; i < 4; i++) chevron(c, 8.16, -9.82 + i * 2.11, .48, '#8bb0e3')
    for (let i = 0; i < 24; i++) {
      const x = 6.22 - i * .127, z = 5.38 + i * .249
      path(c, [[x, z], [x + .19, z - .04]], hot, .047)
    }
    c.restore()
    for (const [x, z, r, word] of [[7.11, 9.77, -.5, 'FEED'], [8.86, 10.58, -.5, 'OUT']]) {
      c.save()
      c.translate(s * x, z)
      c.rotate(r * Math.PI * s)
      text(c, word, 0, 0, .45, white, 2.7, .18)
      c.restore()
    }
    const rx = s * BAT.x
    circle(c, rx, BAT.z, 1.08, outline)
    circle(c, rx, BAT.z, .94, hot, .057)
    circle(c, rx, BAT.z, .83, copper, .048)
    c.save()
    c.setLineDash([.055, .11])
    circle(c, rx, BAT.z, 1.22, '#ffdc88', .13)
    c.restore()
  }
  for (const {x, z, r, color} of BUMPERS) {
    glow(c, x, z, r * 2.18, color, .57)
    circle(c, x, z, r + .39, outline)
    circle(c, x, z, r + .45, css(color), .115)
    circle(c, x, z, r + .57, copper, .043)
    c.save()
    c.setLineDash([.31, .12])
    circle(c, x, z, r + .72, css(color, .73), .076)
    c.restore()
  }
  for (const [i, lane] of LANES.entries()) {
    const {x, z, color} = lane
    c.fillStyle = outline
    c.beginPath()
    c.roundRect(x - .99, z - 1.86, 1.98, 3.7, .91)
    c.fill()
    c.lineWidth = .067
    c.strokeStyle = css(color)
    c.stroke()
    for (const d of [-1.14, 1.12]) text(c, ['I', 'II', 'III'][i], x, z + d, .49, white)
  }
  for (const [i, ramp] of RAMPS.entries()) {
    const {x, z, color} = ramp
    const hot = css(color)
    const pts = [[x - 1.52, z], [x - 1.26, -.52], [x, .48], [x + 1.26, -.52], [x + 1.52, z]]
    path(c, pts, outline)
    path(c, pts, hot, .115)
    for (let k = 0; k < 2; k++) chevron(c, x, -1.81 + k * .48, .95, hot)
    text(c, i ? 'SPIRAL' : 'LOOP', x, -.62, .53, white, 2.06, .1)
  }
  for (const {x, z, side} of TARGETS) {
    circle(c, x - side * .72, z - .2, .48, outline)
    circle(c, x - side * .72, z - .2, .49, copper, .057)
  }

  // Twin return labels, central emblem and lower drain.
  for (const s of SIDES) {
    path(c, [[3.56 * s, 8.46], [3.14 * s, 9.15], [2.33 * s, 9.15]], '#e6ae65', .07)
    path(c, [[3.22 * s, 8.28], [2.91 * s, 8.74], [2.33 * s, 8.74]], '#fff2b7', .051)
    path(c, [[5.75 * s, 15.64], [3.23 * s, 16.77], [2.33 * s, 16.77]], copper, .07)
    path(c, [[5.75 * s, 15.92], [3.23 * s, 17.05], [2.33 * s, 17.05]], '#4377ad', .035)
  }
  const tintLogo = c.createLinearGradient(0, 7.09, 0, 8.29)
  for (const [f, color] of [[0, '#ffdf7c'], [.38, '#fffde6'], [.48, '#ffb72f'], [1, '#f74d10']]) {
    tintLogo.addColorStop(f, color)
  }
  text(c, 'DRAGON', 0, 7.72, 1.5, tintLogo, 6.35, .24)
  text(c, 'O R B I T', 0, 8.84, .81, '#e2faff', 4.51, .21)
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 1.42
    circle(c, x, 10.28, .57, outline)
    circle(c, x, 10.28, .54, copper, .048)
  }
  text(c, 'R U S H', 0, 11.34, .42, '#e5cc91', 2.75, .16)
  text(c, 'BALL  SAVE', 0, 14, .41, '#b3d3ea', 2.44, .13)
  path(c, [[-2.03, 17.74], [-1.74, 16.31], [1.74, 16.31], [2.03, 17.74]], '#020414')

  // Plunger markings. Stacked chevrons lead the eye up the launch channel.
  const strip = c.createLinearGradient(EDGE, 0, EDGE + 2.2, 0)
  for (const [p, col] of [[0, '#071026'], [.5, '#124a89'], [1, '#090c23']]) strip.addColorStop(p, col)
  c.fillStyle = strip
  c.fillRect(EDGE, -10.9, 2.2, 29)
  for (const s of SIDES) path(c, [[SHOOTER + s * .78, -10.9], [SHOOTER + s * .78, 15]], '#80c1f8', .074)
  for (let i = 0; i < 27; i++) {
    const z = 13.44 - i * .89
    chevron(c, SHOOTER, z, .54, i % 3 === 0 ? '#85daff' : '#3385c5')
    for (const s of SIDES) path(c, [[SHOOTER + s * .63, z], [SHOOTER + s * .8, z + .075]], white, .045)
  }

  // Bake contact occlusion once. Moving objects cast separate soft shadows.
  for (const w of WALLS) {
    if (w.kind === 'flap') continue
    for (let i = 4; i; i--) path(c, w.pts, '#0106194f', w.r * 2 + i * .14)
  }
  for (const {x, z, r} of [...POSTS, ...BUMPERS]) {
    for (let i = 5; i; i--) circle(c, x + .046, z - .033, r + i * .073, '#00041752')
  }
  return texture(c)
}

export class Deck {
  constructor(img, shared, root, maxTextureSize = 4096) {
    this.map = printTable(img, maxTextureSize)
    this.balls = [new Vector3(), new Vector3(), new Vector3()]
    this.bats = [new Vector3(), new Vector3()]
    this.uniforms = {
      ...shared, printMap: {value: this.map}, reflected: {value: null}, gloss: {value: 0},
      mirrorMatrix: {value: new Matrix4()}, balls: {value: this.balls}, bats: {value: this.bats}
    }
    const mat = new ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `
        varying vec3 world;
        varying vec2 coord;
        varying vec4 reflection;
        uniform mat4 mirrorMatrix;
        void main(){
          vec4 p = modelMatrix*vec4(position,1.);
          world = p.xyz;
          coord = uv;
          reflection = mirrorMatrix * p;
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      fragmentShader: `
        uniform sampler2D printMap, reflected;
        uniform samplerCube room;
        uniform float gloss;
        uniform vec3 balls[3], bats[2], hitColor, hitPos;
        varying vec3 world;
        varying vec2 coord;
        varying vec4 reflection;
        float sq(vec2 v) { return dot(v,v); }
        void main(){
          vec3 view = normalize(cameraPosition-world);
          float fresnel = pow(max(0.,1.-view.y),3.);
          vec3 col = texture2D(printMap, coord).rgb;
          float shade = 1.;
          float shine = 0.;
          float contact = 1.;
          for(int i=0;i<3;i++){
            vec3 delta = world - balls[i];
            float r = sq(delta.xz);
            float height = .45 - .4*smoothstep(.53,3.4,balls[i].y);
            shade *= 1.-height*(1.-smoothstep(.01,.52,r));
            contact *= 1.-.74*(1.-smoothstep(.004,.16,r+.51*max(0.,balls[i].y-.5)));
            shine += .58/(1.+r*1.4+delta.y*delta.y*2.);
          }
          for(int i=0;i<2;i++){
            vec2 axis = vec2(cos(bats[i].y),sin(bats[i].y));
            vec2 v = (world.xz - bats[i].xz) - vec2(.08,-.11);
            float u = clamp(dot(v,axis),0.,3.62);
            float d = length(v - axis*u) + u*.05;
            shade *= .39 + .61*smoothstep(.46,.99,d);
          }
          col *= shade;
          vec2 coords = reflection.xy / max(reflection.w,.001) * .5 + .5;
          bool valid = max(abs(coords.x-.5), abs(coords.y-.5)) < .5;
          vec3 studio = textureCube(room, vec3(-view.x, view.y, -view.z)).rgb;
          vec3 ref = vec3(0.);
          // A little diffusion in the glass softens the steps in a low
          // resolution reflection without blurring the table's lettering.
          if (valid && gloss>.001) {
            vec2 texel = 1. / vec2(textureSize(reflected,0));
            vec2 a = texel*vec2(.73,.33), b = texel*vec2(-.33,.73);
            ref = (texture2D(reflected,coords+a).rgb + texture2D(reflected,coords-a).rgb +
              texture2D(reflected,coords+b).rgb + texture2D(reflected,coords-b).rgb)*.25;
          }
          col += studio * (.057+.062*fresnel) + (.19 + .19*fresnel) * gloss * ref;
          col += shine*vec3(.23,.37,.48);
          col += hitColor * .78/(1.+sq(world.xz-hitPos.xz)*.52);
          gl_FragColor = vec4(col*contact, 1.);
        }`
    })
    // The return trough begins at the drain sensor. Trim the far apron
    // without stretching the ink, which is anchored to physics coordinates.
    const trim = CZ + H * .5 - DRAIN + .03
    const surface = new PlaneGeometry(W, H - trim)
    const uv = surface.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (1 - uv.getY(i)) * (H - trim) / H)
    this.mesh = new Mesh(surface, mat)
    this.mesh.rotation.x = -Math.PI / 2
    this.mesh.position.set(CX, 0, CZ - trim * .5)
    root.add(this.mesh)
  }

  update(m) {
    this.balls.forEach((p, i) => {
      const b = m.balls[i]
      if (b) p.set(b.x, b.y, b.z)
      else p.set(100, 100, 100)
    })
    m.bats.forEach((f, i) => this.bats[i].set(f.x, Math.atan2(f.dz, f.dx), f.z))
  }
}
