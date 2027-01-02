import {STEP,Race,timeText} from './sim/race.js'
import {UI,labels,rounds} from './ui/interface.js'
import {drive} from './sim/pilot.js'
import {Sound,mixDefaults,engineDemand} from './audio/sound.js'
import {trackside} from './audio/rival-sound.js'
import {angles} from './render/angles.js'
import {Replay} from './sim/replay.js'
import {clamp,wrap} from './sim/track.js'
import {stages,centerBonus,isBetter} from './sim/gates.js'
import {colorsAvailable,newlyAvailable} from './sim/liveries.js'
import {padState,keyName} from './input.js'
import {read,lapRecords,raceHistory,stageRecords} from './profile.js'

export function play(world,demoStart,testing=false,restore=!testing){
  const defaults={mode:0,laps:0,grid:1,view:0,tilt:0,assist:0,level:1,quality:3,dusk:0,...mixDefaults,guide:1,ghost:1,stats:0,stage:0,runUp:0,point:0,livery:0}
  let warning
  function store(key,value){
    try{localStorage.setItem('rally.'+key,JSON.stringify(value))}
    catch{
      const note=document.getElementById('unsaved')||document.createElement('div')
      note.id='unsaved';note.setAttribute('role','status')
      note.textContent='保存できませんでした。変更は今回の起動中だけ有効です。'
      document.body.append(note)
      clearTimeout(warning);warning=setTimeout(()=>note.remove(),5500)
    }
  }
  const o={...defaults}
  if(restore){
    const saved=read('settings')
    for(const id in defaults){
      const n=saved[id],max=id in mixDefaults?100:labels[id].length-1
      if(Number.isInteger(n)&&n>=0&&n<=max)o[id]=n
    }
  }
  const records=lapRecords(read('laps')),gateRecords=stageRecords(read('gates'))
  const history=raceHistory(restore?read('history'):null)
  const available=()=>colorsAvailable(history,records,gateRecords)
  if(!available()[o.livery])o.livery=0
  let newColor=false
  function earned(before){
    const items=newlyAvailable(before,available())
    if(items.length)newColor=true
    return items.map(item=>item.name).join('・')
  }
  const save=()=>store('settings',o)
  const best=()=>records[o.assist]?.time
  const gateKey=()=>o.assist+'-'+o.stage
  function sessionBest(){
    if(race.trial)return gateRecords[gateKey()]?.adjusted
    if(race.options.mode===1)return best()
    if(race.options.mode===2)return race.fastest
    return Math.min(race.fastest,history.best||Infinity)
  }
  const ui=new UI(action),sound=new Sound(),held=new Set()
  let race=new Race({...o,laps:1}),status='title',origin='title',demo=false
  let count=0,elapsed=0,bank=0,last=performance.now(),fps=60,lastBeep=0
  let span=0,frames=0
  let hidden=false,back=false,manual=false,demoView=0,priorView=0
  let pad={},lastButtons=[],samplePad,drivingWithPad=false,testFocus=true
  let trace=null,replayTime=0,cameraMode=3,frozen=false,testSeed
  let slowMotion=false,jumpView=false,finishView=false,preview=null,listenView=0,garagePose=0
  function gamepad(){
    const p=testing?samplePad:Array.from(navigator.getGamepads?.()||[]).find(g=>g?.connected&&g.mapping==='standard')
    if(!p&&!lastButtons.length)return
    const state=padState(p,lastButtons,status==='driving',!!race.practice)
    if(status==='replay'&&state.buttons[5]&&!lastButtons[5])key('KeyJ')
    lastButtons=state.buttons;pad=state.input
    if(!p){
      if(drivingWithPad&&!demo&&status==='driving')pause('ゲームパッドが切断されました')
      drivingWithPad=false
    }else if(status==='driving'&&(pad.gas>.1||pad.brake>.1||pad.handbrake||Math.abs(pad.steer)>.2))drivingWithPad=true
    for(const k of state.keys){sound.init().catch(()=>{});key(k)}
  }
  function configure(){
    // Keep the attract run close to the menu track in perceived level.
    sound.volume((demo?.35:1)*o.volume/100,o)
    world.configure(o)
  }
  function title(){
    if(demo)o.view=priorView
    demo=false;status='title';trace=null
    sound.mute()
    document.body.classList.remove('play')
    ui.title(o,newColor)
    configure()
  }
  function start(asDemo=false){
    sound.mute()
    if(asDemo&&!demo)priorView=o.view
    demo=asDemo;status='driving'
    const cfg=demo?{...o,demo:true,mode:0,laps:1,level:1,assist:0}:{...o,laps:rounds[o.laps]}
    cfg.seed=demo?416:testSeed??Math.floor(Math.random()*400000)
    testSeed=undefined
    race=new Race(cfg,o.ghost?records[o.assist]?.ghost:null)
    trace=!demo&&!cfg.mode?new Replay(race):null
    hidden=false;back=false;manual=false;drivingWithPad=false
    bank=0;count=demo?1.9:3.25;lastBeep=4
    sound.init().catch(()=>{})
    configure()
    sound.prepareRace()
    ui.driving(race,o,sessionBest())
    document.body.classList.add('play')
    if(demo){
      const d=document.createElement('div')
      d.id='demo';document.getElementById('app').append(d)
      o.view=0;world.setView(0)
    }
  }
  function pause(reason=''){
    if(demo)return title()
    status='pause';sound.mute();held.clear()
    document.body.classList.remove('play')
    ui.pause(race,records[o.assist],reason)
  }
  function config(i=0){
    status='config'
    if(o.mode===3)ui.gateConfig(o,gateRecords,i)
    else ui.config(o,best(),i,history)
  }
  function stopPreview(){
    if(preview===null)return
    preview=null;sound.mute();ui.sample(null)
  }
  function action(a,step=1){
    sound.init().catch(()=>{})
    if(status==='mix'&&(a.startsWith('opt-')||a.startsWith('set-'))){
      const id=a.slice(4)
      if(!Object.hasOwn(mixDefaults,id))return
      o[id]=clamp(a.startsWith('set-')?step:o[id]+step*5,0,100)
      sound.volume(o.volume/100,o)
      ui.setLevel(id,o[id])
      if(a.startsWith('opt-')&&preview===null)sound.click()
      save()
      return
    }
    sound.click()
    if(demo&&a==='demo-view')return key('KeyV')
    if(demo&&a==='demo-end')return title()
    if(a.startsWith('mode')){
      o.mode=Number(a.slice(-1))
      config();save()
    }else if(a==='dusk'||a.startsWith('opt-')){
      const id=a==='dusk'?'dusk':a.slice(4)
      o[id]=id in mixDefaults?clamp(o[id]+step*5,0,100):wrap(o[id]+step,labels[id].length)
      const i=ui.index
      save()
      configure()
      if(status==='config')config(i)
      else if(status==='options')ui.options(o,i)
      else{ui.title(o,newColor);ui.select(i)}
    }else if(a==='mix'){
      status='mix';listenView=Number(o.view===1)
      ui.mixer(o);ui.listenView(listenView)
    }else if(a==='listen-view'&&status==='mix'){
      listenView=1-listenView;ui.listenView(listenView)
    }else if(a==='listen'){
      if(preview===null){preview=0;ui.sample(preview);sound.start(0)}
      else stopPreview()
    }else if(a==='garage'){
      status='garage';newColor=false
      garagePose=0;world.setPose(0)
      ui.garage(o,available(),world.setLivery)
    }else if(a==='pose'&&status==='garage'){
      garagePose=wrap(garagePose+step,angles.length)
      world.setPose(garagePose)
      ui.showPose(angles[garagePose].name)
    }else if(a.startsWith('livery-')){
      const i=Number(a.slice(7))
      if(!available()[i]){ui.select(i);return}
      o.livery=i;save();title()
    }else if(a==='options'||a==='how'){
      origin=status;status=a
      if(a==='options')ui.options(o)
      else ui.help()
    }else if(a==='back'){
      if(status==='mix'){stopPreview();status='options';ui.options(o,2)}
      else if((status==='options'||status==='how')&&origin==='pause')pause()
      else if(status==='finish'&&race.trial)config(1)
      else title()
    }else if(a==='home'){stopPreview();title()}
    else if(a==='resume'){
      status='driving';ui.driving(race,o,sessionBest());document.body.classList.add('play')
    }else if(a==='start'||a==='restart')start()
    else if(a.startsWith('pick-')){
      o.stage=Number(a.slice(5));save();config()
    }else if(a==='stage-select'||a==='point-select'){
      sound.mute();document.body.classList.remove('play');config(1)
    }else if(a==='next-stage'){
      o.stage=wrap(o.stage+1,stages.length);save();start()
    }
    else if(a==='watch'&&trace){
      sound.mute()
      status='replay';cameraMode=3;world.setView(0)
      frozen=slowMotion=jumpView=finishView=false;replayTime=0;ui.replay(trace)
    }
    else if(a==='demo')start(true)
    else if(a==='fullscreen')window.desktop.fullscreen()
    else if(a==='quit')window.desktop.quit()
  }
  function key(k){
    if(status==='replay'){
      if(['KeyJ','KeyF','KeyE','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(k))sound.mute()
      if(k==='Escape'){
        status='finish';world.setView(o.view);ui.finish(race);sound.mute()
      }else if(k==='KeyV'){
        jumpView=finishView=false
        cameraMode=(cameraMode+1)%4;world.setView(cameraMode%3)
      }else if(k==='KeyJ'&&trace.bestJump){
        replayTime=Math.max(0,trace.bestJump.start-.52)
        jumpView=slowMotion=true;finishView=frozen=false
        cameraMode=3;world.setView(0)
      }else if((k==='KeyF'||k==='KeyE')&&trace.hasFinish){
        replayTime=Math.max(0,trace.duration-2.5)
        cameraMode=3;world.setView(0)
        slowMotion=finishView=true;frozen=jumpView=false
      }else if(k==='KeyS'||k==='KeyR'){
        slowMotion=!slowMotion
      }else if(k==='Space'||k==='Enter'){
        if(replayTime>=trace.duration){replayTime=0;jumpView=finishView=slowMotion=false}
        frozen=!frozen
      }else if(k==='ArrowUp'||k==='ArrowDown'){
        if(finishView||jumpView)slowMotion=jumpView=finishView=false
        replayTime=trace.jump(replayTime,k==='ArrowDown')
        frozen=false
      }else if(k==='ArrowRight'||k==='ArrowLeft'){
        if(finishView||jumpView)slowMotion=jumpView=finishView=false
        replayTime=clamp(replayTime+(k==='ArrowLeft'?-5:5),0,trace.duration)
      }
      return
    }
    if(status==='driving'){
      if(k==='KeyV'){
        manual=true
        o.view=(o.view+1)%3;world.setView(o.view)
        ui.toast('VIEW　/　'+labels.view[o.view],1.25)
        if(!demo)save()
      }else if(k==='KeyQ'&&race.practice&&count<=0){
        const seconds=race.rewind()
        sound.mute()
        bank=0
        ui.nodes.best.textContent=timeText(sessionBest())
        ui.toast(seconds>.05?'↶　'+seconds.toFixed(1)+' 秒戻りました':'走行開始地点です',1.4)
      }else if(k==='KeyE'&&!demo&&count<=0){
        if(race.usePush())sound.push()
        else if(race.options.mode===0)ui.toast(race.me.charge<1?'追走・クリーンパスでゲージをためよう':'直線で加速しながら使おう',1.45)
      }else if(k==='Escape'||k==='KeyP')pause()
      else if(k==='KeyH')hidden=!hidden
      else if(k==='KeyR'&&!demo){race.recover();sound.mute()}
      return
    }
    if(k==='Escape'||k==='KeyP'&&status==='pause'){
      if(status==='pause')action('resume')
      else if(status!=='title')action('back')
    }else if(status==='title'&&k==='KeyD')start(true)
    else if(status==='title'&&k==='KeyG')action('garage')
    else if(status==='garage'&&k==='KeyV')action('pose')
    else if(status==='mix'&&k==='KeyV')action('listen-view')
    else{
      const old=ui.index
      ui.key(k)
      if(old!==ui.index&&preview===null&&['ArrowUp','ArrowDown','Tab'].includes(k))sound.select()
    }
  }
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    const code=keyName(e)
    if(!code)return
    if(code!=='F11')e.preventDefault()
    held.add(code)
    if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(code))drivingWithPad=false
    if(!e.repeat){sound.init().catch(()=>{});key(code)}
    else if(status==='mix'&&['ArrowLeft','ArrowRight'].includes(code)&&ui.index<Object.keys(mixDefaults).length)key(code)
  })
  addEventListener('keyup',e=>held.delete(keyName(e)))
  function deactivate(){
    held.clear()
    sound.score()
    if(status==='mix')stopPreview()
    if(!demo&&status==='driving')pause()
    else sound.mute()
  }
  addEventListener('blur',()=>{if(testing)held.clear();else deactivate()})
  function down(...codes){return codes.some(c=>held.has(c))?1:0}
  function input(){
    return {gas:down('ArrowUp','KeyW')||pad.gas||0,brake:down('ArrowDown','KeyS')||pad.brake||0,
      handbrake:down('Space')||pad.handbrake,steer:(down('ArrowRight','KeyD')-down('ArrowLeft','KeyA'))||pad.steer||0}
  }
  function frame(dt,testInput,realTime=dt){
    const audible=testing?testFocus:document.hasFocus()
    if(audible)gamepad()
    const menu=status==='title'||status==='garage'||status==='config'||
      (origin!=='pause'||status==='mix')&&(status==='how'||status==='options'||status==='mix')
    const running=status==='driving'&&count<=0||status==='replay'&&!frozen
    sound.score(audible&&menu&&preview===null,audible&&running)
    elapsed+=dt
    frames++;span+=realTime
    if(status==='mix'&&preview!==null){
      preview+=dt
      if(preview>=5)stopPreview()
      else{sound.preview(preview,listenView);ui.sample(preview)}
    }
    if(span>=.5){
      fps=frames/span
      frames=span=0
    }
    if(status==='replay'){
      if(!frozen)replayTime=Math.min(replayTime+dt*(slowMotion?.25:1),trace.duration)
      if(jumpView&&replayTime>trace.bestJump.land+.78)jumpView=slowMotion=false
      if(replayTime>=trace.duration)frozen=true
      trace.seek(replayTime)
      world.draw(trace,replayTime,dt,false,false,false,finishView?'finish':jumpView?'jump':cameraMode===3)
      if(frozen||!audible)sound.mute()
      else{
        const mic=cameraMode===3?trackside(trace.me,world.camera.position,world.fixedCamera):trace.me
        sound.update(trace,cameraMode,replayTime,{listener:mic,rate:slowMotion?.25:1})
      }
      ui.replayTime(replayTime,trace.duration,cameraMode,frozen,slowMotion,finishView,jumpView?trace.bestJump.distance:0)
    }else if(status==='driving'){
      back=!!(down('ShiftLeft','ShiftRight')||pad.back)
      count-=dt
      const n=Math.max(0,Math.ceil(count))
      if(n<lastBeep&&n<=3){lastBeep=n;if(audible)sound.start(n)}
      if(count<0){
        const priorCharge=race.me.charge,priorClean=race.clean
        bank+=Math.min(dt,-count)
        const controls=testing&&testInput?testInput:input()
        while(bank>=STEP&&!race.done){
          race.step(demo?drive(race):controls);trace?.capture(race);bank-=STEP
        }
        if(!demo){
          if(priorCharge<1&&race.me.charge===1)sound.ready()
          else if(race.clean>priorClean)sound.pass(race.streak)
        }
        for(const e of race.events.splice(0)){
          if(e.type==='timing-start'){
            ui.toast('計測開始',1.2)
            sound.start(0)
          }else if(e.type==='practice-lap'){
            ui.toast('ここから1周を計測',1.65)
          }else if(e.type==='gate'){
            sound.gate(e)
            ui.gateFeedback(e,centerBonus)
          }else if(e.type==='lap'){
            if(!demo&&o.mode===1&&(!best()||e.t<best())){
              const before=available()
              records[o.assist]={time:e.t,ghost:e.record,sectors:e.sectors}
              if(o.ghost)race.ghost=e.record
              store('laps',records)
              ui.nodes.best.textContent=timeText(e.t)
              const reward=earned(before)
              ui.toast('NEW BEST　'+timeText(e.t)+(reward?'　新カラー　'+reward:''),3)
            }else{
              if(o.mode!==1)ui.nodes.best.textContent=timeText(sessionBest())
              ui.toast('LAP '+e.lap+'　'+timeText(e.t),2.8)
            }
          }else{
            const ref=records[o.assist]?.sectors?.[e.sector-1]
            const diff=e.t-ref
            ui.toast('SECTOR '+e.sector+'　'+timeText(e.t)+(o.mode===1&&ref?'　'+(diff>0?'+':'')+diff.toFixed(3)+' s':''))
          }
        }
        if(race.done){
          if(demo){start(true);return}
          const before=available()
          if(race.trial){
            const result=race.trial.result
            const prior=gateRecords[gateKey()]
            race.newRecord=isBetter(result,prior)
            if(race.newRecord){
              gateRecords[gateKey()]=result
              store('gates',gateRecords)
            }
            status='finish';sound.mute();sound.finish()
            document.body.classList.remove('play')
            race.reward=earned(before)
            ui.gateFinish(race,prior)
            return
          }
          trace?.mark(race)
          history.races++;history.clean+=race.clean
          history.podiums+=Number(race.rank<=3)
          history.wins+=Number(race.rank===1)
          race.newRecord=!history.best||race.fastest<history.best
          if(race.newRecord)history.best=race.fastest
          store('history',history)
          race.reward=earned(before)
          status='finish';sound.mute();sound.finish()
          document.body.classList.remove('play');ui.finish(race);return
        }
      }
      const jumpCam=demo&&!manual&&!back&&((race.me.s>175&&race.me.s<298)||(race.me.s>1948&&race.me.s<2064)||
        (race.me.s>3965&&race.me.s<4090)||(race.me.s>5030&&race.me.s<5140))
      if(demo){
        if(!manual){
          const cam=[0,1,2,0,1,0,2,1][Math.floor(race.elapsed/10)%8]
          world.setView(cam);o.view=cam
        }
        if(demoView!==(jumpCam?3:o.view)||!document.getElementById('demo').textContent){
          demoView=jumpCam?3:o.view
          const badge=document.getElementById('demo')
          badge.classList.toggle('inset',o.view===1&&!jumpCam)
          badge.innerHTML='<b>DEMO</b><span>'+(jumpCam?'ジャンプカメラ':labels.view[o.view])+'</span>'+
            '<button data-action="demo-view"><kbd>V</kbd>視点</button><button data-action="demo-end"><kbd>Esc</kbd>タイトル</button>'
        }
      }
      const demand=engineDemand(race.me,elapsed,count>0&&!demo?input().gas:0)
      race.me.displayRpm=demand.rpm
      world.draw(race,elapsed,dt,false,back,o.guide&&!hidden&&!demo,jumpCam?'jump':false)
      if(audible)sound.update(race,back?-1:jumpCam?3:o.view,elapsed,{
        drive:demand,listener:jumpCam?trackside(race.me,world.camera.position):race.me
      })
      ui.update(race,o,count,elapsed,dt,fps,hidden,back,jumpCam)
    }else if(status==='title'||status==='garage'||status==='config'||origin!=='pause'&&['options','how','mix'].includes(status)){
      world.draw(race,elapsed,dt,status==='garage'?'garage':true)
    }
  }
  function tick(now){
    const dt=(now-last)/1000
    last=now;frame(clamp(dt,.001,.12),null,dt)
    requestAnimationFrame(tick)
  }
  if(demoStart)start(true)
  else{
    title()
    if(o.musicVolume&&o.volume)sound.init().catch(()=>{})
  }
  if(!testing)requestAnimationFrame(tick)
  return {frame,key,action,get race(){return race},
    get audio(){if(testing)return sound},
    setTestSeed(value){if(testing)testSeed=value},
    setTestPad(value){if(testing)samplePad=value},
    setTestFocus(value){if(testing){testFocus=value;if(!value)deactivate()}},
    get state(){return {status,demo,count,o,s:race.me.s,rank:race.rank,clean:race.clean,contacts:race.contacts,passes:race.passes,
      audioMode:sound.motor?.node?'worklet':sound.motor?.loops?'samples':'waiting',preview}}}
}
