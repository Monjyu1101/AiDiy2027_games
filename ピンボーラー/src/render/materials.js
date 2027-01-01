import {
  AdditiveBlending, BufferGeometry, CubeTexture, Float32BufferAttribute,
  Mesh, ShaderMaterial, Vector3
} from '../three.js'
import {canvas, rgb} from './assets.js'

// Studio reflection probe. The long light strips are reflected continuously
// by the moving chrome ball, posts, mouldings and wire forms.
export function studio() {
  const faces = []
  for (let i = 0; i < 6; i++) {
    const c = canvas(512, 512)
    const g = c.createLinearGradient(0, 0, 0, 512)
    for (const [at, color] of [
      [0, '#102450'], [.12, '#1e3266'], [.315, '#7497d2'], [.408, '#e7faff'],
      [.46, '#29305e'], [.54, '#060b1c'], [.61, '#05091c'], [.71, '#5c7199'],
      [.76, '#1e375b'], [.9, '#07204b'], [1, '#040918']
    ]) g.addColorStop(at, color)
    c.fillStyle = i === 2 ? '#102450' : i === 3 ? '#040918' : g
    c.fillRect(0, 0, 512, 512)
    function rect(x, y, w, h, color) {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    if (i === 2) {
      for (let j = 0; j < 3; j++) {
        const x = 45 + j * 190
        rect(x, 70, 44, 384, '#99cdfe')
        rect(x + 5, 70, 34, 384, '#ffffff')
        rect(x + 51, 70, 4, 384, '#abc7de')
      }
    } else if (i !== 3) {
      const warm = i === 0 || i === 4
      for (let j = 0; j < 5; j++) {
        const x = 16 + j * 103
        rect(x, 32, 73, 31, '#fafcfe')
        rect(x, 71, 73, 7, '#c4fdff')
      }
      for (let j = 0; j < 19; j++) {
        const x = j * 27.3
        rect(x, 232, 26, 6, warm ? '#ffbc40' : '#33deff')
        rect(x, 279, 18, 12, warm ? '#eb3d14' : '#2562f7')
        rect(x + 2, 282, 14, 5, warm ? '#ffde66' : '#5af9ff')
      }
      rect(0, 214, 512, 4, '#070f2d')
      rect(0, 251, 512, 3, '#ffffff')
      rect(0, 295, 512, 7, '#070f2d')
      c.save()
      c.translate(256, 256)
      c.rotate((i % 2 ? -.24 : .24))
      rect(45, -225, 20, 245, '#fff')
      rect(74, -200, 8, 213, '#84ddff')
      rect(-155, -117, 7, 98, '#fffef3')
      c.restore()
    }
    faces.push(c.canvas)
  }
  const map = new CubeTexture(faces)
  map.needsUpdate = true
  return map
}

// Source art, material colours and the reflection probe share display RGB.
// These shaders write that colour directly, including to the mirror target.
export const litVertex = `
  attribute vec3 ink;
  attribute vec4 surface;
  uniform float signal[64];
  varying vec3 vWorld;
  varying vec3 vN;
  varying vec3 vInk;
  varying vec4 vStyle;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vN = mat3(modelMatrix) * normal;
    vInk = ink;
    vStyle = vec4(surface.xy, surface.z * signal[int(surface.w + 0.5)], surface.z);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`

export const litFragment = `
  uniform samplerCube room;
  uniform vec3 hitPos;
  uniform vec3 hitColor;
  varying vec3 vWorld;
  varying vec3 vN;
  varying vec3 vInk;
  varying vec4 vStyle;
  void main(){
    // The diffuser over a lamp masks sharp chrome reflections. Skip the
    // expensive probe and specular terms on those faces.
    if (vStyle.w > .0) {
      gl_FragColor=vec4(vInk*(.19+.041*vN.y+.91*vStyle.z)+max(0.,vStyle.z-.94)*.58,1.);
      return;
    }
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vWorld);
    vec3 r = reflect(-v, n);
    float facing = clamp(dot(n,v), 0.0, 1.0);
    float fresnel = pow(1.0 - facing, 3.0);
    float metal = vStyle.x;
    float gloss = vStyle.y;
    vec3 key = vec3(-0.384, 0.82, 0.424);
    vec3 rim = vec3(0.539, 0.476, -0.692);
    float k = max(0.,dot(key,n));
    float b = max(0.,dot(rim,n));
    vec3 lit = vec3(.205,.244,.375) + .19 * n.y +
               vec3(.70,.692,.62)*k + vec3(.25,.32,.52)*b;
    vec3 probe = textureCube(room, r, 1.18-.71*gloss).rgb;
    vec3 reflection = probe * (.68 + .52*gloss) * mix(vec3(1.), vInk, metal*.87);
    vec3 col = mix(lit*vInk, reflection, metal);
    float soft = pow(max(0., dot(r, key)), 22.);
    float sharp = pow(max(0., dot(r, rim)), 49.);
    col += gloss * (vec3(.6,.65,.74)*soft + vec3(.66,.8,1.)*sharp);
    col += (.08 + fresnel * .39) * gloss * (probe + vec3(.08,.16,.26));
    vec3 d = hitPos - vWorld;
    col += hitColor * (.28 + gloss*.48) / (1.0 + dot(d,d)*.53);
    col *= .67 + .33 * smoothstep(-.05, .41, vWorld.y);
    gl_FragColor = vec4(col, 1.);
  }
`

export function solids(uniforms) {
  return new ShaderMaterial({uniforms, vertexShader: litVertex, fragmentShader: litFragment})
}

export function sharedUniforms(signals) {
  return {
    room: {value: studio()}, signal: {value: signals.values},
    hitPos: {value: new Vector3()}, hitColor: {value: new Vector3()},
    time: {value: 0}, softer: {value: 0}
  }
}

export class Flares {
  constructor() {
    this.points = []
  }
  add(position, radius, color, channel = 0, power = .28, aspect = 1) {
    this.points.push({position, radius, color, channel, power, aspect})
  }
  build(uniforms, scene) {
    const p = [], uv = [], ink = [], values = [], ix = []
    // An octagon circumscribing the luminous disc removes the empty corners
    // of large billboards when the camera is centimetres from a bumper.
    const d = Math.SQRT2 - 1
    const octagon = [[-1,-d],[-d,-1],[d,-1],[1,-d],[1,d],[d,1],[-d,1],[-1,d]]
    for (const {position, radius, color, channel, power, aspect} of this.points) {
      const base = p.length / 3
      for (const [x, y] of octagon) {
        p.push(...position)
        uv.push(x, y)
        ink.push(...rgb(color))
        values.push(radius, channel, power, aspect)
      }
      for (let i = 1; i < 7; i++) ix.push(base,base + i,base + i + 1)
    }
    const g = new BufferGeometry()
    for (const [key, list, width] of [['position', p, 3], ['uv', uv, 2], ['ink', ink, 3], ['params', values, 4]]) {
      g.setAttribute(key, new Float32BufferAttribute(list, width))
    }
    g.setIndex(ix)
    const mat = new ShaderMaterial({
      uniforms, transparent: true, blending: AdditiveBlending, depthWrite: false,
      vertexShader: `
        uniform float signal[64];
        uniform float softer;
        attribute vec3 ink;
        attribute vec4 params;
        varying vec2 coord;
        varying vec3 energy;
        void main() {
          vec4 p = modelViewMatrix*vec4(position, 1.);
          float strength = signal[int(params.y+.5)] * params.z *
            (1.-.53*softer) * smoothstep(.35,2.,-p.z);
          if (strength < .0019) {
            gl_Position=vec4(2.,2.,2.,1.);
            return;
          }
          // At this radius even the brightest channel contributes less than
          // half a display value. Keep the falloff of every retained pixel.
          energy = ink * strength;
          coord = uv * (1.-pow(.00186 / strength,1./3.));
          p.xy += coord * params.x * vec2(1.,params.w);
          p.z += min(.3,params.x*.25);
          gl_Position = projectionMatrix*p;
        }`,
      fragmentShader: `
        varying vec2 coord;
        varying vec3 energy;
        void main() {
          float d = max(0.,1.-length(coord));
          gl_FragColor = vec4(energy*d*d*d,1.);
        }`
    })
    const mesh = new Mesh(g, mat)
    mesh.renderOrder = 3
    scene.add(mesh)
    return mesh
  }
}
