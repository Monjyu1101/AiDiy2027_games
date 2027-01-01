import {toCrest,road,wrap,trackMap,nextTurn,clamp,sectionAt} from '../sim/track.js'
import {timeText,paint,riders,grids,numbers,PUSH_DURATION} from '../sim/race.js'
import {stages,thresholds,centerBonus} from '../sim/gates.js'
import {practicePoints,rewindSeconds} from '../sim/practice.js'
import {liveries} from '../sim/liveries.js'
import {mixDefaults} from '../audio/sound.js'

export const labels={
  mode:['クイックレース','タイムアタック','フリー走行','ゲートチャレンジ'],
  title:['RACE','TIME ATTACK','FREE RUN','GATE RUN'],
  stage:stages.map(s=>s.name),
  point:practicePoints.map(p=>p.name),
  livery:liveries.map(p=>p.name),
  view:['チェイス','車内','ワイド'],
  tilt:['大きく','標準','控えめ','水平'],
  grid:grids.map(g=>g+' 台'),
  level:['ルーキー','スポーツ','エキスパート'],
  assist:['オートブレーキ','旋回アシスト','スポーツ'],
  quality:['軽量','標準','高画質','自動'],
  dusk:['昼の森','夕暮れ'],
  guide:['オフ','オン'],
  ghost:['オフ','オン'],
  runUp:['静止スタート','助走あり'],
  stats:['オフ','オン'],
  laps:['1 周','2 周','3 周','5 周']
}
export const rounds=[1,2,3,5]
const name={view:'視点',grid:'出走台数',level:'ライバルの強さ',assist:'運転サポート',quality:'画質',dusk:'時間帯',guide:'走行ライン',ghost:'ベストゴースト',stats:'FPS 表示',laps:'周回数',volume:'音量'}
Object.assign(name,{volume:'全体音量',engineVolume:'自分のマシン',rivalVolume:'ライバル',ambientVolume:'風・砂利・着地',cueVolume:'効果音・操作音',musicVolume:'メニューBGM'})
name.tilt='視点の傾き'
name.stage='区間'
name.point='練習開始地点'
name.runUp='スタート方式'
const root=document.getElementById('app')
const el=id=>document.getElementById(id)
const mark='<svg class="wing" viewBox="0 0 85 42" fill="currentColor" aria-hidden="true"><path d="M0 39 40 3H58L20 39zm30 0L65 3l8 13-21 2zM56 39l10-13h11l8 13z"/></svg>'
const homeIcon='<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>'
const sun='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4M4 4l3 3m10 10 3 3M4 20l3-3M17 7l3-3"/></svg>'
const sunset='<svg viewBox="0 0 24 24"><path d="M1 16h22M5 20h14M12 2v4M3 8l3 2m12 0 3-2M7 16a5 5 0 0 1 10 0"/></svg>'
const settings='<svg viewBox="0 0 24 24"><path d="M1 6h8m5 0h9M1 18h12m5 0h5M1 12h3m5 0h14"/><circle cx="11.5" cy="6" r="2.5"/><circle cx="6.5" cy="12" r="2.5"/><circle cx="15.5" cy="18" r="2.5"/></svg>'
const help='<svg viewBox="0 0 24 24"><path d="M8 12H3L1 18c-1 4 3 5 6 1l2-2h6l2 2c3 4 7 3 6-1l-2-9c-1-3-4-4-7-2h-4C7 5 4 6 3 9l-1 4M8 10v4m-2-2h4m5 1h2m0-3h2"/></svg>'
const flag='<svg viewBox="0 0 24 24"><path d="m4 22 4-20m0 2 5-1 5 2 4-1-2 10-4 1-5-2-5 1"/></svg>'
const arrow='<svg class="arrow" viewBox="0 0 30 16"><path d="M1 8h26M20 1l7 7-7 7"/></svg>'
const pad=n=>String(n).padStart(2,'0')
const garageIcon='<svg viewBox="0 0 24 24"><path d="M2 21V8l10-5 10 5v13M6 21V10h12v11M6 14h12M6 18h12"/></svg>'
const lock='<svg viewBox="0 0 24 24"><path d="M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>'
const reward=race=>race.reward?'<span class="reward">新カラー　'+race.reward+'</span>':''
const medalText=['—','銅','銀','金']
const medalLabel=n=>'<b class="medal m'+(n||0)+'">'+medalText[n||0]+'</b>'
const gateMarks=run=>run.gates.map((_,i)=>'<i class="g'+(run.marks[i]??(i===run.index?'next':'waiting'))+'"></i>').join('')
const btn=(action,content,cls='')=>'<button type="button" data-action="'+action+'" class="'+cls+'">'+content+'</button>'
const key=(k,n)=>'<span><kbd>'+k+'</kbd>'+n+'</span>'
const pts=trackMap(10)
const left=Math.min(...pts.map(p=>p.x)),top=Math.min(...pts.map(p=>p.z))
const width=Math.max(...pts.map(p=>p.x))-left,height=Math.max(...pts.map(p=>p.z))-top
const position=p=>[Math.round(p.x-left),Math.round(p.z-top)]
const mapPath=pts.map((p,i)=>(i?'L':'M')+position(p).join(' ')).join('')+'Z'
function splitsTable(race,best){
  const current=race.sectorTimes,prior=race.lastSectors,reference=best?.sectors
  function split(lap,i){
    return lap?.[i]===undefined?null:lap[i]-(i?lap[i-1]:0)
  }
  const rows=Array.from({length:4},(_,i)=>{
    const goal=split(reference,i)
    const cell=t=>t===null?'<span>—</span>':'<span class="'+(goal!==null&&t<goal?'faster':'')+'">'+t.toFixed(3)+'</span>'
    return '<b>S'+(i+1)+'</b>'+cell(split(current,i))+cell(split(prior,i))+cell(goal)
  })
  return '<div class="sectorTable"><b>区間 (秒)</b><b>走行中</b><b>前の周</b><b>ベスト周</b>'+
    rows.join('')+'<b>合計</b><span>'+timeText(race.lapTime)+'</span><span>'+
    timeText(race.times.at(-1))+'</span><span>'+timeText(best?.time)+'</span></div>'
}
function gateMap(course){
  const points=pts.slice(Math.floor(course.start/10),Math.ceil(course.gates.at(-1).s/10)+1)
  const line=points.map(p=>position(p).join(',')).join(' ')
  const gates=course.gates.map(g=>{
    const [x,z]=position(road(g.s))
    return '<circle cx="'+x+'" cy="'+z+'" r="23" fill="#f7fffe" stroke="#0b1423" stroke-width="8"/>'
  }).join('')
  return '<polyline points="'+line+'" fill="none" stroke="#c4fa39" stroke-width="28"/>'+gates
}
function startMarker(point){
  const [x,z]=position(road(point.s))
  return '<circle cx="'+x+'" cy="'+z+'" r="48" fill="#72fbff" stroke="#071325" stroke-width="15"/>'+
    '<circle cx="'+x+'" cy="'+z+'" r="70" fill="none" stroke="#fff" stroke-width="8"/>'
}
function map(actors=[],large=false,course=null,point=null){
  const s=large?14:22
  return '<svg class="track" viewBox="-80 -80 '+(width+160)+' '+(height+160)+'" stroke-linejoin="round">'+
    '<path d="'+mapPath+'" stroke="#0a101f" opacity=".65" stroke-width="'+s*2.55+'" fill="none"/>'+
    '<path d="'+mapPath+'" fill="none" stroke="'+(course?'#697e95':large?'#c2fa42':'#f6f9ff')+'" stroke-width="'+s+'"/>'+
    (course?gateMap(course):'')+
    '<path d="M'+position(pts[0]).join(' ')+'l-10 -61 21 121" stroke="#fff" stroke-width="30"/>'+
    (point?startMarker(point):'')+
    actors.slice().reverse().map(b=>'<circle id="r'+b.id+'" fill="'+(b.id===0?'#caff32':paint[b.id])+'" stroke="#101421" stroke-width="14" r="'+(b.id?30:48)+'"/>').join('')+
    '</svg>'
}
export class UI{
  constructor(action){
    this.action=action
    root.addEventListener('click',e=>{
      const button=e.target.closest('button')
      if(e.target.closest('.slider'))return
      if(button)this.action(button.dataset.action,Number(e.target.closest('[data-step]')?.dataset.step||1))
    })
    const adjust=e=>{
      const bar=e.target.closest('.slider')
      if(!bar)return
      const box=bar.getBoundingClientRect()
      const value=5*Math.round(clamp((e.clientX-box.left)/box.width,0,1)*20)
      const item=bar.closest('button')
      if(item.getAttribute('aria-valuenow')!==String(value))this.action('set-'+bar.dataset.channel,value)
    }
    root.addEventListener('pointerdown',e=>{
      const bar=e.target.closest('.slider')
      if(!bar||e.button!==0||!e.isPrimary)return
      this.select(this.items.indexOf(bar.closest('button')))
      bar.setPointerCapture(e.pointerId)
      adjust(e)
    })
    let cursor
    root.addEventListener('pointermove',e=>{
      if(e.target.hasPointerCapture?.(e.pointerId)&&e.target.matches('.slider')){
        adjust(e)
        return
      }
      // A menu transition can put a different item under a stationary mouse.
      // Keyboard and pad focus should stay put until the pointer actually moves.
      const moved=e.movementX||e.movementY||cursor&&(cursor.x!==e.clientX||cursor.y!==e.clientY)
      cursor={x:e.clientX,y:e.clientY}
      if(!moved)return
      const b=e.target.closest('button')
      if(b&&this.items?.includes(b)&&this.items[this.index]!==b)this.select(this.items.indexOf(b))
    })
    this.hud=false
    this.toastTimer=0
  }
  render(html,focus=0,onSelect=null){
    this.onSelect=onSelect
    root.innerHTML=html
    this.items=[...root.querySelectorAll('button')]
    this.hud=false
    this.select(focus)
  }
  select(i){
    if(!this.items?.length)return
    if(this.items[this.index])this.items[this.index].classList.remove('selected')
    this.index=wrap(i,this.items.length)
    this.items[this.index].classList.add('selected')
    this.onSelect?.(this.index)
  }
  key(key){
    const a=this.items?.[this.index]?.dataset.action
    if(key==='ArrowDown'||key==='Tab')this.select(this.index+1)
    if(key==='ArrowUp')this.select(this.index-1)
    if(a&&(key==='Enter'||key==='Space'))this.action(a,1)
    if(a&&(key==='ArrowLeft'||key==='ArrowRight')){
      const step=key==='ArrowLeft'?-1:1
      if(a.startsWith('opt-')||a==='dusk'||a==='listen-view')this.action(a,step)
      else if(a.startsWith('livery-'))this.select(wrap(this.index+step,liveries.length))
      else if(a.startsWith('pick-')){
        const index=Number(a.slice(5))
        this.select(this.index-index+wrap(index+step,stages.length))
      }
    }
  }
  title(o,newColor=false){
    this.render(`<section class="home">
      <div class="brand">${mark} <b>SUZUKA RALLY</b><i></i> ASTRA　#63</div>
      <div class="location"><span class="japan"></span> SUZUKA <em>/</em> JAPAN</div>
      <main>
        <h1 class="wordmark"><span>鈴鹿</span><span>ラリー</span></h1>
        <div class="circuit"><b>鈴鹿・森林ステージ</b><i></i> ダート　5.821 km</div>
        <div class="choices">
          ${labels.mode.map((m,i)=>btn('mode'+i,'<small>0'+(i+1)+'</small><b>'+m+'</b><span>'+labels.title[i]+'</span>'+arrow,'choice')).join('')}
        </div>
      </main>
      <div class="quick">
        ${btn('dusk',(o.dusk?sunset:sun)+labels.dusk[o.dusk]+'<span>›</span>')}
        ${btn('garage',garageIcon+'ガレージ'+(newColor?'<i>NEW</i>':''))}
        ${btn('options',settings+'設定')}${btn('how',help+'操作方法')}
        ${btn('demo','デモ走行')}${btn('quit','終了')}
      </div>
      <div class="footerKeys">${key('↑ ↓','選択')}${key('Enter','決定')}${key('F11','全画面')}</div>
    </section>`,o.mode)
  }
  garage(o,available,preview){
    const rows=liveries.map((p,i)=>{
      const chip='<i style="--body:'+p.body+';--accent:'+p.accent+'"></i>'
      const caption=i===o.livery?'使用中':available[i]?'':lock+p.goal
      return btn('livery-'+i,chip+'<b>'+p.name+'</b><span>'+caption+'</span>','colorChoice'+(available[i]?'':' locked'))
    }).join('')
    this.render(`<section class="home garage">
      <div class="brand">${mark}<b>SUZUKA RALLY</b><i></i> GARAGE</div>
      <div class="location">#${numbers[0]} <em>/</em> Astra</div>
      <main>
        <div class="pre">ボディカラー　 /　${available.filter(Boolean).length} 色使用可能</div>
        <h1>GARAGE</h1>
        <div class="paintList">${rows}</div>
        <p id="paintInfo"></p>
      </main>
      <div class="quick">${btn('back','‹　戻る　<kbd>Esc</kbd>')}${btn('pose','<kbd>V</kbd> 展示アングル　<em id="poseName">展示</em>　›')}</div>
      <div class="footerKeys">${key('↑ ↓','プレビュー')}${key('Enter','この色を使う')}</div>
    </section>`,o.livery,i=>{
      if(!liveries[i])return
      const index=i
      preview(index)
      el('paintInfo').textContent=available[index]?'カラーによる性能差はありません。':liveries[index].goal+'すると使えます。'
    })
  }
  showPose(name){el('poseName').textContent=name}
  option(id,o){
    const value=id in mixDefaults?o[id]+' %':labels[id][o[id]]
    return btn('opt-'+id,'<label>'+name[id]+'</label><i data-step="-1">‹</i><b>'+value+'</b><i data-step="1">›</i>','option')
  }
  config(o,best,idx=0,history={}){
    const race=o.mode===0,tt=o.mode===1
    const notes=[grids[o.grid]+'台で順位を競います。',o.runUp?'計測ラインの185 m手前から走行。カウント中に加速を押し、ライン通過で計測開始。':'周回は無制限です。1周目から自己ベストを狙うなら「助走あり」を選べます。','順位や時間を気にせず、鈴鹿を自由に走れます。']
    const point=o.mode===2?practicePoints[o.point]:null
    const opts=[...race?['laps','grid','level']:tt?['runUp','ghost']:['point'],'assist','dusk','guide','view']
    const tips=['コーナー手前で自動減速。左右の操作でラインを選ぼう。','旋回を軽く補助。減速は自分のタイミングで。','補助は最小限。ブレーキとハンドルを自分で調整。']
    this.render(`<section class="veil"><div class="setup">
      <div class="pre">${mark}　SESSION　 /　0${o.mode+1}</div>
      <h1>${labels.title[o.mode]}</h1>
      <div class="pagecolumns">
        <div class="courseInfo">
          <div class="trackHeader"><span class="japan"></span>鈴鹿・森林ステージ <small>5.821 km</small></div>
          ${map([],true,null,point)}
          <p>${notes[o.mode]}${race?'<br>追走やクリーンパスでゲージをため、直線で <strong>E</strong> を押すと加速。':''}</p>
          ${race||tt?'<div class="best"><span>'+labels.title[o.mode]+'　/　BEST</span><b>'+timeText(tt?best:history.best)+'</b></div>':'<p>水色の丸からスタート。走行中に <strong>Q / LB</strong> で'+rewindSeconds+'秒戻り、苦手なカーブを何度でも練習できます。<br>この走行は自己ベストに影響しません。</p>'}
          ${race?'<div class="career"><span>レース<b>'+history.races+'</b></span><span>優勝<b>'+history.wins+'</b></span><span>表彰台<b>'+history.podiums+'</b></span><span>クリーンパス<b>'+history.clean+'</b></span></div>':''}
        </div>
        <div class="options">
          ${btn('start',flag+'走行開始'+arrow,'start')}
          ${opts.map(id=>this.option(id,o)).join('')}
          <p>${tips[o.assist]}</p>
        </div>
      </div>
      ${this.bottom()}
    </div></section>`,idx)
  }
  gateConfig(o,records,idx=0){
    const course=stages[o.stage],total=course.gates.length
    const best=records[o.assist+'-'+o.stage]
    const goal=thresholds(total)
    this.render(`<section class="veil"><div class="setup gateSetup">
      <div class="pre">${mark}　ゲートチャレンジ　 /　${pad(o.stage+1)}　CIRCUIT</div>
      <h1>GATE <em>RUN</em></h1>
      <div class="pagecolumns">
        <div class="courseInfo">
          <div class="trackHeader">${course.name}<small>${((course.gates.at(-1).s-course.start)/1000).toFixed(3)} km</small></div>
          ${map([],true,course)}
          <div class="targets">${goal.map((n,i)=>'<div>'+medalLabel(i+1)+n+' 本</div>').join('')}</div>
          <p>${course.focus}</p>
          <div class="best"><span>自己ベスト</span>${best?medalLabel(best.medal)+'<b>'+best.hits+' / '+total+'　'+timeText(best.adjusted)+'</b>':'<span>未走行</span>'}</div>
        </div>
        <div class="options">
          ${btn('start',flag+'チャレンジ開始'+arrow,'start')}
          ${['stage','assist','dusk','guide','view'].map(id=>this.option(id,o)).join('')}
          <p>黄緑のゲートを狙おう。中央の水色を通ると <strong>−${centerBonus} 秒</strong>。<br>通過本数が多いほど上位。同数ならタイムで競います。</p>
          <div class="collection">${stages.map((s,i)=>btn('pick-'+i,pad(i+1)+medalLabel(records[o.assist+'-'+i]?.medal),o.stage===i?'current':'')).join('')}</div>
        </div>
      </div>${this.bottom()}</div></section>`,idx)
  }
  gateFinish(race,best){
    const run=race.trial,r=run.result,n=run.gates.length,stage=race.options.stage
    const next=stages[(stage+1)%stages.length]
    const label=['FINISH','BRONZE','SILVER','GOLD'][r.medal]
    const hint=r.centers===n?'全ゲートを中央で通過！':r.medal===3?'全ゲート通過！':('あと '+(thresholds(n)[r.medal]-r.hits)+' 本で'+medalText[r.medal+1]+'メダル')
    this.render(`<section class="veil"><div class="setup gateFinish">
      <div class="pre">${mark}　GATE RUN　 /　${run.course.name}${reward(race)}</div>
      <h1 class="m${r.medal}">${label} <span>${r.hits} / ${n}</span></h1>
      <div class="pagecolumns">
        <div class="scorecard">
          <div class="gateLead">${hint}</div>
          <div class="marks">${gateMarks(run)}</div>
          <div class="legend"><span>中央 ${r.centers}</span><span>通常 ${r.hits-r.centers}</span><span>ミス ${n-r.hits}</span></div>
          <div class="best">最長連続通過<b>${r.longest} 本</b></div>
          <div class="best">走行タイム<b>${timeText(r.time)}</b></div>
          <div class="best">中央通過ボーナス<b>−${(r.centers*centerBonus).toFixed(1)} s</b></div>
        </div>
        <div class="raceData">
          <div>${race.newRecord?'NEW BEST':'記録'}<b>${timeText(r.adjusted)}</b></div>
          <div>${race.newRecord?'これまでのベスト':'自己ベスト'}<b>${best?best.hits+' 本　'+timeText(best.adjusted):'—'}</b></div>
          ${btn('restart','もう一度走る'+arrow,'start')}
          ${btn('next-stage','次へ　'+next.name,'plain')}
          ${btn('stage-select','区間を選ぶ','plain')}
          ${btn('home','タイトルに戻る','plain')}
        </div>
      </div></div></section>`)
  }
  gateFeedback(e,bonus){
    this.toast(e.center?'中央通過　−'+bonus+' 秒':e.hit?'ゲート通過　×'+e.streak:'ミス',1.04)
    this.nodes.message.className=e.center?'perfect':e.hit?'clear':'miss'
  }
  bottom(){
    return '<div class="bottom">'+btn('back','‹　戻る　<kbd>Esc</kbd>')+'<div>'+key('↑ ↓','選択')+key('← →','変更')+key('Enter','決定')+'</div></div>'
  }
  options(o,idx=0){
    this.render(`<section class="veil"><div class="dialog">
      <div class="pre">${mark}　SYSTEM</div>
      <h1>SETTINGS</h1><div class="options">
      ${['quality','view'].map(k=>this.option(k,o)).join('')}
      ${btn('mix','サウンド <b>音量 '+o.volume+' %　›</b>','plain')}
      ${['tilt','guide','stats'].map(k=>this.option(k,o)).join('')}
      ${btn('fullscreen','全画面の切り替え <kbd>F11</kbd>','plain')}
      </div>
      <p>自動画質では、描画の負荷に合わせて解像度と影を調整します。</p>
      ${this.bottom()}</div></section>`,idx)
  }
  mixer(o){
    const slider=id=>`<button class="option" data-action="opt-${id}" role="slider" aria-label="${name[id]}" aria-valuenow="${o[id]}" aria-valuemin="0" aria-valuemax="100">
      <label>${name[id]}</label><i data-step="-1">‹</i><span class="slider" data-channel="${id}"><em style="width:${o[id]}%"></em></span><b>${o[id]} %</b><i data-step="1">›</i></button>`
    this.render(`<section class="veil"><div class="dialog mixer">
      <div class="pre">${mark}　SYSTEM　/　サウンド</div>
      <h1>SOUND</h1>
      <div class="options">
        ${Object.keys(mixDefaults).map(slider).join('')}
        ${btn('listen-view','<label>試聴位置　<kbd>V</kbd></label><i>‹</i><b id="listenView"></b><i>›</i>','option')}
        ${btn('listen','<span id="sampleText">走行音を試聴　5秒</span><span id="samplePhase"></span><i id="sampleProgress"></i>'+arrow,'start')}
      </div>
      <p>← → またはバーのドラッグで調整　／　試聴中も変更できます</p>
      ${btn('back','‹　設定に戻る　<kbd>Esc</kbd>','plain')}
    </div></section>`)
  }
  setLevel(id,value){
    const bar=root.querySelector(`[data-channel="${id}"]`)
    bar.querySelector('em').style.width=value+'%'
    bar.nextElementSibling.textContent=value+' %'
    bar.closest('button').setAttribute('aria-valuenow',value)
  }
  listenView(view){
    el('listenView').textContent=view===1?'車内':'車外'
  }
  sample(t){
    const phase=t===null?'':t<1.87?'加速':t<3.14?'追い抜き':t<3.78?'ジャンプ':t<4.2?'着地':'減速'
    const label=el('samplePhase')
    if(!label)return
    if(label.textContent!==phase){
      el('sampleText').textContent=t===null?'走行音を試聴　5秒':'試聴を停止'
      label.textContent=phase
    }
    el('sampleProgress').style.transform='scaleX('+(t||0)/5+')'
  }
  help(){
    const rows=[['加速','W  /  ↑','RT'],['ブレーキ','S  /  ↓','LT'],['サイドブレーキ','Space','A'],['左・右に切る','A D  /  ← →','左スティック'],['レースでプッシュ','E','LB'],['フリーで'+rewindSeconds+'秒戻る','Q','LB'],['視点切り替え','V','Y'],['後方確認','Shift','RB'],['コースに復帰','R','X'],['一時停止','Esc  /  P','START'],['表示の切り替え','H','十字キー上']]
    this.render(`<section class="veil"><div class="dialog">
      <div class="pre">${mark}　操作方法</div>
      <h1>CONTROLS</h1><div class="manual">
      ${rows.map(([a,b,c])=>'<div><span>'+a+'</span><b>'+b+'</b><em>'+c+'</em></div>').join('')}</div>
      <p>黄色い標識の先はジャンプ。進路を合わせて加速しよう。旋回中にサイドブレーキを短く引くと後輪が滑ります。追走やクリーンパスでゲージをため、満タンで加速中に E か LB でプッシュ。</p>
      ${btn('back','‹　戻る　<kbd>Esc</kbd>','plain')}</div></section>`)
  }
  pause(race,best,reason){
    this.render(`<section class="veil"><div class="dialog pause">
      <div class="pre">${mark}　${labels.mode[race.options.mode]}</div>
      <h1>PAUSE</h1>
      ${reason?'<div class="padAlert">'+reason+'</div>':''}
      <div class="pauseInfo">${race.trial?'通過 '+race.trial.hits+' / '+race.trial.gates.length:'LAP '+pad(race.me.lap)}　　${timeText(race.displayTime)}　　${sectionAt(race.me.s).name}</div>
      ${race.options.mode===1?splitsTable(race,best):''}
      ${btn('resume','再開'+arrow,'start')}${btn('restart','リスタート','plain')}
      ${btn('options','設定','plain')}${btn('how','操作方法','plain')}
      ${race.trial?btn('stage-select','区間を選ぶ','plain'):''}
      ${race.practice?btn('point-select','練習開始地点を選ぶ','plain'):''}
      ${btn('home','タイトルに戻る','plain')}
      </div></section>`)
  }
  finish(race){
    const rank=race.rank
    this.render(`<section class="veil"><div class="setup">
      <div class="pre">${mark}　RACE RESULTS　/　鈴鹿・森林ステージ${reward(race)}</div>
      <h1>${rank===1?'VICTORY':'FINISH'} <em>P${rank}</em></h1>
      <div class="pagecolumns">
        <div class="standings" style="--rows:${race.all.length}">${race.standings.map((b,i)=>'<div class="'+(b.id?'':'player')+'"><span>'+pad(i+1)+'</span><i style="background:'+(b.id?paint[b.id]:liveries[race.options.livery||0].body)+'"></i><b>'+riders[b.id]+'</b><em>'+(b.finished?timeText(b.finished):'−'+Math.round(race.me.s-b.s)+' m')+'</em></div>').join('')}</div>
        <div class="raceData">
          <div>TOTAL TIME<b>${timeText(race.me.finished)}</b></div>
          <div>${race.newRecord?'NEW BEST':'BEST LAP'}<b>${timeText(race.fastest)}</b></div>
          <div>TOP SPEED<b>${Math.round(race.topSpeed*3.6)} km/h</b></div>
          <div>最長ジャンプ<b>${race.me.recordJump.toFixed(1)} m</b></div>
          <div>クリーンパス / 追い抜き<b>${race.clean} / ${race.passes}</b></div>
          ${btn('restart','もう一度走る'+arrow,'start')}${btn('watch','リプレイを見る','plain')}${btn('home','タイトルに戻る','plain')}
        </div>
      </div></div></section>`)
  }
  replay(trace){
    const ticks=trace.moments.slice(1).map(s=>'<em style="left:'+(100*s/trace.duration)+'%"></em>').join('')
    const finish=(trace.bestJump?'J　最長ジャンプ　　':'')+(trace.hasFinish?'F　ゴール前　　':'')
    this.render('<div id="theater"><div class="pre">'+mark+'　REPLAY　<span id="angle"></span><b id="rate"></b></div><div class="timeline">'+ticks+'<i></i></div><div class="playback"><b></b><span>Space　再生 / 停止　　↑ ↓　見どころ　　← →　5秒移動　　S　速度　　'+finish+'V　視点　　Esc　戻る</span></div></div>')
  }
  replayTime(t,duration,cam,paused,slow,finish,jump){
    el('angle').textContent=finish?'ゴール前':jump?'最長ジャンプ　'+jump.toFixed(1)+' m':cam===3?'シネマ':labels.view[cam]
    el('rate').textContent=slow?'× 0.25':''
    root.querySelector('.timeline i').style.transform='scaleX('+t/Math.max(.01,duration)+')'
    root.querySelector('.playback b').textContent=(paused?'Ⅱ　':'▶　')+timeText(t).slice(0,-2)+'  /  '+timeText(duration).slice(0,-2)
  }
  driving(race,o,best){
    const racing=race.options.mode===0,trial=race.trial
    root.innerHTML=`<section id="hud">
      <div class="position">${racing?'<div><label>POS</label><b id="place"></b> / '+race.all.length+'</div>':''}
        <div><label>${trial?'通過':'LAP'}</label><b id="lap">1</b> / ${trial?trial.gates.length:racing?race.options.laps:'∞'}</div></div>
      ${trial?'<div id="gateNav"><div id="gateTrail" class="marks"></div><div id="target"></div></div>':''}
      ${race.practice?'<div id="rewind">Q / LB　'+rewindSeconds+' 秒戻る</div>':''}
      <div class="timing"><span id="clockTitle">${trial?'記録':'LAP TIME'}</span><b id="timer"></b><span>BEST</span><em id="best">${timeText(best)}</em></div>
      ${race.options.mode===1&&o.ghost?'<div id="delta" hidden>自己ベスト比 <b id="gap"></b></div>':''}
      <div class="map">${map(race.all)}<div><i></i><span id="section"></span></div></div>
      <div id="meter"><div class="rpm"><i id="rpm"></i></div><div class="speed"><span id="gear"></span><b id="speed"></b><small>km/h</small></div><div class="pedals"><i id="brake"></i><i id="gas"></i></div></div>
      ${racing&&!race.options.demo?'<div id="push"><div><b>PUSH</b><span id="pushLabel"></span></div><div class="charge"><i id="power"></i></div></div><div id="pass"></div>':''}
      <div id="turn"></div><div id="flight" hidden></div><div id="hint"></div><div id="duel"></div>
      <div id="leftWarn">❮</div><div id="rightWarn">❯</div>
    </section><div id="message"></div><div id="count"></div><div id="fps"></div>`
    this.items=[]
    this.hud=true
    this.toastTimer=0
    this.nodes=Object.fromEntries([...root.querySelectorAll('[id]')].map(n=>[n.id,n]))
    this.marks=race.all.map(b=>el('r'+b.id))
    this.mode=race.options.mode
    this.lastMap=-1
  }
  toast(msg,t=1.85){
    if(!this.hud)return
    this.nodes.message.className=''
    this.nodes.message.textContent=msg;this.toastTimer=t
  }
  update(race,o,count,t,dt,fps,hidden,back,jumpCam=false){
    const h=this.nodes,b=race.me
    h.hud.hidden=h.message.hidden=hidden||back
    h.fps.textContent=o.stats?Math.round(fps)+' FPS':''
    const marker=count>0?Math.min(3,Math.ceil(count)):count>-.8?0:-1
    if(h.count.dataset.value!==String(marker)){
      h.count.dataset.value=String(marker)
      h.count.innerHTML=marker>0?'<b>'+marker+'</b><div>W / ↑　加速　　 A D / ← →　旋回　　 V　視点</div>':marker===0?'<b class="go">GO</b>':''
    }
    this.toastTimer=Math.max(0,this.toastTimer-dt)
    if(!this.toastTimer)h.message.textContent=''
    if(hidden||back)return
    h.meter.hidden=o.view===1&&!jumpCam
    h.hud.classList.toggle('cabin',h.meter.hidden)
    if(h.place)h.place.textContent=race.rank
    const trial=race.trial
    h.lap.textContent=trial?trial.hits:race.practice?.intro?'–':b.lap
    if(race.practice)h.clockTitle.textContent=race.practice.intro?'走行時間':'LAP TIME'
    h.timer.textContent=timeText(race.displayTime)
    if(trial&&trial.next){
      if(h.gateTrail.dataset.count!==String(trial.index)){
        h.gateTrail.dataset.count=String(trial.index)
        h.gateTrail.innerHTML=gateMarks(trial)
      }
      h.target.textContent='GATE '+pad(trial.index+1)+'　'+Math.ceil(trial.next.s-b.s)+' m'
    }
    h.speed.textContent=Math.round(b.v*3.6)
    h.gear.textContent=b.gear
    const revs=b.displayRpm??b.rpm
    h.rpm.style.transform='scaleX('+clamp(revs/8100,0,1)+')'
    h.rpm.style.backgroundColor=revs>7350?'#ff4244':''
    h.brake.style.transform='scaleX('+b.brake+')'
    h.gas.style.transform='scaleX('+b.gas+')'
    if(h.push){
      const ready=b.charge>=1,active=b.push>0
      h.push.className=active?'active':ready?'ready':b.slip>.45?'draft':''
      h.pushLabel.textContent=active?'加速中　'+b.push.toFixed(1)+' s':ready?'E / LB　発動':b.slip>.45?'追走中':'追走でチャージ'
      h.power.style.transform='scaleX('+(active?b.push/PUSH_DURATION:b.charge)+')'
      h.pass.hidden=!race.streak||race.elapsed-race.lastClean>1.85
      if(!h.pass.hidden)h.pass.textContent='クリーンパス　×'+race.streak
    }
    if(t-this.lastMap>.06){
      for(let o of race.all){
        const [x,z]=position(road(o.s))
        const n=this.marks[o.id]
        n.setAttribute('cx',x);n.setAttribute('cy',z)
      }
      const current=sectionAt(b.s)
      h.section.textContent=current.name
      if(h.delta){
        const gap=race.ghostDelta()
        h.delta.hidden=gap===null
        if(gap!==null){
          h.gap.textContent=(gap<0?'−':'+')+Math.abs(gap).toFixed(2)+' s'
          h.delta.classList.toggle('ahead',gap<=0)
        }
      }
      if(!this.mode){
        let left=false,right=false,ahead=null,behind=null
        for(let o of race.all){
          if(o===b||o.finished)continue
          const diff=o.s-b.s
          if(diff>=0&&(!ahead||ahead.s>o.s))ahead=o
          if(diff<0&&(!behind||behind.s<o.s))behind=o
          if(diff>-4.5&&diff<1&&Math.abs(o.d-b.d)<5){
            if(o.d>b.d)right=true
            else left=true
          }
        }
        h.leftWarn.hidden=!left;h.rightWarn.hidden=!right
        const row=(o,dir)=>o?'<div><i style="background:'+paint[o.id]+'"></i><span>'+dir+'　'+riders[o.id]+'</span><b>'+Math.abs(o.s-b.s).toFixed(1)+' m</b></div>':''
        h.duel.innerHTML=row(ahead,'▲')+row(behind,'▼')
      }else h.leftWarn.hidden=h.rightWarn.hidden=true
      const next=nextTurn(b.s)
      const ahead=next?next.s-wrap(b.s):Infinity
      if(next&&ahead<Math.max(135,b.v*3.9)&&(!trial||next.s<trial.gates.at(-1).s)){
        h.turn.textContent=(road(next.s).k<0?'↰　':'↱　')+next.name+'　 '+Math.round(ahead)+' m'
      }else h.turn.textContent=''
      this.lastMap=t
    }
    const flying=b.flight>.12&&b.apex>.16&&b.air>.035
    const distance=toCrest(b.s)
    const preview=distance<Math.max(58,b.v*2.6)&&distance>4&&b.v>11
    h.flight.hidden=!(flying||b.jumpAge<1.56||preview)
    if(!h.flight.hidden){
      h.flight.className=flying?'air':b.jumpAge<1.56?'land':''
      const value=flying?(b.s-b.takeoff).toFixed(1):b.jumpAge<1.56?b.jump.toFixed(1):Math.floor(distance/5)*5
      h.flight.textContent=(flying?'AIR　':b.jumpAge<1.56?'着地　':'ジャンプまで　')+value+' m'
    }
    const warn=o.guide&&o.assist!==0&&b.v>road(b.s+b.v*.52).safe+.8
    h.hint.classList.toggle('braking',!!warn)
    h.hint.textContent=race.runUp?'計測開始まで　'+Math.ceil(-b.s)+' m':b.off?'コースアウト':b.hit>.1?'接触':warn?'ブレーキ':Math.abs(b.slide)>.32&&!b.air?'DRIFT':b.brake>.23&&o.assist===0?'減速中':b.slip>.5&&!h.push?'SLIPSTREAM':''
  }
}
