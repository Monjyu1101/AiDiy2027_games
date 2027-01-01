import {pageHTML} from './pages.js'
import {symbols} from './icons.js'
import {describe} from './shop.js'
import {tesseract} from './brand.js'
import {mod} from '../math.js'
import {GOODS} from '../sim/items.js'
import {PINS} from '../sim/charms.js'
import {SPECIES} from '../sim/album.js'
import {exhibit,logEntry} from './journal.js'

export class Menu {
  constructor(app) {
    this.app=app
    this.ui=document.querySelector('#ui')
    document.body.insertAdjacentHTML('afterbegin',symbols())
    this.buttons=[]
    this.current=''
    this.ui.addEventListener('pointermove',e=>{
      if(this.app.demo || this.chosen || e.pointerType==='touch' || !e.movementX&&!e.movementY) return
      const b=e.target.closest('[data-id]')
      if(!b||b.disabled)return
      if(this.buttons.includes(b)) this.focus(b.dataset.id)
    })
    this.ui.addEventListener('click',e=>{
      const b=e.target.closest('[data-id]')
      if(!b||b.disabled)return
      if(this.app.demo){this.app.takeOver();return}
      const id=b.dataset.id,app=this.app
      const same=this.current===id
      if(this.buttons.includes(b)) this.focus(id)
      if(id.startsWith('beast-')&&e.detail!==2)return
      if(id.startsWith('item-')||id.startsWith('pin-')) {
        // Keep the clicked item selected as the pointer crosses other shelves.
        this.chosen=true
        if(same && e.detail===2) app.act('buy')
        return
      }
      if(id.startsWith('set-')) {
        const dial=b.lastElementChild.getBoundingClientRect()
        app.adjust(id.slice(4),e.clientX>dial.left+dial.width*.5?1:-1)
        return
      }
      app.act(id)
    })
  }
  show(sel,animate=true,receipt='') {
    const {ui,app}=this, page=app.page
    this.chosen=false
    this.pad=app.pad
    ui.dataset.page=page
    ui.classList.remove('opened','purchase')
    ui.innerHTML=pageHTML(app)
    this.buttons=Array.from(ui.querySelectorAll('button[data-id]:not(:disabled)')).filter(b=>
      !['buy','rack','spin','preview'].includes(b.dataset.id)&&!b.classList.contains('close'))
    this.current=''
    this.active=null
    const raceFocus=app.race&&(page==='lost'?'race-again':page==='result'&&app.race.done?'race-exit':'')
    const choose=sel || raceFocus || ({choose:'mode-normal',books:'slot-'+app.settings.slot,guide:'tip-'+app.guide,
      map:'gate-'+app.game?.data.stage,wardrobe:'color-'+app.game?.data.outfit,result:'next',ending:'home',
      atlas:'beast-'+(app.lastBeast??SPECIES.find(s=>s.bit&app.game?.data.catalog)?.i??0),
      records:'log-'+Math.floor((app.game?.data.stage??0)/3)})[page]
    const id=this.buttons.some(b=>b.dataset.id===choose)?choose:this.buttons[0]?.dataset.id
    if (id) this.focus(id,true,receipt)
    this.wire=ui.querySelector('#wire')
    if (animate) ui.classList.add('opened')
    if (receipt) ui.classList.add('purchase')
  }
  focus(id,silent=false,receipt='') {
    if(this.current===id)return
    const b=this.buttons.find(node=>node.dataset.id===id)
    if(!b)return
    this.active?.classList.remove('focus')
    this.active?.removeAttribute('aria-current')
    this.active=b
    b.classList.add('focus')
    b.setAttribute('aria-current','true')
    this.current=id
    if(id.startsWith('item-')) describe(this.app,id.slice(5),receipt)
    if(id.startsWith('pin-')) describe(this.app,id.slice(4),receipt)
    if(id.startsWith('beast-')){
      this.app.lastBeast=Number(id.slice(6))
      exhibit(this.app,this.app.lastBeast)
    }
    if(id.startsWith('log-')) logEntry(this.app,Number(id.slice(4)))
    if(!silent)this.app.cue('cursor')
  }
  tick(t) {
    if(this.app.page==='atlas')this.app.showcase?.tick(t,this.app.settings.glitter)
    const frame=Math.floor(t*24)
    if(this.wire && this.cubeFrame!==frame) {
      this.cubeFrame=frame
      this.wire.setAttribute('d',tesseract(t+1))
    }
  }
  navigate(code) {
    const {buttons,current,app}=this
    this.chosen=app.page==='shop'
    if(!buttons.length)return
    const dx=Number(code==='ArrowRight')-Number(code==='ArrowLeft')
    const dy=Number(code==='ArrowDown')-Number(code==='ArrowUp')
    if(app.page==='guide') {
      app.act('tip-'+mod(app.guide+dx+dy,3))
      return
    }
    if(dx && current.startsWith('set-')) {app.adjust(current.slice(4),dx);return}
    if(app.page==='settings' && dy) {
      const n=buttons.indexOf(this.active)
      const next=n%2===0?n/2:Math.ceil(buttons.length/2)+(n-1)/2
      const at=mod(next+dy,buttons.length)
      const index=at<Math.ceil(buttons.length/2)?at*2:2*(at-Math.ceil(buttons.length/2))+1
      this.focus(buttons[index].dataset.id)
      return
    }
    if(app.page==='shop'){
      if(app.shopPins) {
        const n=PINS.findIndex(i=>'pin-'+i.id===current)
        this.focus('pin-'+PINS[mod(n+dx+2*dy,PINS.length)].id)
        return
      }
      const n=GOODS.findIndex(i=>'item-'+i.key===current)
      this.focus('item-'+GOODS[mod(n+dx+3*dy,9)].key)
      return
    }
    const n=buttons.indexOf(this.active)
    if(app.page==='atlas'){
      const target=n+dx+2*dy
      const col=n%2
      const wrap=target<0?buttons.length-1-mod(buttons.length-1-col,2):col
      this.focus(buttons[dx?mod(target,buttons.length):buttons[target]?target:wrap].dataset.id)
      return
    }
    if(['home','book','books','choose','lost','confirm','records'].includes(app.page)) {
      this.focus(buttons[mod(n+dx+dy,buttons.length)].dataset.id)
      return
    }
    const center=b=>{const r=b.getBoundingClientRect();return {x:(r.left+r.right)*.5,y:(r.top+r.bottom)*.5}}
    const a=center(this.active)
    let best=Infinity,win=null
    for(const b of buttons) {
      if(b===this.active)continue
      const v=center(b),x=v.x-a.x,y=v.y-a.y
      const dot=x*dx+y*dy,cross=Math.abs(x*dy-y*dx)
      if(dot<6)continue
      const cost=dot+cross*1.82
      if(cost<best){win=b;best=cost}
    }
    this.focus((win||buttons[mod(n+dx+dy,buttons.length)]).dataset.id)
  }
}
