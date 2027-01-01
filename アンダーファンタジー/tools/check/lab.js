import {World} from '../../src/sim/world.js'
import {journey,depart} from '../../src/sim/journey.js'
import {Profile,validSave} from '../../src/profile.js'
import {DT} from '../../src/sim/keys.js'
import {Guide} from '../../src/sim/guide.js'
import {checkAudio,mix} from './pilot.js'

export function laboratory(app) {
  app.sandbox=true
  const log=[]
  const events=app.events.bind(app)
  app.events=arr=>{for(const e of arr) log.push(e);events(arr)}
  return {app,log,validSave,checkAudio,mix,clean(persistent=false) {
    const memory=new Map()
    const store=persistent?localStorage:{
      getItem:key=>memory.get(key),setItem:(k,v)=>memory.set(k,v)
    }
    app.sandbox=false
    app.profile=new Profile(store)
    app.settings=app.profile.settings
    app.audio.volume()
    app.home()
    log.length=0
  },leg(){
    const g=app.game,guide=new Guide()
    if(!g.rematch||app.page!=='play')throw Error('not in a trial room')
    for(let i=0;i<24000&&g.state==='play';i++) {
      g.step(guide.drive(g))
      if(g.data.hp<=5&&g.data.hp>0)g.buy('milk')
      g.read()
    }
    app.advance(0)
    return [app.page,g.data.hp,g.data.stats.damage,app.race?.score]
  },step(n) {
    for(let i=0; i<n && app.page==='play';i++) {
      app.game.step(app.input.sample())
      app.events(app.game.read())
      if(i%8===7 || i===n-1) app.draw(DT*(i%8+1))
    }
    if(app.page==='play') app.advance(0)
  },page(name) {
    app.home()
    if(name==='home') return
    if(['books','guide','settings','choose'].includes(name)) {
      app.push(name)
      return
    }
    const p=journey()
    p.unlocked=11;p.cleared=[0,1,2,3,4,5,6,7,8,9,10]
    if(name==='award'){depart(p,2);p.run.result=true}
    p.gold=p.stats.gold=42
    p.stars[0]=5;p.stars[1]=1
    p.levels.blade=1
    p.run.income=42;p.run.time=79.6
    if(name==='pins')p.gold=p.stats.gold=500
    const trial=['ending','finish','race','trial','split','lost-race','won','tiara'].includes(name)
    if(trial) {
      p.complete=true
      p.cleared.push(11)
      p.stars=p.stars.map((v,i)=>i%3===2?0:7)
      p.gold=p.stats.gold=765
      Object.assign(p.levels,{blade:5,heart:4,wand:4,fairy:3,magnet:3,bell:3,wing:2,cape:3})
      p.hp=18
      p.outfit=5
      p.catalog=8191
      if(name==='tiara')p.rush={wins:1,best:91.25}
    }
    if(['atlas','records','giant','keeper','dragon','wing','bug'].includes(name))p.catalog=4095
    app.start(p)
    if(trial){
      if(name==='tiara'){app.photo.enter();return}
      if(name==='ending'){app.push('ending');return}
      app.push('map','race')
      if(name==='finish')return
      app.act('race')
      if(name==='race')return
      app.act('race-go')
      if(name==='trial'){app.draw(0);return}
      if(name==='lost-race'){
        app.game.h.invincible=0
        app.game.hurt(50,1,'test')
        app.advance(0)
        return
      }
      const end=name==='split'?1:4
      for(let i=0;i<end;i++){
        if(i>0)app.act('next')
        const g=app.game,p=g.data
        p.run.time=12.18+i*4.75;p.stats.time+=p.run.time;p.stats.damage++
        g.arena=true
        g.strike(g.boss,9000,'test')
        g.h.x=g.map.exit;g.h.y=g.map.exitY;g.clear()
        app.advance(0)
      }
      return
    }
    const show={giant:10,keeper:7,dragon:12,wing:2,bug:6}[name]
    if(show!=null){if(name==='dragon')p.catalog=8191;app.push('atlas','beast-'+show);return}
    if(name==='pins'){app.push('shop');app.act('rack');return}
    if(name==='preview'){
      app.push('shop','item-wing')
      app.act('preview')
      check.step(48)
      return
    }
    if(name!=='play'&&name!=='award')app.push(name)
  },shot(index=0,x=2.6,y=0,options={}) {
    app.front('play')
    const p=journey()
    p.unlocked=index
    depart(p,index)
    const g=app.game=new World(p)
    app.hud.reset()
    Object.assign(g.h,{x,y,...options.body})
    if(g.boss && x>=g.map.bossRoom.trigger) {
      g.arena=true
      Object.assign(g.boss,{x:26.4,state:'rest',wait:.7,step:options.time??1.5,...options.foe})
    }
    if(options.levels)Object.assign(p.levels,options.levels)
    if(options.outfit!=null)p.outfit=options.outfit
    if(options.pin) {
      p.pin=options.pin
      if(p.pin==='hour') {g.frozen=1.32;g.clockWait=11.32;g.holdTime=.68}
      if(p.pin==='echo')g.shoot('echo',x+2.7,y+.94,11.5,0,{r:.57,ally:true,life:.41,contacts:[]})
    }
    app.view.draw(g,0,options.time??1.25,{snap:true,...options})
    app.hud.draw(0)
    const v=app.view
    return {x:v.cx,y:v.cy,h:v.height,...v.renderer.info.render}
  }}
}
