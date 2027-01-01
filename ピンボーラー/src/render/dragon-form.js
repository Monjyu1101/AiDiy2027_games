import {Float32BufferAttribute, Vector3} from '../three.js'
import {clamp, mix, smooth, TAU} from '../math.js'
import {Batch, finish} from './batch.js'

// Rest pose faces +Z. The jaw and four limbs are rigid pieces. Each vertex on
// the long body instead spans the two nearest moving frames along the spine.
export const LINKS = 36, PITCH = 1.45, SPINE = 6
const flanks = [-1, 1]
const ink = finish(0x050925, .08, .14)
const blue = finish(0x1754eb, .46, .67)
const cobalt = finish(0x10268e, .42, .61)
const teal = finish(0x006ae1, .4, .58)
const flame = finish(0x04c8ff, .33, .67, .49)
const ice = finish(0x99feff, .1, .44, .73)
const gold = finish(0xffad19, .76, .63, .25)
const sun = finish(0xffda50, .47, .6, .39)
const ivory = finish(0xfdfee8, .12, .4)
const frost = finish(0xc2eaff, .26, .51)
const silver = finish(0x7da2dc, .4, .62)
const blood = finish(0x690c35, .05, .36)
const tongue = finish(0xee3c44, .21, .45)
const orange = finish(0xff5411, .26, .52, 1)
const yellow = finish(0xffe051, .15, .6, 1.41)
const axisY = new Vector3(0, 1, 0)

class Sculpture extends Batch {
  constructor() {
    super()
    this.joint = 0
    this.bind = []
  }

  vertex(p, n, coat) {
    const id = this.joint >= 0 ? this.joint : SPINE + clamp(-p.z / PITCH, 0, LINKS - .0001)
    this.bind.push(id)
    super.vertex(p, n, coat)
  }

  // Loft a varying, oval cross-section along a centreline. Carry the frame
  // through the curve so pointed horns and whiskers do not twist at a bend.
  sweep(path, coat, count = 8, axis = [1, 0, 0]) {
    const centers = path.map(([x,y,z]) => new Vector3(x,y,z))
    const u = new Vector3(...axis), v = new Vector3(), t = new Vector3()
    const rings = []
    const start = this.bind.length
    for (let i = 0; i < path.length; i++) {
      const [, , , a, b = a] = path[i]
      t.subVectors(centers[Math.min(centers.length - 1,i + 1)],centers[Math.max(0,i - 1)]).normalize()
      if (Math.abs(t.dot(u)) > .98) u.copy(Math.abs(t.y) > .95 ? new Vector3(0,0,1) : axisY)
      v.crossVectors(t,u).normalize()
      u.crossVectors(v,t).normalize()
      const ring = []
      for (let j = 0; j < count; j++) {
        const phi = j / count * TAU
        ring.push(centers[i].clone().addScaledVector(u,a * Math.cos(phi)).addScaledVector(v,b * Math.sin(phi)))
      }
      rings.push(ring)
    }
    const n = new Vector3()
    for (let i = 0; i < path.length; i++) {
      const ring = rings[i]
      for (let j = 0; j < count; j++) {
        const k = (j + 1) % count
        u.subVectors(ring[k], ring[(j + count - 1) % count])
        v.subVectors(rings[Math.min(rings.length - 1,i + 1)][j],rings[Math.max(i - 1,0)][j])
        n.crossVectors(u,v).normalize()
        this.vertex(ring[j],n,Array.isArray(coat) ? coat[i] : coat)
        if (i) {
          const x = start + i * count + j, y = x - j + k
          this.index.push(x - count,y - count,x,x,y - count,y)
        }
      }
    }
  }

  build(material, scene) {
    const mesh = super.build(material, scene)
    mesh.geometry.setAttribute('link',new Float32BufferAttribute(this.bind,1))
    mesh.frustumCulled = false
    return mesh
  }
}

// Mirroring centreline coordinates rather than meshes keeps face winding and
// tangent frames consistent on either side of the animal.
function half(form, side) {
  return (path, coat, count, axis) => form.sweep(
    path.map(([x,...rest]) => [x * side,...rest]),coat,count,axis)
}

function skull(b) {
  b.sweep([[0,.08,-2,.38,.4],[0,.07,-1.29,1.34,1.2],[0,.12,-.54,1.53,1.38],
    [0,.14,.38,1.44,1.31],[0,.1,1.11,1.14,.89],[0,-.04,1.75,.78,.47],
    [0,-.17,2.32,.26,.21]], [ink,cobalt,blue,blue,cobalt,teal,ink],16)

  // Long squared muzzle, contrasting lip line, nasal bridge and chin.
  b.sweep([[0,-.23,.24,1.2,.53],[0,-.27,1.24,1.15,.5],[0,-.31,2,.93,.347],
    [0,-.265,2.77,1.04,.42],[0,-.182,3.17,.84,.38],[0,-.246,3.39,.4,.215],
    [0,-.34,3.421,.01,.01]], [silver,ivory,frost,ivory,ivory,frost,silver],14)
  b.sweep([[0,-.51,.47,.32,.13],[0,-.63,1.34,1.01,.179],[0,-.66,2.5,.925,.111],
    [0,-.607,3.08,.74,.115],[0,-.46,3.33,.21,.12]],blood,12)
  b.sweep([[0,1.1,-1,.29,.17],[0,1.31,.21,.61,.29],[0,.98,1,.53,.24],
    [0,.52,1.61,.386,.27],[0,.12,2.27,.19,.24],[0,.131,2.893,.02,.014]],teal,10)
  for (const s of flanks) {
    const stripe = half(b,s)
    stripe([[.23,.182,2.94,.08,.075],[.49,.195,2.96,.224,.11],[.79,.05,3.03,.237,.132],
      [.846,-.17,3.184,.039,.031]],ink,8,[0,0,1])
    stripe([[.29,.23,2.86,.016],[.52,.307,2.86,.064],[.86,.139,2.97,.061],[.934,-.07,3.08,.01]],frost)
    // Recessed, slanting eyes with hot cores and a swept white brow.
    const pole = [0,1,0]
    stripe([[.412,.337,1.969,.07],[.68,.37,1.63,.329,.266],[1.145,.48,1.119,.486,.321],
      [1.42,.67,.65,.38,.275],[1.626,.83,.363,.062]],ink,10,pole)
    stripe([[.566,.275,1.975,.018],[.844,.314,1.689,.147,.101],[1.214,.461,1.389,.286,.178],
      [1.581,.7,.89,.208,.153],[1.681,.759,.677,.014]],orange,10,pole)
    stripe([[.767,.294,1.814,.028],[1.041,.36,1.623,.132,.092],[1.333,.526,1.398,.218,.098],
      [1.564,.641,1.11,.025]],yellow,9,pole)
    stripe([[1.269,.238,1.571,.007],[1.286,.438,1.599,.064],[1.246,.646,1.547,.007]],ink,7)
    stripe([[.394,.268,2.169,.037],[.701,.722,1.618,.332,.19],[1.12,1.087,1.16,.326,.297],
      [1.586,1.249,.576,.301,.226],[2.148,1.86,-.49,.022]],ivory,9,pole)
    stripe([[.584,.525,1.92,.011],[1.001,.93,1.635,.084],[1.495,1.154,1.086,.093],
      [1.929,1.467,.353,.015]],sun)
    stripe([[.71,.065,1.67,.081],[1.157,.043,1.531,.216,.271],[1.677,.129,.812,.27,.342],
      [2.48,.523,-.33,.018]],frost,9,pole)
    stripe([[.853,-.328,2.116,.051],[1.26,-.29,1.174,.181,.263],[1.66,-.055,.378,.222,.249],
      [2.471,-.18,-.691,.018]],ivory,9,pole)
    // Upper fangs and smaller teeth.
    for (let i = 0; i < 5; i++) {
      const z = 2.773 - .343 * i
      const x = .737 + i * .038
      const r = i === 0 ? .221 : .148
      const len = i === 0 ? .81 : .374 - i * .027
      stripe([[x,-.555,z,r],[x + .062,-.57 - len * .56,z + .033,r * .61],
        [x + .012,-.58 - len,z - .066,.009]],ivory,8)
    }
  }
  for (const s of flanks) {
    const stripe = half(b,s)
    for (let i = 0; i < 2; i++) {
      const x = .15 + i * .244
      stripe([[x,-.46,3.103,.167],[x,-.671,3.058,.131],[x,-.827,3.012,.017]],ivory,8)
    }
  }
}

function chin(b) {
  b.joint = 1
  b.sweep([[0,-.57,-.755,.51,.186],[0,-.852,.246,1.121,.504],[0,-1.01,1.169,1.094,.332],
    [0,-1.079,2.342,.824,.248],[0,-1.044,2.86,.647,.247],[0,-.994,3.076,.012,.011]],
    [ink,silver,frost,ivory,ivory,frost],12)
  b.sweep([[0,-.824,.091,.445,.083],[0,-.801,.928,1.009,.241],
    [0,-.86,2.14,.786,.147],[0,-.863,2.954,.18,.094]],blood,12)
  b.sweep([[0,-.722,.82,.499,.167],[0,-.735,1.619,.622,.138],
    [0,-.687,2.157,.627,.142],[0,-.766,2.74,.016,.017]],tongue,10)
  for (const side of flanks) {
    const stripe = half(b,side)
    for (let i = 0; i < 4; i++) {
      const z = 2.52 - i * .34
      const x = .651 + i * .074
      stripe([[x,-1,z,.14],[x + .064,-.817,z,.105],[x + .049,-.555,z + .074,.009]],ivory,7)
    }
    stripe([[.2,-1.171,2.704,.124],[.369,-1.486,2.491,.216],[.472,-1.783,1.912,.134],
      [.601,-1.801,1.249,.016]],frost)
    stripe([[.52,-.832,2.778,.032],[.754,-1.107,1.96,.128],[1.021,-1.071,.992,.157],
      [1.671,-1.643,-.549,.017]],teal)
  }
  b.sweep([[0,-1.219,2.912,.103],[0,-1.579,2.48,.32],[0,-1.987,2.15,.164],
    [0,-2.075,1.24,.02]],ice)
}

// Three families of swept shapes give the head a readable silhouette even
// when foreshortened to a small shape outside the table camera.
function crown(b) {
  for (const side of flanks) {
    const stroke = half(b,side)
    stroke([[.841,.923,.303,.344],[1.039,1.519,-.084,.394],[1.33,2.201,-.7,.32],
      [1.466,2.707,-1.73,.223],[1.455,2.999,-2.733,.125],[1.26,3.629,-3.625,.013]],
      [ink,gold,gold,sun,gold,sun],11)
    stroke([[1.386,2.129,-.881,.219],[1.251,2.543,-.744,.149],
      [.93,3.221,-.82,.013]],gold,9)
    stroke([[1.446,2.695,-1.7,.188],[1.879,3.083,-1.894,.121],
      [2.198,3.62,-2.319,.009]],sun,9)
    stroke([[1.196,1.899,-.396,.366],[1.257,2.049,-.517,.35]],sun,11)
    stroke([[1.064,1.604,-.17,.387],[1.119,1.716,-.255,.393]],ink,11)
    // Flaring whiskers rooted on each side of the snout.
    stroke([[.806,-.19,2.848,.096],[1.245,-.093,2.93,.117],
      [1.812,.211,2.852,.107],[2.389,.398,2.566,.09],[2.98,.369,2.266,.078],
      [3.476,.027,1.695,.071],[3.687,-.44,1.145,.065],[3.822,-.801,.53,.059],
      [4.069,-.996,-.499,.051],[4.542,-.827,-1.513,.033],[4.621,-.179,-2.426,.008]],
      [gold,sun,sun,sun,gold,gold,sun,gold,gold,sun,sun],7)
    stroke([[.852,-.334,2.699,.07],[1.484,-.661,2.451,.083],[2.116,-.803,2.083,.062],
      [2.514,-.721,1.419,.048],[3.182,-.31,.653,.009]],ice,6)
    // Fin-like ears and layered cheek armour.
    stroke([[1.044,.654,.284,.22],[1.713,.989,-.529,.374,.271],
      [2.011,1.211,-1.354,.262,.136],[2.753,1.64,-2.819,.011]],blue)
    stroke([[1.183,.349,.455,.1],[1.697,.573,-.234,.283,.112],[2.127,.811,-1.19,.115,.061],
      [2.488,1.267,-1.893,.008]],sun)
    for (let i = 0; i < 5; i++) {
      const phi = 1.04 - i * .47
      const x = Math.cos(phi), y = Math.sin(phi)
      const len = i % 2 === 0 ? 1.41 : 1.02
      stroke([[x * 1.071,y * 1.112,.721,.139],[x * 1.703,y * 1.4,-.022,.477,.38],
        [x * 1.861,y * 1.863,-.969,.392,.37],
        [x * (1.93 + .45 * len),y * 2.144 + .33,-1.612 * len,.212],
        [x * 2.641,y * 2.25 + .41,-2.427 * len,.011]],i % 2 ? blue : [silver,frost,ivory,frost,ice],8)
      const delta = i % 2 * .47
      stroke([[x * 1.31,y * 1.24,-.97,.33],
        [x * 2.019,y * 2.104,-1.584,.52,.44],
        [x * (2.29 + delta),y * 2.362 + .31,-2.628,.475,.327],
        [x * (2.223 + delta),y * 2.71 + .336,-3.073 * len,.218,.206],
        [x * (2.83 + delta),y * 2.862 + .508,-4.08 * len,.015]],
        i % 2 ? [cobalt,teal,flame,flame,ice] : [blue,teal,blue,flame,flame],8)
    }
  }
  b.sweep([[0,.76,.986,.028],[0,1.437,.659,.283],[0,1.901,-.116,.411],
    [0,2.239,-1.367,.364],[0,2.374,-2.691,.194],[0,2.92,-4.369,.021]],
    [blue,blue,teal,flame,flame,ice],10)
  b.sweep([[0,.762,1.588,.017],[0,1.351,.943,.154],[0,1.786,.172,.134],[0,2.095,-.473,.008]],sun)
}

// Forelegs fold back at the elbows, hind legs fold forward. The three claws
// close towards the thumb, with the tips following a hooked arc.
function claw(b, side, rear) {
  b.joint = 2 + (side > 0 ? 1 : 0) + (rear ? 2 : 0)
  const s = half(b,side)
  const elbow = rear ? 1.09 : -1.34
  const wrist = rear ? -.92 : 1.29
  s([[.732,.014,0,.39],[1.333,-.138,.109,.581],[1.974,-.649,.374 * elbow,.489],
    [2.41,-1.084,elbow,.406],[2.532,-1.176,elbow,.23]],[ink,blue,cobalt,blue,ink],9)
  s([[1.141,.064,0,.32],[1.779,.033,.294 * elbow,.42],[2.197,-.606,elbow,.331],
    [2.711,-.735,elbow - .93,.007]],frost,8)
  s([[2.304,-.968,elbow,.398],[2.705,-1.413,elbow * .51,.506],
    [2.889,-1.618,wrist * .55,.368],[2.946,-1.832,wrist,.321]],[ink,blue,teal,ink],9)
  s([[2.761,-1.545,wrist * .427,.461],[2.886,-1.672,wrist * .747,.434]],gold,10)
  s([[2.879,-1.662,wrist * .721,.394],[2.99,-1.841,wrist,.538],
    [3.013,-2.048,wrist + .531,.541],[2.931,-2.131,wrist + .622,.321]],frost,9)
  for (let i = -1; i <= 1; i++) {
    const x = 2.97 + i * .485, y = -2.238 - Math.abs(i) * .08
    const z = wrist + 1.006 - Math.abs(i) * .27
    s([[3 + .31 * i,-1.985,wrist + .382,.248],[x,-2.036,z,.294],
      [x + .066 * i,y,z + .275,.268],[x + .074 * i,y - .177,z + .411,.187]],blue,7)
    s([[x + .057 * i,y - .056,z + .301,.246],[x + .081 * i,y - .222,z + .511,.214],
      [x + .095 * i,y - .496,z + .571,.137],[x - .042,y - .826,z + .502,.081],
      [x - .146,y - .954,z + .322,.012]],[gold,sun,gold,gold,sun],8)
  }
  s([[2.642,-1.914,wrist,.29],[2.328,-2.216,wrist + .29,.252],
    [2.162,-2.391,wrist + .505,.173],[2.146,-2.553,wrist + .684,.105],
    [2.359,-2.912,wrist + .692,.011]],[blue,frost,gold,gold,sun],8)
}

const length = PITCH * LINKS
const radius = d => (1.13 + .43 * smooth(0,9,d)) * mix(1,.105,smooth(16,length,d))

// A shield-shaped scale spans an arc of the body. Lift its trailing edge over
// the next row and vary the normals across the centre ridge.
function scale(b, d, mid, width, color, belly = false) {
  const start = b.bind.length
  const columns = belly ? 7 : 5
  const p = new Vector3(), n = new Vector3()
  const stops = belly ? [-.61,-.04,.301,.499] : [-.621,-.003,.48,.645]
  for (let i = 0; i < stops.length; i++) {
    for (let j = 0; j < columns; j++) {
      const u = 2 * j / (columns - 1) - 1
      const q = belly ? .14 : .328
      const a = mid + u * width
      const v = clamp(d + PITCH * (stops[i] - q * u * u),0,length)
      const bevel = i === 3 ? -.057 : i === 2 ? .05 : 0
      const r = radius(v) * (1 + bevel + .054 * (1 - Math.abs(u)))
      const offset = a + u * (belly ? 0 : .18)
      p.set(Math.cos(a) * r,Math.sin(a) * r,-v)
      n.set(Math.cos(offset),Math.sin(offset),i === 3 ? -.67 : i === 0 ? .32 : .068).normalize()
      b.vertex(p,n,i === 3 ? ink : i === 2 && !belly ? color[1] : color[0])
      if (i && j) {
        const x = start + i * columns + j
        b.index.push(x - columns - 1,x - 1,x,x - columns - 1,x,x - columns)
      }
    }
  }
}

function spine(b) {
  b.joint = -1
  const body = []
  for (let i = 0; i <= LINKS; i++) {
    const d = PITCH * i
    body.push([0,0,-d,radius(d) * .96])
  }
  b.sweep(body,ink,16)
  for (let i = 0; i < LINKS; i++) {
    const d = (i + .5) * PITCH
    const r = radius(d)
    scale(b,d,-Math.PI / 2,1.01,[frost],true)
    for (let k = -3; k <= 3; k++) {
      const j = Math.abs(k)
      const colors = j === 3 ? [silver,gold] : j === 2 ? [blue,flame] :
        j === 1 ? [cobalt,teal] : [cobalt,blue]
      scale(b,d + (j % 2 ? .419 : 0),Math.PI * .5 + k * .623,.329,colors)
    }
    const l = r * (i % 2 === 0 ? 1 : .688)
    if (i + 2 < LINKS) {
      b.sweep([[0,r * .907,-d + .72,.227 * r],[0,r + l * .402,-d + .127,.257 * r],
        [0,r + l * .581,-d - .65,.191 * r],[0,r + l * .616,-d - 1.276,.113 * r],
        [0,r + l * .928,-d - 2,.013]],[ink,teal,flame,flame,ice],6)
    }
    for (const s of flanks) {
      if (i % 2 || i + 2 >= LINKS) continue
      half(b,s)([[r * .895,.08,-d + .61,r * .186],[r * 1.123,.23,-d - .053,r * .177],
        [r * 1.307,.393,-d - .803,r * .113],[r * 1.471,.729,-d - 1.851,.009]],
        [ink,gold,sun,ice],6,[0,1,0])
    }
  }
  for (let i = -2; i <= 2; i++) {
    const k = Math.abs(i), a = i * .64
    b.sweep([[0,0,-length + 5.5,.088],[a * .413,.337,-length + 4.7,.366],
      [a * .947,.61,-length + 3.245,.436,.313],[a * 1.078,.74,-length + 1.723 + k * .32,.245,.152],
      [a * .886,1.144,-length + k * .519,.016]],
      k === 1 ? [ink,gold,sun,flame,ice] : [cobalt,blue,teal,flame,ice],8)
  }
}

export function dragonForm(material, scene) {
  const model = new Sculpture()
  skull(model)
  crown(model)
  chin(model)
  for (const side of flanks) {
    claw(model,side,false)
    claw(model,side,true)
  }
  spine(model)
  return model.build(material,scene)
}
