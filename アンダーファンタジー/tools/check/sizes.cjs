'use strict'
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')

module.exports=async ({run,until,win,report,has,snap,output})=>{
  const issues=[]
  const sizes=has('quick')?[[800,450],[1440,810]]:[[800,450],[1024,768],[1280,600],[1440,810],[1920,1080]]
  const pages=['home','choose','books','play','pause','map','guide','controls','skills','settings','keys',
    'shop','pins','wealth','touch','wardrobe','atlas','records','result','ending','lost','quit',
    'preview','finish','race','trial','split','lost-race','won','tiara']
  await run('check.clean();check.app.sandbox=true')
  win.setMinimumSize(640,360)
  for(const [w,h] of sizes) {
    win.setContentSize(w,h)
    await run('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
    report('target',w,h,'actual',win.getContentSize(),await run('[innerWidth,innerHeight]'))
    await until('innerWidth==='+w+'&&innerHeight==='+h,3600)
    const problems=await run(`(async ()=>{
      const a=check.app
      a.resize()
      check.page('play')
      const saved=a.game,p=saved.data,out=[]
      const frame=()=>new Promise(requestAnimationFrame)
      for(const page of ${JSON.stringify(pages)}) {
        if(['home','choose','books','preview','finish','race','trial','split','lost-race','won','tiara'].includes(page)){
          if(page==='finish')a.settings.touch=0
          check.page(page)
        }
        else {
          a.game=saved
          if(page==='touch') {
            a.settings.touch=1
            p.mode='story';p.levels.heart=4;p.hp=22;p.gold=654321
            p.complete=true;p.cleared.push(11)
            a.hud.reset()
            a.front('play')
            a.draw(0)
          }else if(page==='pins'){
            a.act('rack')
          }else if(page==='wealth'){
            p.gold=9999999999
            a.shopPins=false
            a.front('shop')
          }else if(['guide','controls','skills'].includes(page)){
            a.guide=['guide','controls','skills'].indexOf(page)
            a.front('guide')
          }else {
            a.front(page)
            if(page==='play')a.draw(0)
          }
        }
        await frame()
        const visible=Array.from(document.querySelectorAll('#ui button,#hud button,#touch button,[data-photo],.keybar,.entry,.frame,.slot-copy,.prefs,.map-line,.award,.letter'))
          .filter(n=>n.offsetWidth>0)
        for(const el of visible){
          const r=el.getBoundingClientRect()
          const id=el.dataset.id||el.dataset.hud||el.dataset.control||el.className
          if(r.left< -1 || r.right>innerWidth+1 || r.top< -1 || r.bottom>innerHeight+1)out.push([page,id,'bounds',Math.round(r.x),Math.round(r.y),Math.round(r.right),Math.round(r.bottom)])
          if(el.matches('.entry,.slot-copy,.map-node,.item,.menu-row') && el.scrollWidth>el.clientWidth+4)
            out.push([page,id,'content wider',el.clientWidth,el.scrollWidth])
          if(el.tagName==='BUTTON' && !el.disabled) {
            const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
            if(hit?.closest('button')!==el)out.push([page,id,'blocked by '+hit?.tagName+'.'+hit?.className])
          }
        }
        if(page==='touch'||page==='preview') {
          const [life,place,bag]=['.hpbar',page==='touch'?'.placebar':'#try-bar','.bag'].map(q=>document.querySelector(q).getBoundingClientRect())
          if(life.right>place.left||bag.left<place.right)out.push([page,'HUD intersects',Math.round(life.right-place.left),Math.round(place.right-bag.left)])
        }
        if(page==='wealth'||page==='shop'||page==='pins'){
          const [button,gold,exit]=['.tryout','.market-head .purse','.market-head .close'].map(q=>document.querySelector(q).getBoundingClientRect())
          if(button.right>gold.left || gold.right>exit.left || exit.right>document.querySelector('.market').getBoundingClientRect().right)
            out.push([page,'header intersects',Math.round(button.right-gold.left),Math.round(gold.right-exit.left)])
        }
      }
      if(a.photo.active)a.photo.exit()
      a.settings.touch=0
      a.home()
      return out
    })()`)
    report('viewport',w,h,pages.length,'scenes',problems)
    if(problems.length)issues.push({w,h,problems})
    if(has('screens')){
      for(const item of ['home','guide','shop','pins']) {
        await run('check.page("'+item+'")')
        await snap('size-'+w+'-'+item)
      }
    }
  }
  fs.writeFileSync(path.join(output,'layout.json'),JSON.stringify({sizes,pages,issues},null,2))
  assert.deepEqual(issues,[])
}
