import {TAU,sat,ease,clamp,mix,mod,stream} from '../math.js'
import {companion} from '../sim/battle.js'
import {beneath} from '../sim/motion.js'

function sparkle(ctx,x,y,r,c,a=0) {
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(a)
  ctx.fillStyle=c
  ctx.beginPath()
  ctx.moveTo(0,-r)
  for(let i=0;i<4;i++) {
    ctx.quadraticCurveTo(r*.11,-r*.106,r*(i%2?.98:.76),0)
    ctx.rotate(Math.PI/2)
  }
  ctx.fill()
  ctx.restore()
}
function glow(color,opacity) {
  const el=document.createElement('canvas')
  el.width=el.height=128
  const c=el.getContext('2d')
  const grad=c.createRadialGradient(64,64,0,64,64,64)
  for(const [r,k] of [[0,1],[.135,.88],[.322,.51],[.686,.12],[1,0]]) grad.addColorStop(r,'rgba('+color+','+k*opacity+')')
  c.fillStyle=grad
  c.fillRect(0,0,128,128)
  return el
}
const palette={
  coin:['#ffd84e','#fffcc1','#ff9538'],magic:['#64f3ff','#fafaff','#c084ff'],
  hit:['#fffbe5','#fbf194','#ff826e'],heart:['#ff7a90','#fff7e6','#ed89ed'],
  grass:['#a0dc8f','#fffaaf','#d4fbde'],star:['#ff8cc0','#ffffc4','#ffc067']
}
export class Effects {
  constructor(canvas,app) {
    this.canvas=canvas
    this.app=app
    this.c=canvas.getContext('2d')
    this.mist=glow('255,197,87',.53)
    this.shine=glow('255,245,194',.7)
    this.cool=glow('109,242,255',.57)
    this.danger=glow('255,49,79',.49)
    this.reset()
  }
  resize() {
    const scale=Math.min(1.75,1440/innerHeight,devicePixelRatio)
    this.canvas.width=Math.round(innerWidth*scale)
    this.canvas.height=Math.round(innerHeight*scale)
    this.c.setTransform(scale,0,0,scale,0,0)
  }
  reset() {
    this.parts=[]
    this.messages=[]
    this.rings=[]
    this.follow=[]
    this.clock=0
    this.spin=stream(6731)
    this.hurt=0
    this.blink=0
    this.combo=0
    this.coins=0
    this.coinTime=0
    this.c.clearRect(0,0,innerWidth,innerHeight)
  }
  burst(x,y,number,scale,style='hit',speed=1,up=0) {
    const colors=palette[style],rand=this.spin
    const n=this.app.settings.glitter?number:Math.min(number,3)
    for(let i=0;i<n && this.parts.length<230;i++) {
      const angle=TAU*rand(),v=(1+rand()*4)*speed,life=.29+rand()*.45
      this.parts.push({x,y,vx:v*Math.cos(angle),vy:up+v*Math.sin(angle),gravity:6,
        size:scale*(.047+.103*rand()),age:0,life,color:colors[i%colors.length],spin:angle,shape:i%3})
    }
  }
  ring(x,y,color,r=1,life=.39,squash=.85) {
    this.rings.push({x,y,color,r,age:0,life,squash})
  }
  message(x,y,label,c='#fffebb',size=.37,duration=.86,group='') {
    if(group){
      const existing=this.messages.find(m=>m.group===group && m.age<.2)
      if(existing) {
        if(typeof label==='number'){
          existing.label+=label
          existing.size=Math.max(.452,existing.size)
          existing.age=Math.min(.065,existing.age)
        }
        return
      }
    }
    const start=x
    const pad=typeof label==='number'?Math.max(.38,size*.842):size*label.length*.446
    for(let i=0;i<6;i++) {
      if(!this.messages.some(o=>Math.abs(o.x-x)<pad+o.pad && Math.abs(o.y-y)<.68 && o.age<.45))break
      x=start+Math.ceil((i+1)/2)*(i%2===0?1:-1)*(.449+pad)
    }
    this.messages.push({x,y,label,c,size,age:0,duration,group,pad})
  }
  event(e) {
    const {x,y}=e, app=this.app, h=app.game.h
    switch(e.type) {
      case 'hit':case 'block':{
        const block=e.type==='block'
        this.burst(x,y+e.dy,block?6:13,block?.71:1.11,block?'magic':'hit')
        if(app.settings.numbers) {
          const shade=block?'#cce3ff':e.volley?'#9bfffd':e.method==='pico'?'#ffc5e1':'#fff8c1'
          const group=e.volley?'stars-'+e.volley+'-'+e.id:e.method==='parry'?'returned-'+e.id:''
          this.message(x+this.spin()*.27-.13,y+e.dy+.519,e.amount,shade,e.amount>=20?.47:.365,.813,group)
        }
        this.ring(x,y+e.dy,block?'#88e5ff':'#fff1a8',.58,.198)
        this.combo=.32
        if(!block)this.bump(.045)
        break
      }
      case 'vanish':
        this.burst(x,y+e.dy,e.boss?68:22,e.boss?2.26:1.28,'star',e.boss?1.79:1,.93)
        this.ring(x,y+e.dy,'#fffcec',e.boss?3.29:1.05)
        break
      case 'magic':case 'pico':
        this.burst(x,y+(e.type==='pico'?0:.96),10,1,'magic',.68)
        break
      case 'dash':
        if(app.game.data.pin==='bloom'){
          this.ring(x,y+.69,'#ffd0e4',1.02,.34,.72)
          this.burst(x,y+.75,17,1.2,'heart',.79)
        } else {
          this.ring(x,y+.7,'#b0fff4',.72,.31,.67)
          this.burst(x,y+.68,9,1,'magic',.61)
        }
        break
      case 'ward':
        this.ring(x,y+.94,'#c4fffa',2.32,.62,1)
        this.burst(x,y+.9,34,1.43,'magic',1.4)
        this.message(x,y+1.92,'ガード！','#a3fcff',.31)
        break
      case 'bloom':
        this.ring(x,y+.5,'#ff9fb9',1.32,.32)
        this.burst(x,y+.48,31,1.56,'heart',1.37,1.6)
        break
      case 'echo':
        this.burst(x,y+.88,9,1.3,'magic',1.4)
        break
      case 'freeze':
        this.ring(x,y+.96,'#ffe58d',5.63,.56,1)
        this.burst(x,y+.79,29,1.4,'coin',1.3)
        break
      case 'land':case 'jump':
        this.burst(x,y+.05,7,.71,'grass',.54,1.4)
        break
      case 'bounce':case 'wing':case 'wind':
        this.ring(x,y,'#dafdff',1.17,.41,.24)
        this.burst(x,y+.12,13,.98,'magic',.87,1.8)
        break
      case 'slam':case 'crash':
        this.bump(.142)
        this.ring(x,y+.09,'#fff5bf',2.74,.48,.22)
        this.burst(x,y+.15,26,1.24,'hit',1.12,2.1)
        break
      case 'lamp':case 'star':case 'chest':case 'parry':
        this.burst(x,y+.82,24,1.25,e.type==='star'?'star':'coin',1.05,1.62)
        this.ring(x,y+.93,'#ffface',1.62,.43)
        if(e.type==='parry')this.message(x,y+1.37,'リフレクト！','#afffff',.31,.75,'parry')
        break
      case 'coin':
        this.burst(x,y,4,.8,'coin',.54,.71)
        this.coins=(this.coinTime?this.coins:0)+e.value
        this.coinTime=.72
        break
      case 'heal':this.message(x,y+1.88,'♥ +'+e.value/2,'#ff91b2');break
      case 'hurt':
        this.bump(.161)
        this.hurt=.34
        this.burst(x,y+.8,12,.89,'heart')
        break
      case 'rage':
        this.ring(x,y+1.3,'#ff8eaf',3.23,.75)
        this.ring(x,y+1.3,'#fff3a7',2.85,.65)
        this.burst(x,y+1.3,22,1.36,'star',1.33,.81)
        break
      case 'victory':
        this.blink=.33
        this.bump(.18)
        break
      case 'return':this.ring(h.x,h.y+.79,'#fff',2.06,.56);break
      case 'buy':this.burst(x,y+1.29,26,1.36,'coin',1.22,1.32);break
      case 'pin':if(e.id)this.burst(x,y+1.69,17,1.32,'star',.76,1.12);break
    }
  }
  bump(n) {
    if(this.app.settings.shake)this.app.view.shake=Math.max(this.app.view.shake,n)
  }
  label(label,p,size,color,stroke='#4f325e',align='center') {
    const c=this.c
    c.textAlign=align
    c.textBaseline='middle'
    c.fillStyle=color
    c.font='900 '+Math.max(10,size)+'px "Noto Sans JP",Arial,sans-serif'
    c.lineJoin='round'
    c.strokeStyle=stroke
    c.lineWidth=Math.max(3,size*.185)
    c.strokeText(label,p.x,p.y)
    c.fillText(label,p.x,p.y)
  }
  halo(point,r,image=this.shine) {
    this.c.drawImage(image,point.x-r,point.y-r,r*2,r*2)
  }
  bubble(hero,v,t) {
    const c=this.c,p=v.project(hero.x,hero.y+.96,.18)
    const r=v.scale*(1.079+.021*Math.sin(t*4.6))
    c.save()
    c.translate(p.x,p.y)
    const icy=c.createRadialGradient(0,0,r*.39,0,0,r)
    icy.addColorStop(0,'#43e5ff00')
    icy.addColorStop(.82,'#74faff22')
    icy.addColorStop(1,'#42f3ff7e')
    c.beginPath();c.arc(0,0,r,0,TAU)
    c.fillStyle=icy;c.fill()
    c.lineWidth=.046*r;c.strokeStyle='#2489bd91';c.stroke()
    c.lineWidth=.027*r;c.strokeStyle='#efffff';c.stroke()
    c.lineCap='round'
    for(const [a,b,w] of [[3.64,4.29,.074],[4.47,4.51,.058],[.65,1.17,.036]]){
      c.beginPath();c.arc(0,0,.91*r,a,b)
      c.lineWidth=w*r;c.strokeStyle='#ecffffd4';c.stroke()
    }
    for(let i=0;i<3;i++){
      const a=i*TAU/3+t*.9
      sparkle(c,r*Math.cos(a),r*Math.sin(a),r*(.094+.036*Math.sin(t*4+i)),'white',-.19)
    }
    c.restore()
  }
  dial(g,v) {
    const c=this.c,r=Math.min(v.h*.412,v.w*.33)
    const fade=sat((2-g.frozen)*7)*sat(g.frozen*5)
    c.save()
    c.translate(v.w*.5,v.h*.5)
    c.globalAlpha=fade
    const edge=c.createRadialGradient(0,0,r*.51,0,0,Math.hypot(v.w,v.h)*.56)
    edge.addColorStop(0,'#504dc100');edge.addColorStop(.51,'#39349e30');edge.addColorStop(1,'#38269da1')
    c.fillStyle=edge;c.fillRect(-v.w/2,-v.h/2,v.w,v.h)
    c.lineCap='round'
    c.strokeStyle='#fbfaff65'
    c.beginPath();c.arc(0,0,r,0,TAU);c.lineWidth=r*.0045;c.stroke()
    c.beginPath();c.arc(0,0,r,-Math.PI/2,-Math.PI/2+g.frozen*Math.PI)
    c.lineWidth=r*.009;c.strokeStyle='#fff2b3bd';c.stroke()
    for(let i=0;i<60;i++){
      c.beginPath()
      c.moveTo(0,-r*.974)
      c.lineTo(0,-r*(i%5?.952:.894))
      c.lineWidth=r*(i%5?.006:.012)
      c.strokeStyle=i%5?'#fffcfa92':'#ffe99bbd';c.stroke()
      if(i%5===0)sparkle(c,0,-r,r*.043,'#fff7b9')
      c.rotate(TAU/60)
    }
    c.restore()
  }
  moon(s,p,u){
    const c=this.c
    c.save()
    c.translate(p.x,p.y)
    c.scale(Math.sign(s.vx)*u,u)
    c.globalAlpha=sat(s.life*9)
    const shine=c.createLinearGradient(-1.04,0,.31,0)
    shine.addColorStop(0,'#a373ff00');shine.addColorStop(1,'#c9a3ffbd')
    c.beginPath();c.moveTo(-1.2,-.54)
    c.quadraticCurveTo(1.71,0,-1.2,.54);c.closePath()
    c.fillStyle=shine;c.fill()
    for(let i=0;i<2;i++) {
      c.beginPath();c.moveTo(-.32,-.87)
      c.quadraticCurveTo(.93,0,-.32,.87)
      c.quadraticCurveTo(i?.69:.22,0,-.32,-.87)
      c.fillStyle=i?'#fffdec':'#d3afff';c.fill()
      if(!i){c.lineWidth=.03;c.strokeStyle='#8a56de';c.stroke()}
    }
    sparkle(c,.17,.18,.137,'#fffce8')
    sparkle(c,-.199,-.694,.095,'white')
    c.restore()
  }
  field(g,v,t) {
    const c=this.c,u=v.scale,hero=g.h
    const show=this.app.settings.glitter
    const visible=x=>Math.abs(v.cx-x)<v.width*.5+1.7
    const near=o=>v.project(o.x,o.y,0)
    if(show) {
      // Motes drift at three depths, each at a fraction of the pan speed.
      const w=v.w,h=v.h
      for(let i=0;i<53;i++) {
        const x=mod(.061*i*i+t*.014+Math.sin(t*.54+i)*.017-v.cx*.022*(1+i%3),1)*w
        const y=mod(i*.6194-t*(.018+i%3*.016)+v.cy*.042,1)*h
        const a=sat(.44+Math.sin(t*1.48+i)*.37)
        const r=(.029+(i%3)*.015)*u
        c.globalAlpha=a
        if(i%3===0)sparkle(c,x,y,r*1.54,'#ffffdb')
        else {
          c.beginPath();c.arc(x,y,r*.59,0,TAU);c.fillStyle=i%2?'#fffdf3':'#fff9bb';c.fill()
        }
      }
      c.globalAlpha=1
      c.globalCompositeOperation='screen'
      this.halo(v.project(hero.x-.48*hero.dir,hero.y+.569,.24),u*.67,this.mist)
      this.halo(near(companion(g)),u*.36,this.shine)
      for(const [i,o] of g.map.lamps.entries()) if(visible(o.x))this.halo(v.project(o.x,o.y+1.82),u*.87,g.data.run.lamp>=i?this.mist:this.cool)
      if(visible(g.map.exit)&&(!g.boss||g.bossDown))this.halo(v.project(g.map.exit,g.map.exitY+1.6),u*2.15,this.cool)
      c.globalCompositeOperation='source-over'
      for(const o of g.lines) if(!o.taken&&visible(o.x)) {
        const p=v.project(o.x-.083,o.y+.142,.238)
        sparkle(c,p.x,p.y,u*(.034+.094*(.5+.5*Math.sin(5.1*t+o.x))**4),'#fffad2',.26)
      }
      for(const drop of g.data.run.loot) {
        if(!visible(drop.x))continue
        const r=drop.v===10?1.41:drop.v===5?1.2:1
        const a=v.project(drop.x-.103*r,drop.y+.153*r,.624)
        this.halo(a,u*.317*r,this.mist)
        sparkle(c,a.x,a.y,u*r*(.057+.07*Math.sin(t*6+drop.x)**2),'#ffffe7',.225)
        if(drop.age<.45&&drop.vy>0){
          const b=v.project(drop.x-drop.vx*.053,drop.y-drop.vy*.054,.47)
          sparkle(c,b.x,b.y,u*.063*r,'#ffdf83',.62)
        }
      }
      for(const [i,o] of g.map.stars.entries()) {
        if(!visible(o.x)||g.data.stars[g.map.index]&(1<<i))continue
        const p=near(o)
        for(let j=0;j<5;j++) {
          const a=j*TAU/5+t*1.7
          sparkle(c,p.x+Math.cos(a)*u*.56,p.y+Math.sin(a)*u*.52,u*(.064+.034*Math.cos(a*3)),'#fffcba')
        }
      }
    }
    if(g.frozen&&show)this.dial(g,v)
    if(g.data.pin==='pool'&&!g.ward)this.bubble(hero,v,show?t:0)
    for (const wind of g.map.winds) {
      if(!visible(wind.x))continue
      const a=near(wind),b=v.project(wind.x,wind.y+wind.h)
      const grad=c.createLinearGradient(a.x,a.y,b.x,b.y)
      grad.addColorStop(0,'#5ae4ef93');grad.addColorStop(.36,'#81edff4b');grad.addColorStop(1,'#b9f4fd16')
      c.fillStyle=grad
      c.fillRect(a.x-u*wind.w,b.y,u*wind.w*2,a.y-b.y)
      for(let j=0;j<10;j++) {
        const progress=mod(j*.391+t*.61,1)
        const h=wind.y+progress*wind.h
        const pt=v.project(wind.x+Math.sin(1.11*j+t*3.41)*wind.w*.89,h)
        c.globalAlpha=Math.sin(progress*Math.PI)
        c.strokeStyle='white'
        c.lineWidth=.022*u
        c.beginPath();c.moveTo(pt.x,pt.y+u*.56);c.quadraticCurveTo(pt.x-u*.12,pt.y+u*.13,pt.x,pt.y)
        c.stroke()
      }
      c.globalAlpha=1
      for(const y of [.65,1.04,1.43]) {
        const p=v.project(wind.x,wind.y+y+mod(t*1.4,.39))
        c.beginPath()
        c.moveTo(p.x-.313*u,p.y);c.lineTo(p.x,p.y-u*.21);c.lineTo(p.x+.313*u,p.y)
        c.strokeStyle='#319bb3';c.lineWidth=.12*u;c.stroke()
        c.strokeStyle='white';c.lineWidth=.06*u;c.stroke()
      }
    }
    for (const s of g.shots) {
      if(!visible(s.x)||s.dead)continue
      const p=near(s),q=v.project(s.x-.064*s.vx,s.y-.064*s.vy)
      if(s.kind==='echo'){this.moon(s,p,u);continue}
      c.globalAlpha=.7
      c.lineWidth=u*s.r
      c.strokeStyle=s.ally?'#5af4ff':'#ff7098'
      c.beginPath();c.moveTo(q.x,q.y);c.lineTo(p.x,p.y);c.stroke()
      if(show)this.halo(p,s.r*u*2.74,s.ally?this.cool:this.danger)
      c.globalAlpha=1
    }
  }
  warn(g,v) {
    const c=this.c,u=v.scale
    for(const f of g.foes){
      if(f.dead || Math.abs(v.cx-f.x)>v.width*.62+1 || (f.boss&&!g.arena))continue
      const top=v.project(f.x,f.y+f.h+(f.boss?.6:.26))
      if(f.boss && f.shield>0) {
        const base=v.project(f.x,f.y+f.h*.56)
        const r=u*(f.h*.55+.68)
        c.beginPath()
        c.arc(base.x,base.y,r,0,TAU)
        c.lineWidth=Math.max(2,u*.039)
        c.fillStyle='rgba(170,230,255,.21)'
        c.fill()
        c.strokeStyle='#affbff'
        c.stroke()
        for(let i=0;i<8;i++) {
          const a=(g.time-g.holdTime)*1.63+i*TAU/8
          sparkle(c,base.x+Math.cos(a)*r,base.y+Math.sin(a)*r,.142*u,'#fffad0')
        }
      }
      if(f.hp<f.max && !f.boss) {
        const w=u*.892,h=Math.max(4,u*.074)
        c.fillStyle='#502856';c.fillRect(top.x-w*.5,top.y,w,h)
        c.fillStyle='#ff8b90';c.fillRect(top.x-w*.49,top.y+1,w*.98*f.hp/f.max,h-2)
      }
      if(f.state!=='warn')continue
      const t=sat(f.age/f.windup)
      top.y-=u*(.27+t*.16)
      const r=u*(f.boss?.316:.235)
      c.fillStyle='#d6366a'
      c.beginPath();c.arc(top.x,top.y,r,0,TAU);c.fill()
      c.strokeStyle='#fff6bd';c.lineWidth=u*.036;c.stroke()
      this.label('!',top,r*1.36,'white','#bf2346')
      if(!f.boss) continue
      let centers=[]
      if(['pounce','smash','bound'].includes(f.action)) centers=[f.tx]
      else if(f.targets) centers=f.targets
      const rush=['glide','rush'].includes(f.action)
      if (rush) centers=[(f.x+f.tx)*.5]
      for (const x of centers) {
        const w=(rush?Math.abs(f.x-f.tx)*.5:centers.length>1?.727:1.52)*u
        const a=v.project(x,.106,0)
        c.beginPath();c.ellipse(a.x,a.y,w,u*.16,0,0,TAU)
        c.fillStyle='rgba(255,66,89,'+(.28+.49*t)+')';c.fill()
        c.lineWidth=.038*u;c.strokeStyle='#ffe8da';c.stroke()
        if(!rush) this.label('▼',{x:a.x,y:a.y-u*(.72-.39*t)},u*.245,'#ff5371','#fff5c9')
      }
    }
  }
  swing(g,v) {
    const c=this.c,h=g.h,u=v.scale
    const origin=v.project(h.x,h.y+.88,.44)
    if(h.dash) {
      c.save();c.translate(origin.x,origin.y);c.scale(h.dir,1)
      const bloom=g.data.pin==='bloom'
      for(let i=0;i<7;i++) {
        c.globalAlpha=.31+.51*(i%2)
        c.fillStyle=i%2?'#edfffe':bloom?'#ff7da7':'#8ffdff'
        c.fillRect(-u*(1.57+.381*Math.sin(i*7+g.time*32)),(i-3)*u*.142,u*(i%2?1.07:.714),u*.036)
        if(bloom){
          c.globalAlpha=.85
          c.beginPath();c.ellipse(-u*(.7+mod(i*.65+g.time*3.7,1.4)),(i-3)*u*.225,u*.149,u*.067,i*2+g.time*12,0,TAU)
          c.fillStyle=i%2?'#ff75ab':'#ffcde5';c.fill()
        }
      }
      c.restore()
    }
    if(!h.swing&&!h.plunge)return
    const pct=h.span?1-h.swing/h.span:1
    const t=ease((pct-.01)/.8)
    if(!h.plunge&&t<=.03)return
    c.save();c.translate(origin.x,origin.y);c.scale(h.dir,1)
    if(h.plunge) {
      c.fillStyle='#e6ffff99'
      c.beginPath();c.moveTo(0,u);c.lineTo(u*.527,-u*1.16);c.lineTo(0,-u*.71);c.lineTo(-u*.481,-u*1.161);c.fill()
    } else {
      const round=h.style==='round',up=h.style==='back'||h.style==='rise'
      const a=round?-2.4:h.style==='rise'?-.26:up?1.16:-1.94
      const arc=round?TAU:h.style==='rise'?-2.26:up?-2.8:3.17
      const end=a+t*arc
      const sweep=Math.min(t,round?.491:.628)*arc
      const r=u*(round?2.024:1.73)
      c.globalAlpha=sat((1-pct)*3.2)
      for (let j=0;j<3;j++) {
        const rr=r*(1+j*.018)
        c.beginPath()
        for(let i=0;i<=25;i++) {
          const f=i/25,b=end-sweep*(1-f)
          c.lineTo(rr*Math.cos(b),rr*Math.sin(b))
        }
        for(let i=25;i>=0;i--) {
          const f=i/25,b=end-sweep*(1-f)
          const w=rr*(1-[.29,.132,.05][j]*f*(1.06-.694*f))
          c.lineTo(w*Math.cos(b),w*Math.sin(b))
        }
        c.fillStyle=['#53e9ed74','#a1ffffd3','#fffef9'][j]
        c.fill()
      }
      sparkle(c,r*Math.cos(end),r*Math.sin(end),u*.186,'#fff')
    }
    c.restore()
  }
  draw(g,dt) {
    const c=this.c,v=this.app.view,u=v.scale,settings=this.app.settings
    this.clock+=dt
    c.clearRect(0,0,v.w,v.h)
    this.field(g,v,this.clock)
    this.warn(g,v)
    this.swing(g,v)
    for(let i=this.parts.length-1;i>=0;i--) {
      const a=this.parts[i]
      a.age+=dt
      if(a.age>a.life){this.parts.splice(i,1);continue}
      a.x+=a.vx*dt;a.y+=a.vy*dt;a.vy-=a.gravity*dt
      const p=v.project(a.x,a.y,.3)
      const t=sat(a.age/a.life),r=u*a.size*(1-t*.68)
      c.globalAlpha=sat((1-t)*2.4)
      if(a.shape) sparkle(c,p.x,p.y,r*1.42,a.color,a.spin+t*4)
      else {c.fillStyle=a.color;c.beginPath();c.arc(p.x,p.y,r*.62,0,TAU);c.fill()}
    }
    for(let i=this.rings.length-1;i>=0;i--) {
      const a=this.rings[i]
      const t=sat((a.age+=dt)/a.life)
      if(t>=1){this.rings.splice(i,1);continue}
      const p=v.project(a.x,a.y,.21)
      c.globalAlpha=(1-t)**1.6
      c.strokeStyle=a.color
      c.lineWidth=u*(.1*(1-t)+.021)
      const r=a.r*u*(1-(1-t)**2)
      c.beginPath();c.ellipse(p.x,p.y,r,r*a.squash,0,0,TAU);c.stroke()
    }
    for(let i=this.messages.length-1;i>=0;i--) {
      const a=this.messages[i]
      const t=sat((a.age+=dt)/a.duration)
      if(t>=1){this.messages.splice(i,1);continue}
      const p=v.project(a.x,a.y+.85*(1-(1-t)**3)+t*.423,.2)
      c.globalAlpha=sat((1-t)*2.9)
      this.label(a.label,p,u*a.size*(.87+.33*Math.sin(Math.min(1,t*3.71)*Math.PI)),a.c)
    }
    const h=g.h
    if((this.coinTime-=dt)>0) {
      c.globalAlpha=sat(this.coinTime*4)
      const p=v.project(h.x,h.y+2.23+.346*(.72-this.coinTime),.21)
      this.label('+'+this.coins+' G',p,u*.271,'#ffe979','#86472e')
    } else this.coinTime=0
    this.combo=Math.max(0,this.combo-dt)
    if(h.chain>=3&&h.chainWait>0) {
      c.globalAlpha=sat(h.chainWait*3)
      this.label(h.chain+' HIT',{x:v.w*.029,y:v.h*(g.data.pin?.25:.196)},Math.min(v.h*.052,v.w*.038)*(1+this.combo*.45),'#fff197','#903867','left')
    }
    c.globalAlpha=1
    if(settings.glitter && this.hurt>0) {
      const a=c.createRadialGradient(v.w*.5,v.h*.5,v.h*.27,v.w*.5,v.h*.5,v.w*.54)
      a.addColorStop(0,'#f9566300');a.addColorStop(1,'rgba(241,44,86,'+this.hurt*1.43+')')
      c.fillStyle=a;c.fillRect(0,0,v.w,v.h)
    }
    if(settings.glitter && this.blink>0) {
      c.fillStyle='rgba(255,246,224,'+this.blink*1.46+')'
      c.fillRect(0,0,v.w,v.h)
    }
    this.hurt=Math.max(0,this.hurt-dt)
    this.blink=Math.max(0,this.blink-dt)
  }
}
