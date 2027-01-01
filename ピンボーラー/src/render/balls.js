import {CubeCamera, LinearMipmapLinearFilter, Mesh, ShaderMaterial, SphereGeometry, Vector3, WebGLCubeRenderTarget} from '../three.js'
import {R} from '../sim/table.js'
import {smooth} from '../math.js'
import {rgb} from './assets.js'
import {contactFragment} from './contact.js'

const vertex = `
  varying vec3 vNormalW;
  varying vec3 vWorld;
  void main(){
    vec4 p = modelMatrix *vec4(position,1.);
    vNormalW = mat3(modelMatrix) * normal;
    vWorld = p.xyz;
    gl_Position = projectionMatrix * viewMatrix * p;
  }
`
const fragment = `
  uniform samplerCube room;
  uniform sampler2D printMap;
  uniform vec3 edge;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main(){
    vec3 n=normalize(vNormalW);
    vec3 v=normalize(cameraPosition-vWorld);
    vec3 r=reflect(-v,n);
    vec3 col=textureCube(room,r).rgb;
    if (r.y < -.04) {
      vec3 p = vWorld - r * vWorld.y/r.y;
      vec2 uv=vec2((p.x+11.)/24.,(19.25-p.z)/39.);
      vec3 floorCol=texture2D(printMap,uv).rgb;
      col=mix(col, floorCol, .36);
    }
    float rim=pow(max(0.,1.-dot(v,n)),2.);
    float stripe=smoothstep(.88,.999,dot(r,normalize(vec3(-.68,.66,.36))));
    col=col*vec3(1.2,1.24,1.27)+vec3(.02,.031,.065);
    col+=stripe*.68;
    col+=max(0., 1.-abs(r.y-.15)*22.)*edge;
    col+=rim*(vec3(.42)+edge*1.04);
    gl_FragColor=vec4(col,1.);
  }
`

const closeFragment = `
  uniform samplerCube room, sceneMap;
  uniform vec3 edge;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main(){
    vec3 n=normalize(vNormalW);
    vec3 v=normalize(cameraPosition-vWorld);
    vec3 r=reflect(-v,n);
    vec3 studio=textureCube(room,r,.54).rgb;
    vec3 reflection=textureCube(sceneMap,r,.45).rgb;
    float fresnel=pow(clamp(1.-dot(v,n),0.,1.),3.);
    vec3 local=reflection*vec3(.93,.953,.985);
    float key=pow(max(.0,dot(r,normalize(vec3(-.68,.66,.36)))),28.);
    vec3 panel=smoothstep(vec3(.67),vec3(.98),studio);
    vec3 col=local*.96 + studio*.19 + panel*.18;
    col+=vec3(.44,.45,.47)*key;
    col+=fresnel*(edge*.47+vec3(.28,.32,.38));
    col+=max(0.,1.-abs(r.y-.15)*48.)*edge*.19;
    col*=.22+.78*smoothstep(.003,.16,vWorld.y);
    gl_FragColor=vec4(col,1.);
  }
`

// A single reusable local reflection map for still photographs. Other
// balls use their normal materials so there is no recursive feedback.
class Portrait {
  constructor(room) {
    const target = new WebGLCubeRenderTarget(512,{
      generateMipmaps:true, minFilter:LinearMipmapLinearFilter
    })
    this.camera = new CubeCamera(.09,470,target)
    this.geometry = new SphereGeometry(R,112,80)
    this.material = new ShaderMaterial({
      uniforms:{room,sceneMap:{value:target.texture},edge:{value:new Vector3()}},
      vertexShader:vertex, fragmentShader:closeFragment
    })
  }

  use(view,pose,mesh) {
    if (this.last!==pose) {
      const {effects,deck} = view
      const skip = [mesh,effects.lights,effects.glow]
      const state = skip.map(obj=>obj.visible)
      const gloss = deck.uniforms.gloss.value
      try {
        for (const obj of skip) obj.visible = false
        deck.uniforms.gloss.value = 0
        this.camera.position.copy(mesh.position)
        this.camera.update(view.renderer,view.scene)
        this.last = pose
      } finally {
        skip.forEach((obj,i)=>{ obj.visible=state[i] })
        deck.uniforms.gloss.value = gloss
        view.renderer.setRenderTarget(null)
      }
    }
    this.material.uniforms.edge.value.copy(mesh.material.uniforms.edge.value)
    mesh.geometry = this.geometry
    mesh.material = this.material
  }
}

export class Balls {
  constructor({scene, deck, uniforms, venue}) {
    this.sphere = new SphereGeometry(R, 36, 24)
    this.contact = new ShaderMaterial({
      uniforms: {room:uniforms.room, printMap:deck.uniforms.printMap, stars:venue.stars,
        bats:deck.uniforms.bats, opacity:{value:1}},
      vertexShader:vertex, fragmentShader:contactFragment, transparent:true
    })
    this.items = Array.from({length: 3}, () => {
      const mat = new ShaderMaterial({
        uniforms: {...uniforms, printMap: {value: deck.map}, edge: {value: new Vector3()}},
        vertexShader: vertex, fragmentShader: fragment
      })
      const mesh = new Mesh(this.sphere, mat)
      scene.add(mesh)
      return mesh
    })
    this.standard = this.items.map(mesh=>mesh.material)
  }

  update(m, table, camera, prime = false) {
    this.items.forEach((mesh, i) => {
      mesh.material = this.standard[i]
      mesh.geometry = this.sphere
      const ball = m.balls[i]
      // During the flipper approach the eye lifts directly above the
      // contact patch. Reveal the real sphere as it enters the bottom of
      // the frame. The eye is inside it on wires and during ordinary rolls.
      const aboard = ball && !table && m.focus === ball.id
      const alpha = aboard ? smooth(1.41,2.09,camera.position.y-ball.y) : 1
      mesh.visible = !!ball && alpha > 0
      if (!mesh.visible) return
      if (aboard || (prime && i === 0)) {
        this.contact.uniforms.opacity.value = alpha
        mesh.material = this.contact
      } else {
        mesh.material.uniforms.edge.value.fromArray(rgb(ball.id === m.focus ? 0x85fcff : 0xffc435))
      }
      mesh.position.set(ball.x, ball.y, ball.z)
      mesh.rotation.set(ball.rollX, 0, ball.rollZ)
    })
  }

  closeup(view,pose) {
    this.probe ??= new Portrait(view.uniforms.room)
    this.probe.use(view,pose,this.items[pose.ball])
  }
}
