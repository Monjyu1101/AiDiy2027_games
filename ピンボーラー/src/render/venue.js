import {
  AdditiveBlending, BackSide, BufferGeometry, Float32BufferAttribute, Mesh, PlaneGeometry,
  Points, PointsMaterial, ShaderMaterial, SphereGeometry
} from '../three.js'
import {TAU, randomStream} from '../math.js'
import {canvas, texture} from './assets.js'
import {Batch, black, brass, dark, finish, light, steel} from './batch.js'
import {CYAN, GOLD, RED} from './deck.js'
import {LED, RIM, RUSH} from './signals.js'
import {SIDES} from '../sim/table.js'

function sky(scene, image) {
  const mat = new ShaderMaterial({
    uniforms: {atlas: {value: texture(image)}}, side: BackSide, depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      void main(){
        coord = uv;
        gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      varying vec2 coord;
      void main() {
        float u = min(coord.x, 1.-coord.x);
        vec3 sky = texture2D(atlas, coord).rgb;
        float blend = smoothstep(.0,.046,u);
        gl_FragColor = vec4(mix(vec3(.015,.024,.083),sky*.89,blend),1.);
      }`
  })
  const dome = new Mesh(new SphereGeometry(318, 72, 42), mat)
  dome.rotation.set(0, -.58, .036)
  // Let the depth buffer reject sky fragments hidden by the cabinet.
  dome.renderOrder = 2
  scene.add(dome)
  // Dim foreground stars shift with respect to the distant printed panorama.
  const rng = randomStream(775)
  const p = [], colors = []
  for (let j = 0; j < 1730; j++) {
    const r = 42 + rng() * 94, t = rng() * TAU, y = rng() * 2 - 1
    const l = Math.sqrt(1 - y * y)
    p.push(Math.sin(t) * r * l, y * r, Math.cos(t) * r * l)
    const v = .18 + rng() ** 3 * .71
    colors.push(v * .69, v * .86, v)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(p, 3))
  g.setAttribute('color', new Float32BufferAttribute(colors, 3))
  const points = new Points(g, new PointsMaterial({
    vertexColors: true, size: .216, transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: .86
  }))
  scene.add(points)
  return mat.uniforms.atlas
}

const faceVertex = `
  varying vec2 coord;
  void main(){
    coord=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`

function crest(scene, img, shared) {
  const mat = new ShaderMaterial({
    uniforms: {...shared, painting: {value: texture(img)}},
    transparent: true, depthWrite: false, vertexShader: faceVertex,
    fragmentShader: `
      uniform sampler2D painting;
      uniform float signal[64];
      varying vec2 coord;
      void main(){
        vec4 c=texture2D(painting,coord);
        c.rgb*=.9+.175*signal[20];
        gl_FragColor=c;
      }`
  })
  const mask = new Mesh(new PlaneGeometry(10.98, 7.32), mat)
  mask.position.set(.91, 4.83, -19)
  mask.rotation.x = -.12
  mask.renderOrder = 1
  scene.add(mask)
}

function pillars(b, glow) {
  const blue = finish(0x1b407d, .39, .56)
  const ox = .91, oy = 4.74
  const center = [ox, oy, -20.3]
  for (let j = 0; j < 3; j++) {
    b.ring([ox, oy, center[2] - j * .22], 3.14 + j * .51, j === 1 ? .146 : .074,
      j === 0 ? brass : light(j === 1 ? CYAN : GOLD, RIM), 64, [0, 0, 0])
  }
  for (let i = 0; i < 40; i++) {
    const a = TAU * i / 40
    const pos = r => [ox + Math.cos(a) * r, oy + Math.sin(a) * r, -20.12]
    b.rod(pos(3.89), pos(4.39 + (i % 5 ? 0 : .36)), .061, light(GOLD, LED + i % 8))
  }
  for (const s of SIDES) {
    const x = ox + s * 8.14
    const color = s < 0 ? CYAN : RED
    b.box([x, 3.49, -20.31], [6.82, 6.86, 1.26], dark)
    b.box([x, 4.42, -19.614], [6.59, 3.5, .27], brass)
    b.box([x, 4.42, -19.48], [6.465, 3.39, .15], black)
    b.box([x, 1.79, -19.61], [6.21, 1.33, .2], blue)
    for (const h of [2.81, 6.08]) b.box([x, h, -19.31], [6.18, .061, .094], light(color, RIM, 1.24))
    for (let j = 0; j < 21; j++) {
      const u = x + (j - 10) * .28
      b.box([u, 1.77, -19.42], [.15, 1.12, .11], black, [0, 0, s * -.24])
      b.box([u, 1.77, -19.331], [.063, .77, .043], light(color, LED + j % 8), [0, 0, s * -.24])
    }
    for (let j = 0; j < 8; j++) {
      b.box([x + s * (j - 3.5) * .75, 6.56, -19.641], [.58, .24, .21], light(GOLD, LED + j))
    }
    b.rod([x + s * 3.409, .51, -19.6], [x + s * 3.409, 6.98, -19.6], .18, steel)
    glow.add([x, 4.6, -19.13], 3.77, color, RIM, .143, .63)
    glow.add([ox + s * 1.11, 5.39, -18.73], 1.16, 0xff6c00, RUSH, .95)
    glow.add([ox + s * 1.11, 5.39, -18.69], 1.67, GOLD, RUSH, .86, .097)
  }
}

function panel(parent, side) {
  const c = canvas(576, 288), map = texture(c, true)
  const mat = new ShaderMaterial({
    uniforms: {panel: {value: map}}, vertexShader: faceVertex,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D panel;
      void main() {
        vec3 c=texture2D(panel,coord).rgb;
        float pixel=smoothstep(0.,.11,fwidth(coord.x)*12.);
        vec2 m=fract(coord*vec2(144.,72.));
        float scan=1.-.52*smoothstep(.307,.51,length(m-.5))*(1.-pixel);
        gl_FragColor=vec4(c*scan,1.);
      }`
  })
  const mesh = new Mesh(new PlaneGeometry(6.31, 3.061), mat)
  mesh.position.set(.91 + side * 8.14, 4.438, -19.336)
  parent.add(mesh)
  let last
  return m => {
    const line = side < 0 ? 'S C O R E' : m.rush ? 'M U L T I' : m.mode === 'time' ? 'T I M E' : 'B A L L'
    const score = side < 0 ? String(m.score).padStart(7, '0')
      : m.rush ? 'RUSH' : m.mode === 'time' ? Math.ceil(m.remaining) + 's'
      : String(m.number).padStart(2, '0') + (m.mode === 'practice' ? '' : ' / 03')
    if (last === line + score) return
    last = line + score
    c.fillStyle = '#030817'
    c.fillRect(0, 0, 576, 288)
    c.textAlign = 'center'
    c.fillStyle = side < 0 ? '#34ddff' : '#ff6e26'
    c.font = '900 53px Bahnschrift, sans-serif'
    c.fillText(line, 288, 77)
    c.shadowColor = c.fillStyle
    c.shadowBlur = 18
    c.fillStyle = side < 0 ? '#bcfaff' : '#fff592'
    c.font = 'bold 137px Consolas,monospace'
    c.fillText(score, 288, 232, 533)
    c.shadowBlur = 0
    map.needsUpdate = true
  }
}

export class Venue {
  constructor({scene, images, uniforms, materials, glow}) {
    this.stars = sky(scene, images.space)
    crest(scene, images.crest, uniforms)
    const b = new Batch()
    pillars(b, glow)
    this.structure = b.build(materials, scene)
    this.panels = SIDES.map(s => panel(scene, s))
  }
  update(m) {
    for (const p of this.panels) p(m)
  }
}
