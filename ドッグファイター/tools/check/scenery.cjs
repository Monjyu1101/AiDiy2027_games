module.exports=async ({run,snap,report,delay,has})=>{
  await delay(850)
  if(has('world')) for(const [name,args] of [
    ['air',[]],
    ['sunset',[0,1280,3850,-1580,1130,-5000,1]],
    ['storm',[-1000,1870,-5000,6500,1000,-12800,2]],
    ['sunrise',[-10500,2600,-13800,0,1050,-9000,3]],
    ['sea',[200,110,2960,-600,76,-3600,0]],
    ['field',[-1700,510,5130,-2500,0,2750,0]],
    ['bridge',[40,412,4814,100,0,6470,0]],
    ['city',[1933,452,5039,2380,0,6550,1]],
    ['over',[0,4000,2300,-1500,0,500,0,2]]
  ]) {
    report(name,await run('check.shot('+args.join(',')+')'))
    await snap(name)
  }
  for(const [name,args] of [
    ['rear',[0,6,22]],
    ['profile',[16,2.5,-8,.2,0]],
    ['orbit',[-8,6.3,-14,-.19,0]],
    ['tail',[9,5.3,13,.21,0]],
    ['above',[0,19,1,0,3]],
    ['jetlow',[0,4.8,23,-.31,1,1,335]],
    ['enemy',[-13,4,12,-.6,0,3]],
  ]) {
    report(name,await run('check.portrait('+args.join(',')+')'))
    await snap(name,400)
  }
}
