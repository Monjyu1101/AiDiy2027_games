// Combat one-shots, rendered offline. No oscillator sweeps for projectiles.
// Model the initial pressure change separately from the turbulent wake,
// the vibrating airframe and the loose pieces that strike it afterwards.
import {TAU} from '../../src/math.js'
import {variants} from '../../src/audio/effects.js'
const {sin,cos,exp,sqrt}=Math

function layers({add,band,random,noise,rate}) {
  // A short bipolar pulse. Soften both edges to keep the leading crack
  // distinct even after resampling the bank to the device sample rate.
  function pulse(at,length,gain,side=0) {
    add(at,length,t=>(1-2*t/length)*Math.min(1,t*16000,(length-t)*10800),gain,side)
  }
  // Excite a moving band of noise. Its centre and width change together,
  // giving the turbulent wake motion without a sustained musical note.
  function rush(at,sec,high,low,q,attack,decay,gain,side=0) {
    let a=0,b=0
    add(at,sec,t=>{
      const w=TAU*(low+(high-low)*exp(-t*4/sec))/rate
      const r=exp(-w/(2*q))
      const z=noise()*sin(w)*sqrt(1-r*r)+2*r*cos(w)*a-r*r*b
      b=a
      a=z
      return z*Math.min(1,t/attack,(sec-t)*10/sec)*exp(-decay*t)
    },gain,side)
  }
  // Damped, inharmonic bending modes of a struck panel. Point of contact
  // determines which modes ring. Higher modes lose energy more rapidly.
  function panel(at,base,aspect,life,gain) {
    const x=.17+random()*.59,y=.18+random()*.62
    for(let m=1;m<=11;m++)for(let n=1;n<=8;n++) {
      const f=base*(m*m+aspect*n*n)*(1+noise()*.037)
      if(f>7800)continue
      const contact=sin(Math.PI*x*m)*sin(Math.PI*y*n)
      const amp=gain*contact*(.49+.51*random())/sqrt(1+f/330)
      const damping=(3.6+random()*4+f*.0014)/life
      const sec=6/damping
      add(at+.0014*random(),sec,t=>sin(TAU*f*t)*exp(-t*damping)*Math.min(1,t*1600,(sec-t)*140),
        amp,noise()*.48)
    }
  }
  // A cluster of small, irregular impacts, with the last few bits of
  // debris arriving farther apart and farther from the point of contact.
  function fragments(at,span,count,gain) {
    for(let j=0;j<count;j++) {
      const f=(j+random())/count,t=at+span*f*f,side=noise()*(.17+.68*f)
      const amp=gain*(.47+.53*random())*exp(-1.88*f*f)
      const centre=1080+random()*4440
      band(t,.023,1260,10500,amp,.00036,215,side,.11)
      rush(t,.062,centre,centre*.81,11,.00071,76,amp*.83,side)
      if(j%3===0)pulse(t+.0018,.0013+.003*random(),amp*.59,side)
    }
  }
  return {pulse,rush,panel,fragments}
}

export function gunStop(fx) {
  const {band,taps}=fx,{pulse,rush,panel,fragments}=layers(fx)
  // The short travel of the mechanism ends in a firm second contact.
  // Keep the resonance short so it cannot be mistaken for another hit.
  pulse(.0013,.0026,.63)
  band(.001,.039,1285,9910,.83,.0006,106,0,.22)
  band(.002,.093,195,2240,.88,.0015,55)
  panel(.001,89,1.49,.16,.16)
  band(.007,.093,636,6310,.45,.024,16,0,.28)
  fragments(.009,.043,5,.31)
  pulse(.057,.0041,.89)
  band(.057,.056,1460,11730,.88,.00057,108)
  band(.058,.127,123,2240,1.03,.001,44)
  rush(.058,.121,417,229,1.81,.004,42,.64)
  panel(.058,73,1.82,.21,.17)
  band(.079,.042,1220,8910,.38,.001,91)
  taps([[.0047,.24,1,.66],[.0091,.25,0,.71],[.019,.12,1,.48],[.024,.13,0,.42]])
}

export function buildCombat(make) {
  // One report per simulated round. The first front, venting propellant
  // and short diffuse tail overlap differently as the gun closes in.
  for(let i=0;i<variants.report;i++)make('report'+i,.69,fx=>{
    const {band,taps,random}=fx,{pulse,rush}=layers(fx)
    const scale=[1,.88,1.13,.96][i]
    pulse(.0012,.003*scale,.79)
    pulse(.0036,.0092*scale,1.01)
    pulse(.017,.008*scale,.36)
    band(.001,.065,1530,12140,.82,.0008,92,0,.14)
    band(.002,.145,370,4520,1.12,.0018,34,0,.26)
    band(.005,.21,58,627,1.04,.0034,23,0,.26)
    rush(.004,.134,276/scale,138/scale,1.56,.004,27,.97)
    rush(.009,.19,142/scale,78/scale,1.15,.007,17,.91)
    band(.018,.22,69,258,.8,.013,16)
    for(let j=0;j<4;j++) {
      const t=.021+.011*j+.005*random()
      band(t,.071,326,3190,.59-.088*j,.001,67,(j%2?1:-1)*.18,.22)
    }
    band(.047,.44,88,879,.59,.022,10.2,0,.85)
    band(.072,.57,236,2430,.34,.042,8.18,0,.89)
    taps([[.012,.21,0,.66],[.017,.17,1,.61],[.048,.16,1,.31],[.06,.2,0,.36],
      [.118,.093,0,.26],[.137,.084,1,.27],[.227,.063,1,.12],[.243,.051,0,.16]])
  },.95)

  for(let i=0;i<variants.snap;i++)make('snap'+i,.42,fx=>{
    const {band,taps}=fx,{pulse,rush}=layers(fx)
    const d=[.0026,.0019,.0032][i]
    // A projectile's bow and tail shocks are followed by a thin hiss.
    band(0,.112,1360,10370,.62,.018,34)
    pulse(.017,d,1.12)
    pulse(.022+d,.0016,.54)
    band(.017,.034,1980,13260,.81,.00038,152,0,.17)
    band(.018,.058,337,3708,.72,.0009,85)
    band(.024,.104,114,517,.49,.004,39)
    rush(.002,.15,5820-i*590,1940,3,.014,22,.81)
    rush(.009,.16,2940+i*270,1220,5+i,.024,23,.73)
    rush(.023,.15,1200+i*210,245,2,.013,21,.65)
    band(.021,.26,1240,10170,.7,.013,18,0,.75)
    band(.038,.32,197,1910,.57,.019,14,0,.82)
    taps([[.009,.11,0,.67],[.014,.12,1,.52],[.046,.085,1,.39],[.063,.057,0,.32]])
  },.92)

  for(let i=0;i<variants.wake;i++)make('wake'+i,.48,fx=>{
    const {band,taps}=fx,{pulse,rush}=layers(fx)
    // More distant passes have a softer front and a longer air trail.
    const t=[.038,.025,.051][i],w=[1,.76,1.24][i]
    band(0,.18,817,10130,.77,t,17,0,.48)
    pulse(t,.0048,.61)
    band(t,.051,452,4200,.67,.001,71)
    band(t,.124,95,722,.69,.003,26)
    rush(.005,.2*w,4610,1520,2.8,t,16,.78)
    rush(t-.01,.19*w,2460,831,4.2,t*.82,13,.87)
    rush(t,.211,1110,257,1.89,.021,13,.71)
    band(t,.26,687,6780,.59,.021,16,0,.67)
    band(t+.03,.36,116,1410,.61,.025,12,0,.83)
    taps([[.013,.17,1,.58],[.024,.16,0,.42],[.067,.11,1,.33],[.105,.083,0,.27]])
  },.89)

  for(let i=0;i<variants.hull;i++)make('hull'+i,.89,fx=>{
    const {band,taps}=fx,{pulse,rush,panel,fragments}=layers(fx)
    const base=[40,68,26,53,34][i],dent=[.018,.039,.012,.025,.047][i]
    const shell=[1.04,.65,1.28,.81,1.13][i],steel=[.91,1.21,.58,1.14,.86][i]
    pulse(.0012,.003,.94)
    pulse(.003,.0087,1.13)
    band(.001,.066,1640,13900,1.05*steel,.00044,74,0,.25)
    band(.002,.127,328,5370,1.05,.0009,41,0,.32)
    band(.003,.156,76,820,1.21,.002,24)
    panel(.002,base,1.53+i*.11,.48*steel,.34*steel)
    panel(.009,base*.47,2.17,.52*shell,.157*shell)
    rush(.006,.212,186,83,1.64,.005,17,.92*shell)
    band(.014,.41,38,283,1.09*shell,.012,10.5)
    // Rivets tearing free and a second, duller impact inside the skin.
    fragments(.008,.098*shell,11,.56*steel)
    pulse(dent,.0046,.56)
    band(dent,.085,468,6110,.78,.001,44)
    band(dent,.17,83,1320,.82,.002,28)
    panel(dent,.71*base,1.81,.32,.115)
    fragments(.059,.32*steel,6+i,.29*steel)
    band(.06,.56,81,520,.36,.016,8.4,0,.67)
    taps([[.0031,.24,0,.76],[.0064,.23,1,.68],[.013,.28,1,.56],[.019,.24,0,.51],
      [.041,.18,1,.28],[.058,.13,0,.31],[.092,.089,0,.21],[.103,.097,1,.19]])
  },.96)

  for(let i=0;i<variants.impact;i++)make('impact'+i,.49,fx=>{
    const {band,taps}=fx,{pulse,rush,panel,fragments}=layers(fx)
    // The target is heard from outside. A short split, metal spray and
    // an exposed ring leave room for the next hit during sustained fire.
    const base=[114,87,128,97][i]
    pulse(.001,.0025,.93)
    pulse(.006,.0049,.71)
    band(.001,.052,1700,13700,.86,.00048,103,0,.27)
    band(.002,.11,496,6220,1.14,.001,52)
    panel(.0016,base,1.67,.37,.43)
    band(.005,.133,173,1040,.87,.003,31)
    rush(.006,.192,391,186,2,.006,26,.56)
    band(.007,.25,58,291,.69,.009,18)
    fragments(.007,.106,13,.72)
    fragments(.093,.12,6,.17)
    taps([[.009,.18,1,.74],[.017,.22,0,.59],[.043,.12,1,.37],[.068,.13,0,.35]])
  },.93)

  make('ignition',1.71,fx=>{
    const {band,taps,random}=fx,{pulse,rush}=layers(fx)
    pulse(.002,.014,1.08)
    band(.002,.23,167,4642,1.29,.0018,23)
    band(.006,.36,51,437,1.14,.006,12)
    rush(.009,.33,221,81,1.7,.009,12,.81)
    const swell=t=>.84+.17*sin(122*t)+.08*sin(53*t)+.055*sin(351*t)
    band(.041,1.59,52,419,1.07,.084,3.4,0,.54,swell)
    band(.052,1.45,318,2470,.82,.087,3.11,0,.72,swell)
    band(.088,1.26,1526,7930,.47,.127,3.52,0,.83,swell)
    for(let i=0;i<18;i++){
      const t=.055+random()**2*.68
      band(t,.139,142,2190,exp(-3.5*t)*.52,.01,34)
    }
    taps([[.073,.27,0,.35],[.115,.22,1,.31],[.216,.15,1,.2],[.264,.17,0,.18]])
  },.95)

  make('missilePass',1.06,fx=>{
    const {band,taps}=fx,{pulse,rush}=layers(fx)
    band(0,.61,152,2900,.75,.182,5.2,0,.72)
    band(.028,.57,1180,11170,.66,.165,5.5)
    rush(.12,.38,2390,321,2.2,.072,8,.83)
    pulse(.174,.011,.95)
    band(.172,.169,385,8130,.76,.003,28)
    band(.169,.56,62,675,1.02,.023,9)
    rush(.171,.54,242,69,1.61,.018,9,.93)
    band(.189,.83,167,2870,.73,.054,5.1,0,.94)
    taps([[.037,.23,0,.51],[.051,.21,1,.37],[.118,.16,0,.33],[.149,.12,1,.28]])
  })

  make('warhead',2.54,fx=>{
    const {band,taps,random,noise}=fx,{pulse,rush,panel,fragments}=layers(fx)
    pulse(.001,.0058,1.24)
    pulse(.007,.014,1.17)
    band(.001,.133,512,13510,1.37,.001,39,0,.54)
    band(.004,.254,111,1433,1.47,.003,17)
    panel(.004,29,1.53,.67,.32)
    panel(.027,58,1.87,.46,.23)
    rush(.01,.51,143,48,1.76,.012,10,1.32)
    band(.018,.71,41,319,1.36,.017,6.5)
    band(.041,1.14,93,1777,1.04,.062,4.91,0,.89)
    band(.059,2.29,28,179,1.19,.074,2.95,0,.78)
    fragments(.018,.223,24,.81)
    for(let j=0;j<8;j++){
      const t=.088+random()**2*.65
      band(t,.35,86,1632,.8*exp(-t*3),.005,11,noise()*.81,.23)
    }
    fragments(.23,.81,22,.32)
    taps([[.008,.24,0,.56],[.013,.27,1,.42],[.044,.31,0,.46],[.059,.33,1,.42],
      [.122,.23,1,.24],[.158,.19,0,.23],[.312,.18,0,.17],[.367,.15,1,.13]])
  },.97)

  make('earth',.55,fx=>{
    const {band,random,noise}=fx,{pulse,rush}=layers(fx)
    pulse(.001,.006,.78)
    band(.001,.11,405,5980,.76,.001,42)
    band(.003,.24,87,831,1.14,.002,18)
    rush(.004,.144,298,131,1.2,.004,26,.97)
    band(.019,.48,52,331,.64,.022,9)
    // Grit scattered across a hard surface has no metallic ring.
    for(let i=0;i<38;i++) {
      const t=.008+random()**2*.245
      band(t,.044,313,2370+random()*3840,.42*exp(-t*11),.0006,97,noise()*.8,.09)
    }
  })
  make('water',.84,fx=>{
    const {band,random,noise}=fx,{pulse,rush}=layers(fx)
    pulse(.001,.008,.44)
    band(.001,.137,97,822,.87,.002,32)
    rush(.005,.23,890,211,1.6,.006,19,.68)
    band(.009,.42,615,10240,.58,.018,11)
    band(.042,.73,1143,11690,.32,.062,7,0,.89)
    for(let i=0;i<92;i++){
      const at=.017+random()**1.5*.52,hz=490+3930*random()**2
      rush(at,.042,hz,hz*1.42,10,.001,89,.51*exp(-at*4.7),noise()*.83)
    }
  })
}
