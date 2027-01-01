import {pages,assistNotes,optionNotes} from './pages.js'
import {mod} from '../math.js'

export class Menu {
  constructor(root,app) {
    this.root=root
    this.app=app
    this.focusId=''
    this.buttons=[]
    this.current=0
    this.lastPointer=[-1,-1]
    root.addEventListener('pointermove',ev=>{
      if(ev.clientX===this.lastPointer[0]&&ev.clientY===this.lastPointer[1])return
      this.lastPointer=[ev.clientX,ev.clientY]
      this.app.activity()
      const button=ev.target.closest('[data-act]')
      const i=this.buttons.indexOf(button)
      if(i>=0&&i!==this.current) this.select(i,true)
    })
    root.addEventListener('click',ev=>{
      const button=ev.target.closest('[data-act]')
      if(!button||!this.buttons.includes(button))return
      this.app.activity()
      this.select(this.buttons.indexOf(button))
      this.enter(Number(ev.target.closest('[data-delta]')?.dataset.delta)||1)
    })
    root.addEventListener('focusin',ev=>{
      const index=this.buttons.indexOf(ev.target)
      if(index!==-1)this.select(index)
    })
    root.addEventListener('contextmenu',ev=>{
      ev.preventDefault()
      if(this.buttons.length)this.app.back()
    })
  }
  render(focus='') {
    const app=this.app
    if(this.sampler&&(app.page!=='settings'||app.tab!==2))app.sound.resetFlight()
    const template=pages[app.page]
    this.root.innerHTML=template?template(app):''
    this.root.style.visibility=''
    this.root.className='view-'+app.page
    this.buttons=[...this.root.querySelectorAll('button[data-act]')]
    this.sampler=this.buttons.find(b=>b.dataset.act==='audition')
    this.refreshSampler()
    const id=focus||this.defaultFocus()
    const n=this.buttons.findIndex(b=>b.dataset.act===id)
    this.current=-1
    this.select(n>=0?n:0)
  }
  refreshSampler() {
    if(!this.sampler)return
    const active=this.app.sound.previewing
    if(this.focusId==='audition') {
      const note=this.root.querySelector('#note')
      const hint=this.app.sound.previewHint||optionNotes.audition
      if(note&&note.textContent!==hint)note.textContent=hint
    }
    if(this.sampler.getAttribute('aria-pressed')===String(active))return
    this.sampler.setAttribute('aria-pressed',String(active))
    this.sampler.lastChild.textContent=active?'試聴を停止':'効果音を試す'
  }
  defaultFocus() {
    const p=this.app.page
    if(p==='sortie')return 'launch'
    if(p==='records')return this.app.profile.last?'lastReplay':'back'
    if(p==='controls'||p==='settings')return 'tab-'+this.app.tab
    return ''
  }
  select(n,sound=false) {
    if(this.current>=0) this.buttons[this.current]?.classList.remove('selected')
    if(!this.buttons[n])return
    this.current=n
    const b=this.buttons[n]
    b.classList.add('selected')
    this.focusId=b.dataset.act
    if(sound)this.app.sound?.ui('move')
    const note=this.root.querySelector('#note')
    if(note) {
      let text=optionNotes[this.focusId]||''
      if(this.focusId==='audition'&&this.app.sound.previewing)text=this.app.sound.previewHint
      if(this.focusId==='set-assist')text=assistNotes[this.app.draft.assist]
      if(this.app.page==='sortie'&&this.focusId==='launch') {
        text=this.app.draft.mode==='school'?'画面に表示される課題を順番に練習します。':assistNotes[this.app.draft.assist]
      }
      if(!text&&this.app.page==='settings')text='変更内容はこのPCに自動保存されます。'
      if(this.app.settings.flip)text=text.replace('S で旋回','W で旋回')
      note.textContent=text
    }
  }
  enter(delta=1) {
    const btn=this.buttons[this.current]
    if(!btn)return
    const id=btn.dataset.act
    if(id.startsWith('set-')) {
      if(!this.sampler)this.app.sound?.ui('move')
      this.app.adjust(id.slice(4),delta,Number(btn.dataset.count))
      this.render(id)
      return
    }
    if(id==='audition') {
      this.app.action(id)
      this.refreshSampler()
      return
    }
    if(id.startsWith('tab-')) {
      this.app.tab=Number(id.slice(4))
      this.render(id)
      this.app.sound?.ui('move')
      return
    }
    if(id==='back')return this.app.back()
    this.app.sound?.ui(id==='launch'||id==='next'?'go':'confirm')
    this.app.action(id)
  }
  key(code) {
    const n=this.buttons.length
    if(!n)return
    const current=this.buttons[this.current]
    if(code==='Escape'||(this.app.page==='pause'&&code==='KeyP')) {this.app.back();return}
    if(this.app.page==='home'&&code==='KeyD'){this.app.action('demo');return}
    if(code==='Enter'||code==='Space'||code==='NumpadEnter'){this.enter();return}
    const v=code==='ArrowDown'||code==='KeyS'||code==='Tab'?1:code==='ArrowUp'||code==='KeyW'?-1:0
    const h=code==='ArrowRight'?1:code==='ArrowLeft'?-1:0
    if(v) {
      // Down from the primary launch button cycles directly to settings.
      let index=mod(this.current+v,n)
      if(this.app.page==='sortie'&&this.focusId==='launch'&&v>0) index=1
      if(this.app.page==='settings'&&this.focusId.startsWith('tab-')&&v>0)index=4
      this.select(index,true)
    } else if(h&&current?.dataset.count) this.enter(h)
    else if(h&&this.focusId.startsWith('tab-')) {
      this.app.tab=mod(this.app.tab+h,3)
      this.render('tab-'+this.app.tab)
      this.app.sound?.ui('move')
    } else if(h) this.select(mod(this.current+h,n),true)
  }
}
