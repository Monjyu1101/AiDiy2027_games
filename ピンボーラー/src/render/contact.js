import {BAT} from '../sim/table.js'

// A full cubemap costs six extra scene passes per frame. In a flipper
// close-up most of the reflection is the sky, the glass and the rubber
// facing the ball. Trace those surfaces directly from the chrome pixels.
export const contactFragment = `
  uniform samplerCube room;
  uniform sampler2D printMap, stars;
  uniform vec3 bats[2];
  uniform float opacity;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  const float len = ${BAT.length};
  const float wide = ${BAT.base};
  const float tip = ${BAT.tip};
  float nose(vec2 o, vec2 r, float radius) {
    float h = dot(r,o);
    float rr = max(dot(r,r),.00001);
    float d = h*h - rr*(dot(o,o)-radius*radius);
    if (d<=0. || h>0.) return 80.;
    return (-h-sqrt(d))/rr;
  }
  // The two end caps and their common outer tangents use the same
  // dimensions as the physics body. Only an entering ray can see a side.
  float rubber(vec2 o, vec2 r, vec3 bat) {
    vec2 axis = vec2(cos(bat.y), sin(bat.y));
    vec2 side = vec2(axis.y,-axis.x);
    vec2 d = o-bat.xz;
    vec2 x = vec2(dot(d,axis),dot(d,side));
    vec2 v = vec2(dot(r,axis),dot(r,side));
    float t = min(nose(x,v,wide), nose(x-vec2(len,0.),v,tip));
    const float s = (wide-tip)/len;
    for (int i=0;i<2;i++) {
      vec2 n = vec2(s, (i==0?1.:-1.)*sqrt(1.-s*s));
      float den = dot(n,v);
      if (den>-.0001) continue;
      float hit = (wide-dot(x,n))/den;
      float a = x.x + v.x*hit;
      if (hit>=0. && a>wide*s && a<len+tip*s) t=min(t,hit);
    }
    return t;
  }
  void main(){
    vec3 n=normalize(vNormalW);
    vec3 v=normalize(cameraPosition-vWorld);
    vec3 r=reflect(-v,n);
    float f=1.-clamp(dot(n,v),0.,1.);
    vec3 studio=textureCube(room,r,1.26).rgb;
    vec2 coord=vec2(fract(.5-atan(r.z,r.x+.000001)*.159155-.0923),.5+asin(clamp(r.y,-1.,1.))*.31831);
    vec3 sky=texture2D(stars,coord,1.2).rgb;
    sky=mix(vec3(.08,.175,.36),sky,smoothstep(.0,.048,min(coord.x,1.-coord.x))*(1.-smoothstep(.84,1.,r.y)));
    vec3 col = sky*.79 + studio*.48;
    float k=pow(max(0.,dot(r,normalize(vec3(-.6,.71,.48)))),22.);
    col += vec3(.88,.92,1.)*k;
    col += vec3(.15,.22,.29)*smoothstep(.1,1.,r.y);
    // Coloured horizon of the cabinet, then the printed deck.
    col=mix(col,studio*1.17,1.-smoothstep(.07,.31,r.y));
    float tFloor = vWorld.y / max(.001,-r.y);
    vec2 p=vWorld.xz + r.xz*tFloor;
    vec3 floorCol=texture2D(printMap,vec2((p.x+11.)/24.,(19.25-p.y)/39.)).rgb;
    col=mix(col, floorCol*.85+studio*.26,smoothstep(.013,.25,-r.y));
    float a=rubber(vWorld.xz,r.xz,bats[0]);
    float b=rubber(vWorld.xz,r.xz,bats[1]);
    float t=min(a,b);
    float y=vWorld.y+t*r.y;
    if (t>=0. && t<14. && y>.115 && y<.954) {
      vec3 paint = a<b ? vec3(.035,.29,.91) : vec3(.94,.146,.032);
      vec3 bulb = a<b ? vec3(.21,.89,1.) : vec3(1.,.65,.12);
      vec3 band = mix(paint*.84,vec3(.09,.16,.25),smoothstep(.14,.2,abs(y-.45))*.39);
      band = mix(band,bulb,1.-smoothstep(.022,.068,abs(y-.45)));
      band = mix(band,vec3(.98,.95,.87),smoothstep(.716,.82,y));
      band = mix(band,vec3(.14,.23,.35),1.-smoothstep(.17,.245,y));
      col=mix(col,band+studio*.19,1.-smoothstep(4.,13.,t));
    }
    col*=.47+.53*smoothstep(.05,.3,vWorld.y);
    col+=vec3(.52,.87,1.)*(f*f*.46+pow(f,4.));
    gl_FragColor=vec4(col,opacity);
  }
`
