import {Ink,ICE,WHITE,SKY,GOLD,RED,DIM,DARK,BG,FAINT,INK,JP,FONT} from './ink.js'
import {airspeed,attitude,radar,armaments,compass,cockpitPanel,racePanel} from './instruments.js'
import {targeting} from './targeting.js'
import {supplyNotice} from './supply.js'
import {pad,clamp,clock,smooth} from '../math.js'
import {fileURL} from '../render/assets.js'
import {LESSONS} from '../sim/battle.js'
import {RUSH_TIME} from '../sim/rush.js'
import {flightWarning} from '../sim/alerts.js'

export class HUD {
  constructor(canvas) {
    this.canvas=canvas
    this.g=new Ink(canvas.getContext('2d'))
    this.chart=new Image()
    this.chart.src=fileURL('chart')
    this.reset()
  }
  resize(width,height) {
    const ratio=Math.min(devicePixelRatio,1.7,2200/width)
    const s=Math.min(width/1366,height/768)
    this.w=width/s
    this.h=height/s
    const cv=this.canvas
    cv.width=Math.ceil(width*ratio)
    cv.height=Math.ceil(height*ratio)
    const c=this.g.c
    c.setTransform(cv.width/this.w,0,0,cv.height/this.h,0,0)
    c.lineJoin='round'
    const v=c.createRadialGradient(this.w/2,this.h/2,this.h*.32,this.w/2,this.h/2,Math.hypot(this.w,this.h)*.5)
    v.addColorStop(0,'#06142500')
    v.addColorStop(.72,'#06142516')
    v.addColorStop(1,'#020c1e63')
    this.vignette=v
    const red=c.createRadialGradient(this.w/2,this.h/2,this.h*.26,this.w/2,this.h/2,Math.hypot(this.w,this.h)*.5)
    red.addColorStop(0,'#ff522800')
    red.addColorStop(.7,'#ff331c40')
    red.addColorStop(1,'#f83212c2')
    this.flash=red
  }
  reset() {
    this.announcement=null
    this.radio=null
    this.messages=[]
    this.demoLines=-1
  }
  clear() {this.g.c.clearRect(0,0,this.w+1,this.h+1)}
  announce(t,title,color=ICE,duration=1.8) {
    this.announcement={title,color,end:t+duration}
  }
  say(t,text,duration=3.5,priority=1,speaker='管制') {
    if(!text)return
    if(this.radio?.end>t&&this.radio.priority>priority)return
    this.radio={text,speaker,priority,end:t+duration}
    return true
  }
  event(e,sim) {
    const t=e.time
    switch(e.type) {
      case 'duel':
        this.announce(t,'ACE   /   '+e.name,GOLD,2.2)
        this.say(t,e.hint,3.62,3)
        break
      case 'pit':
        this.say(t,'撃墜を確認。耐久 +'+e.recovery+'　ミサイル +'+e.ammo+'　次の対決に備えよ。',3.03,4)
        break
      case 'wave':
        this.announce(t,'WAVE '+pad(e.wave)+(e.leader?'   隊長機出現':''),e.leader?GOLD:ICE,2.13)
        this.say(t,e.leader?'隊長機を確認！　金色の印に注意。':'新たな編隊が接近。敵機 '+sim.remaining+' 機。',2.48,2)
        break
      case 'resupply':
        this.announce(t,'WAVE CLEAR   +'+e.bonus,GOLD,2.4)
        this.say(t,'再装填完了。'+(e.recovery?'耐久を '+e.recovery+' 回復。':'')+'次の編隊に備えよう。',3.3,3)
        break
      case 'timeWarning':
        this.announce(t,'残り '+e.seconds+' 秒',GOLD,1.5)
        break
      case 'launch':
        this.say(t,'ミサイル発射。命中を確認するまで次の目標を探す。',2.7,1,'Astra 63')
        break
      case 'kill': {
        const score=e.value?'   +'+e.value:''
        const title=e.target.leader?'隊長機を撃墜':e.combo>1?e.combo+' 連続撃墜':'敵機撃墜'
        this.announce(t,title+score,GOLD,1.73)
        if(sim.remaining>0)this.say(t,'撃墜を確認。残り '+sim.remaining+' 機。',2.45,2)
        break
      }
      case 'gate':this.announce(t,e.passed?'GATE '+pad(sim.gateIndex)+'   通過':'未通過   +5.00 s',e.passed?ICE:RED,.98);break
      case 'overheat':
        if(this.say(t,'機銃が過熱。冷却中はミサイルを使おう。',3.1,2))this.radio.overheat=true
        break
      case 'empty':
        this.announce(t,'ミサイル残弾なし',GOLD)
        this.announcement.empty=true
        break
      case 'supply':
        if(e.ammo&&this.announcement?.empty)this.announcement=null
        if(e.cooled&&this.radio?.overheat)this.radio=null
        break
      case 'evade':
        this.announce(t,'誘導弾を回避',ICE)
        if(this.radio?.incoming)this.radio=null
        break
      case 'counter':
        this.announce(t,'敵機がフレアを放出',GOLD,1.7)
        this.say(t,'誘導弾をかわされた。機銃で追撃するか、再ロックを狙え。',3.16,3)
        break
      case 'incoming':
        this.say(t,sim.player.flareWait?'敵が誘導弾を発射！　旋回でかわせ。':'敵が誘導弾を発射！　フレアでかわせ。',2.54,4)
        this.radio.incoming=true
        break
      case 'damage':
        if(e.weapon==='missile'&&this.radio?.incoming)this.radio=null
        if(sim.player.hp<32)this.say(t,'機体損傷。旋回して敵の射線を外せ。',3,3)
        break
      case 'turn':this.say(t,'作戦空域へ復帰する。操縦を一時的に引き受ける。',3.3,3);break
      case 'acquire':this.announce(t,'照準を敵に合わせてロック',WHITE,1.1);break
    }
  }
  score(sim,x,y) {
    const g=this.g, m=sim.mission
    const trial=sim.mode==='trial'
    const flight=sim.mode==='flight'
    const school=sim.mode==='school'
    const number=sim.wave?'W '+pad(sim.wave):sim.rival?'ACE':sim.mode==='campaign'?'M '+m.id:trial?'RACE':flight?'FREE':school?'TRG':'VS'
    g.panel(x,y,244,71,BG,8)
    g.rect(x+1,y+10,3,50,ICE)
    g.text(number,x+15,y+20,16,ICE)
    const title=sim.rival?sim.rival.name+'  '+Math.min(sim.stats.kills+1,3)+' / 3':sim.wave?m.title+'　'+sim.stats.kills+' 撃墜':m.title
    g.text(title,x+73,y+19,16,WHITE,'left',0,700,JP,160)
    if(trial) {
      g.text('GATE   '+pad(sim.gateIndex)+' / '+sim.gates.length,x+15,y+50,19,WHITE)
      g.text('+'+sim.penalty+' s',x+224,y+50,17,GOLD,'right')
      const delta=sim.course.splitDiff
      if(delta!=null)g.pill('自己ベスト比   '+(delta>0?'+':'')+(delta/1000).toFixed(2)+' s',x+100,y+92,15,delta>0?GOLD:ICE,BG,200)
    } else if(flight||school) {
      g.text(school?'STEP '+pad(Math.min(LESSONS.length,sim.lesson+1))+' / '+pad(LESSONS.length):m.zone,x+15,y+50,17,WHITE)
      g.text(clock(sim.time),x+224,y+50,19,ICE,'right')
    } else {
      g.text('SCORE',x+15,y+49,13,DIM)
      g.text(pad(sim.score,6),x+72,y+50,23,WHITE)
      g.fighter(x+174,y+48,.97,RED,.95)
      g.text('× '+sim.remaining,x+189,y+50,20,WHITE)
      if(sim.rival) {
        const rival=sim.enemies[0]
        g.rect(x,y+74,244,6,INK)
        g.rect(x,y+74,244*rival.hp/rival.maxHp,6,GOLD)
      }
    }
  }
  caption(sim,options,x,y,t) {
    const g=this.g
    if(this.radio?.incoming&&(!sim.incoming||sim.incoming.lured))this.radio=null
    let hint=this.radio?.end>t?this.radio:null
    if (options.demo&&!options.replay) {
      const section=Math.floor(t/4.8)
      if(section!==this.demoLines) {
        this.demoLines=section
        const e=sim.target
        let text
        if(!section) text=sim.mission.radio
        else if(sim.threat) text='敵に狙われています。旋回して射線を外します。'
        else if(Math.abs(sim.player.bank)>.74) text='機体を傾けて旋回。矢印の先に次の目標がいます。'
        else if(e?.range<970) text='近距離では機銃が有効です。小さな丸が見越し照準です。'
        else if(sim.locked)text='ロック完了。F で追尾ミサイルを発射できます。'
        else text=['R を押している間、選んだ目標を追いかけます。','左下のレーダーで、背後の敵も確認できます。','V でコックピットと後方視点を切り替えます。','敵は高度を変えて接近します。機首を向け続けましょう。'][section%4]
        this.say(t,text,4.36,0,section?'解説':'管制')
        hint=this.radio
      }
    }
    if(sim.mode==='school') {
      const row=LESSONS[sim.lesson]
      if(!row)return
      const line=sim.lessonNext?'クリア':row.title
      const width=632
      g.panel(x-width/2,y-53,width,76,BG,9)
      g.text(line,x-width/2+21,y-31,18,sim.lessonNext?ICE:WHITE)
      const flip=sim.lesson===1&&options.flip
      const key=options.lessonKey||(flip?'W':row.keys)
      const detail=options.pad?[
        row.text,options.flip?'左スティックを前に倒して機首を上げよう。':'左スティックを手前に引いて機首を上げよう。',
        row.text,'左スティックを押し込んだまま、翼と機首を水平に戻そう。',
        'LB で標的を追尾し、A で機銃を連射。過熱したら一度離そう。',
        'LB で追尾。橙色のロック表示が出たら X で発射。',
        'B で熱源を放って敵の誘導弾をかわす練習。再使用まで約6秒。'
      ][sim.lesson]:flip?row.text.replace('W','S'):row.text
      g.pill(key,x+width/2-87,y-31,16,DARK,ICE,127)
      g.text(detail,x-width/2+21,y,16,WHITE,'left',0,600,JP,width-42)
      return
    }
    if (!options.demo&&!hint&&t<5.4) {
      const text=sim.mode==='flight'?'自由飛行。Esc でメニューを開きます。':
        sim.mode==='trial'?'中心を順に通過。外すと5秒加算。'+(options.pad?'LB':'R')+' 長押しで誘導。':sim.mission.radio
      hint={text,speaker:sim.mode==='campaign'?'管制':'案内'}
    }
    if(hint&&!options.replay&&options.caption!==0) {
      const width=clamp(hint.text.length*16.45+107,365,704)
      const l=x-width/2
      g.panel(l,y-21,width,43,BG,7)
      g.text(hint.speaker,l+15,y,14,ICE,'left',0,700,JP,71)
      g.rect(l+86,y-9,1.5,18,'#a3ebff66')
      g.text(hint.text,l+101,y,16,WHITE,'left',0,600,JP,width-116)
    } else if (!options.demo&&!options.replay&&options.hints&&sim.mission.count) {
      const help=options.pad?'LB 追尾     A 機銃     X ミサイル     B フレア':'R 追尾     Space 機銃     F ミサイル     C フレア'
      g.pill(help,x,y+6,14,WHITE,'#0014239e')
    }
  }
  warning(sim,opt,x,y,t) {
    const g=this.g,p=sim.player
    const pulse=Math.sin(t*16)>0
    let a=''
    const warning=flightWarning(sim)
    if(warning==='incoming') {
      const command=p.flareWait?'旋回回避':opt.pad?'B  フレア':'C  フレア'
      a='ミサイル接近   '+Math.round(sim.incoming.distance)+' m    '+command
    }
    else if(warning==='turn')a='作戦空域へ自動復帰中'
    else if(warning==='low')a=p.autoPull?'地表接近   自動引き起こし':'PULL UP   引き起こせ'
    else if(warning==='stall')a='STALL   加速せよ'
    else if(p.outside)a='作戦空域の境界に接近'
    else if(p.jam)a='機銃冷却中'
    if(a)g.pill(a,x,y,17,WHITE,pulse?'#cb321af2':'#a12718e5',220)
    else if(this.announcement?.end>t) {
      const m=this.announcement
      g.pill(m.title,x,y,19,m.color,BG,180)
    } else if(sim.course&&sim.frameInput.follow&&!opt.replay) {
      g.pill('コース誘導   /   速度制限中',x,y,14,ICE,BG,190)
    } else if (opt.showFollow&&sim.frameInput.follow&&sim.target?.alive) {
      g.pill('追尾アシスト',x,y,14,ICE,BG,124)
    }
    if(sim.threat&&!sim.incoming)g.pill('敵機が照準中',x,y+33,13,'#ffdb9b','#572516dc',123)
  }
  draw(sim,director,options={}) {
    const {w,h,g}=this
    const t=options.time??sim.time,p=sim.player,camera=director.view.camera
    const m=w*.5,y=h*.46
    this.clear()
    g.rect(0,0,w,h,this.vignette)
    if (sim.hitFlash) {
      g.c.globalAlpha=sim.hitFlash
      g.rect(0,0,w,h,this.flash)
      g.c.globalAlpha=1
    }
    if(options.hide)return
    const cockpit=director.cockpit>.5
    const compact=options.compact
    const inset=Math.min(49,w*.032)
    if(!compact) {
      this.score(sim,inset,31)
      if(options.demo||options.replay) {
        const label=options.replay?'REPLAY  /  リプレイ':'DEMO  /  自動操縦'
        g.panel(w-inset-191,31,191,35,BG,8)
        g.dot(w-inset-172,48,4.4,options.replay?RED:ICE)
        g.text(label,w-inset-157,49,16,WHITE)
        if(options.demo&&!options.replay)g.pill(options.pad?'A   操縦開始':'Enter   操縦開始',w-inset-84,85,14,WHITE,BG,148)
      } else {
        g.panel(w-inset-184,31,184,40,BG,6)
        g.text(sim.wave?'残り':'TIME',w-inset-168,53,14,ICE)
        const time=sim.wave?clock(Math.max(0,Math.ceil(RUSH_TIME-t))):clock(t)+(sim.mode==='trial'?'.'+pad(Math.floor(t*100)%100):'')
        g.text(time,w-inset-18,53,23,sim.wave&&RUSH_TIME-t<20?GOLD:WHITE,'right')
      }
      compass(g,p,m,46)
      if(director.mode<2&&!options.rear)attitude(g,p,camera,m,cockpit?h*.5:y,h,cockpit)
    }
    if(!options.rear&&director.mode<2) {
      const sx=cockpit?298:Math.min(w*.255,399)
      airspeed(g,p,m-sx,cockpit?h*.5:y,-1,compact)
      airspeed(g,p,m+sx,cockpit?h*.5:y,1,compact)
    }
    if(!options.rear)targeting(g,sim,camera,w,h,compact,director.mode,cockpit)
    else g.pill('後方確認',m,121,16,WHITE)
    if(!compact) {
      if(cockpit) cockpitPanel(g,sim,w,h,this.chart,options.radar||5000)
      else {
        radar(g,sim,this.chart,inset+89,h-135,86,options.radar||5000)
        if(sim.course)racePanel(g,sim,w-inset,h-48)
        else armaments(g,p,w-inset,h-48)
      }
    }
    // Cockpit radio text sits on the dark coaming below the gunsight.
    if(!compact||sim.mode==='school')this.caption(sim,options,m,cockpit?h*.759:h-56,t)
    if(compact&&sim.wave)g.pill('W '+pad(sim.wave)+'   '+clock(Math.max(0,Math.ceil(RUSH_TIME-t)))+'   '+pad(sim.score,6),m,44,17,WHITE,BG,243)
    const warningY=options.rear?166:99
    supplyNotice(g,sim,m,warningY+(compact?82:73),compact)
    this.warning(sim,options,m,warningY,t)
    if(options.fps) g.pill(Math.round(options.fps)+' FPS',w-inset-36,116,13,WHITE)
  }
}
