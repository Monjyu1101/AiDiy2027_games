'use strict'
const assert=require('node:assert/strict')
module.exports=async({run,win,until,report,snap,delay,has})=>{
  await win.webContents.insertCSS('*,:before,:after{animation:none!important;transition:none!important}')
  for(const [w,h] of [[800,450],[1024,768],[1280,720],[1680,720],[900,1000]]) {
    win.setContentSize(w,h)
    await delay(240)
    const size=await run('[innerWidth,innerHeight]')
    report('viewport',size)
    assert.ok(size[0]>=795&&size[1]>=444)
    const templates={
      title:'a.home()',
      battleMenu:"a.home();a.action('battle');step(.2)",
      raceMenu:"a.home();a.action('flight');a.adjust('flight',1,2);a.menu.render();step(2)",
      help:"a.home();a.action('controls')",
      settings:"a.home();a.action('settings')",
      sound:"a.tab=2;a.menu.render('set-alarm')",
      audition:"a.menu.render('audition')",
      profile:"a.home();a.action('records')",
      cockpit:"a.home();a.start({mode:'battle',stage:1,sky:2,count:8,paint:1});a.director.reset(1);step(1.6)",
      camera:"a.pause();a.action('photo');step(0)",
      gates:"a.home();a.start({mode:'trial',assist:0,sky:0});step(1.6,{follow:true})"
    }
    for(const [id,setup] of Object.entries(templates)) {
      const data=await run(`(()=>{
        const {app:a,step}=check
        ${setup}
        const list=[...document.querySelectorAll('#screen button, .hero, .brand, .best, .keys, .intel, .choiceNote, .missionTrack, .fineprint, .actionLine p, .summary')]
        const outside=[],overlap=[]
        for(const e of list) {
          const {x,y,width,height}=e.getBoundingClientRect()
          const outsideView=r=>r.x< -1||r.y< -1||r.right>innerWidth+1||r.bottom>innerHeight+1
          // The skewed stripe graphic extends beyond the title's text
          // column by design. Check the painted children against the window.
          const spill=e.matches('.hero')?[...e.querySelectorAll('h1,span,i')].some(z=>outsideView(z.getBoundingClientRect())):
            e.scrollWidth>e.clientWidth+2
          if(outsideView(e.getBoundingClientRect())||spill)outside.push(e.innerText.slice(0,27))
        }
        for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++) {
          const a=list[i],b=list[j],A=a.getBoundingClientRect(),B=b.getBoundingClientRect()
          if(a.contains(b)||b.contains(a)||!A.width||!B.width)continue
          if(Math.min(A.right,B.right)-Math.max(A.x,B.x)>2&&Math.min(A.bottom,B.bottom)-Math.max(A.y,B.y)>2)overlap.push([a.innerText.slice(0,12),b.innerText.slice(0,12)])
        }
        return {page:a.page,outside,overlap}
      })()`)
      if(data.outside.length||data.overlap.length)report('layout',size,id,data)
      assert.deepEqual([data.outside,data.overlap],[[],[]],id+' '+size.join('x'))
      if(!has('quick')&&((w===800&&['title','battleMenu','help','gates','sound','audition'].includes(id))||
        (w===1024&&['title','cockpit','camera'].includes(id))||(w===1680&&['title','battleMenu'].includes(id))||
        (w===900&&['title','battleMenu','cockpit','sound','audition'].includes(id)))) {
        win.webContents.invalidate()
        await delay(170)
        await win.webContents.capturePage(undefined,{stayHidden:true})
        await snap('size-'+w+'-'+id,220)
      }
    }
  }
}
