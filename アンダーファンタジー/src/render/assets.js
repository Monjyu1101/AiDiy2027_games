import * as T from '../three.js'
export const url = name => new URL('../../assets/images/'+name+'.png',import.meta.url).href

export class Gallery {
  constructor() {
    this.images=new Map()
    this.maps=new Map()
  }
  image(name) {
    if(!this.images.has(name)) {
      const im=new Image()
      im.src=url(name)
      this.images.set(name,im)
    }
    return this.images.get(name)
  }
  async load(...names) {
    await Promise.all(names.map(k=>this.image(k).decode()))
  }
  texture(name) {
    if(!this.maps.has(name)) {
      const t=new T.Texture(this.image(name))
      t.wrapS=T.MirroredRepeatWrapping
      t.wrapT=T.ClampToEdgeWrapping
      t.needsUpdate=true
      this.maps.set(name,t)
    }
    return this.maps.get(name)
  }
}

export function skybox(scene) {
  const uniforms={map:{value:null},crop:{value:new T.Vector4()},tint:{value:new T.Vector3(1,.92,.94)}}
  const m=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D map;
      uniform vec4 crop;
      uniform vec3 tint;
      void main(){
        vec2 uv=crop.xy+vUv*crop.zw;
        vec3 col=texture2D(map,uv).rgb;
        float mist=1.-smoothstep(.04,.82,vUv.y);
        col=mix(col,tint,.045+mist*.18);
        gl_FragColor=vec4(col,1.);
      }`
  })
  const bg=new T.Mesh(new T.PlaneGeometry(2,2),m)
  bg.renderOrder=-100
  bg.frustumCulled=false
  scene.add(bg)
  return (texture,cx,cy,w,h)=>{
    uniforms.map.value=texture
    const sx=w/10.4*texture.image.height/texture.image.width
    const sy=Math.min(1,h/10.4)
    uniforms.crop.value.set(.48+cx*.007-sx*.5,Math.max(0,Math.min(1-sy,.99-sy+cy*.008)),sx,sy)
  }
}
