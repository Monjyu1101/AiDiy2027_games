import { COUNT, LANDS, landOf, nameOf, isArena } from './lands.js'
import { TAU } from '../math.js'

// Metres, with the walking line at z=0. A bank extends down to the water.
// Ledges pass from below. Lifts use absolute phase, also when out of sight.
export function position(tile, time, out={}) {
  const phase = tile.period ? Math.sin(tile.offset + TAU*time/tile.period) : 0
  const dx = phase*(tile.dx||0)
  out.a = tile.a + dx
  out.b = tile.b + dx
  out.y = tile.y + phase*(tile.dy||0)
  return out
}

export function stage(index) {
  if (!Number.isInteger(index) || index < 0 || index>=COUNT) throw RangeError('Unknown cave')
  const zone = landOf(index)
  const land = LANDS[zone]
  const platforms=[], coins=[], stars=[], chests=[], mobs=[], lamps=[], pads=[], thorns=[], winds=[], signs=[], props=[]
  let width, bossRoom = null
  function slab(a,b,y=0,kind='bank',options={}) {
    const tile={id:platforms.length,a,b,y,kind,...options}
    platforms.push(tile)
    return tile
  }
  const ledge = (a,b,y) => slab(a,b,y,'ledge')
  const lift = (a,b,y,dx=0,dy=0,period=4,offset=-Math.PI/2) => slab(a,b,y,'lift',{dx,dy,period,offset})
  const road = (...pieces) => pieces.forEach(piece=>slab(...piece))
  const steps = (...pieces) => pieces.forEach(piece=>ledge(...piece))
  function at(x,y) {
    const t=platforms.find(t=>t.kind!=='lift' && t.a<=x && x<=t.b && (y==null ? t.kind==='bank' : Math.abs(t.y-y)<.01))
    if(!t) throw Error('No platform at '+[index,x,y])
    return t
  }
  const stash=(x,y,worth=12+zone*5)=>chests.push({x,y:at(x,y).y,worth})
  const line=(x,y,n=4,step=.85,value=1)=>{
    for(let i=0;i<n;i++) coins.push({x:x+i*step,y:y+.76,value})
  }
  const arc=(x,y,len=4,h=1.4,count=5)=>{
    for(let i=0;i<count;i++){
      const f=i/(count-1)
      coins.push({x:x+len*f,y:y+.72+h*Math.sin(f*Math.PI),value:1})
    }
  }
  const star=(x,y)=>stars.push({x,y:y+.95})
  const lamp=(x,y)=>lamps.push({x,y:at(x,y).y})
  const spikes=(a,b,y)=>thorns.push({a,b,y:at((a+b)/2,y).y})
  const pad=(x,y)=>pads.push({x,y:at(x,y).y})
  const air=(x,y,h,w=1.25)=>winds.push({x,y,h,w})
  const sign=(x,text,y)=>signs.push({x,text,y:at(x,y).y})
  const prop=(x,kind,y)=>props.push({x,kind,y:at(x,y).y})
  const mob=(kind,x,y,range=2.45)=>{
    const t=at(x,y)
    mobs.push({kind,x,y:t.y,a:Math.max(x-range,t.a+.42),b:Math.min(x+range,t.b-.42),tile:t.id})
  }
  const fly=(kind,x,y,r=1.7)=>mobs.push({kind,x,y,a:x-r,b:x+r,tile:-1})
  const pack=(...list)=>list.forEach(([x,k='jelly',y,r])=>mob(k,x,y,r))
  const wing=(...list)=>list.forEach(([x,y,k='bat',r])=>fly(k,x,y,r))
  const finish=(length)=>{width=length}
  if (isArena(index)) {
    road([-5,42])
    steps([5.4,9.4,1.55])
    line(4,0,5)
    stash(7.55,1.55,14+zone*7)
    lamp(12)
    prop(15,'arch')
    sign(4,'arena')
    bossRoom = {left:16,right:34,trigger:18,x:29.4,y:0,kind:['king','witch','golem','dragon'][zone]}
    mobs.push({kind:bossRoom.kind,x:bossRoom.x,y:0,a:17.5,b:32.8,tile:0,boss:true})
    finish(39)
  } else switch (index) {
    case 0:
      road([-5,24],[26,42],[42,50,1],[50,64],[66.4,80],[80,91,1],[91,109])
      steps([14,19,1.65],[20.4,23.6,3.15],[30,34,1.65],[35.4,41,3.1],
        [53,57.5,1.6],[58.5,63,3.3],[68,73.3,2],[74.7,78.5,3.55],
        [85,89.5,2.75],[92,98,1.7])
      line(4.9,0,3)
      line(14.7,1.65,4)
      star(22,3.15)
      arc(22.8,0,4.5)
      line(30.5,1.65,4)
      stash(39,3.1)
      line(43,1,3)
      lamp(47.8)
      line(53.7,1.6,4)
      star(61.25,3.3)
      arc(62.6,0,5)
      line(68.8,2)
      stash(77.1,3.55)
      arc(78.4,.3,3.5,1.2)
      line(85.5,2.75,4)
      star(95.4,1.7)
      line(101,0,4)
      pack([9],[17.7],[28.8],[36,'cap'],[44.6,'jelly',1,1.1],[55],[60.4,'cap'],
        [71,'cap'],[83,'jelly'],[93],[99,'cap'])
      wing([32.8,2.55],[66,2.7],[86,3.6])
      sign(3,'move'); sign(7.4,'swing'); sign(13.1,'jump'); sign(21.6,'gap')
      sign(32,'chest'); sign(46,'lamp'); sign(57,'magic'); sign(84,'dash')
      prop(1,'arch'); prop(51,'post')
      finish(106)
      break
    case 1:
      road([-5,14],[16.8,28],[28,38,1.35],[40.4,56],[59,71],[71,81,1],[81,94],
        [97.3,109],[109,123,1],[123,137])
      steps([6,10,1.7],[12,16,3.15],[18,23,3.55],[24,28,2.1],[31,35,3.4],
        [43,49,1.9],[51,55,3.55],[60,64,1.7],[66,72,3.7],[76,82,3],[84,90,1.7],
        [99,103,1.7],[105,109.5,3.55],[112,117,3],[118,122,4.65],[125,128,1.9])
      pad(61.6,0); spikes(34,36.3); spikes(85,87.8); spikes(113,115.3)
      line(6.4,1.7,4); line(12.4,3.15,4); star(20.9,3.55)
      arc(13,0,5); line(24.5,2.1,4); line(31.6,3.4,4); arc(36.8,.8,5)
      lamp(42.6); stash(53,3.55); arc(54.6,0,5.7)
      line(67,3.7,5); star(79.8,3); line(85.1,1.7,5); arc(92.9,0,5.6)
      lamp(100); stash(107.5,3.55); line(113,3); star(120.5,4.65); line(128,0,4)
      pack([8,'cap'],[12.4],[21],[25,'spout'],[31,'cap'],[47,'spout'],[51,'jelly'],
        [69,'cap'],[74],[82.5,'spout'],[90,'cap'],[105,'jelly'],[111,'cap'],[119,'spout'],[126,'cap'])
      wing([16.5,2.5],[37.8,4.5],[49.4,2.35],[64.6,3.8],[78,3.5],[96.8,2.5],[115.5,4.7],[125.5,2.85])
      sign(7.4,'drop'); sign(23,'reflect'); sign(32,'thorns'); sign(60,'pad')
      prop(2,'post'); prop(46,'arch'); prop(102,'post')
      finish(134)
      break
    case 3:
      road([-5,18],[20.7,37,1],[37,49],[51.6,61],[61,70,1],[70,93],[95.8,117],[120.5,137])
      steps([8,13,3.8],[15,19.5,4.9],[21.8,27,3.1],[32,38,3.2],
        [40,46,4.9],[50,57,4.1],[63.7,68,2.9],[72,78.5,2],
        [80,85.3,3.5],[87,92.3,4.85],[97,101,2],[103,109,4.15],[111,116,5.5],
        [122.3,127,2])
      pad(8.5); pad(35); pad(53); pad(82.4); pad(104)
      spikes(24.5,26); spikes(73.4,75.7); spikes(99.2,100.5)
      line(8.8,3.8); star(17.3,4.9); arc(16.9,.2,5.2)
      line(22.4,3.1); stash(44.9,4.9); arc(47.5,0,5.45)
      lamp(58); line(51,4.1); line(65,2.9,3); line(72.7,2,5)
      star(89.6,4.85); arc(91.4,.2,5.6); lamp(96.75)
      line(103.6,4.15,6); star(114.7,5.5); arc(116,0,5.5)
      stash(125,2); line(130,0,4)
      pack([6,'cap'],[14.7,'cap'],[23,'jelly'],[30,'roll'],[40,'spout'],[45,'cap'],
        [54.5,'cap'],[64,'roll'],[69,'cap'],[78,'jelly'],[84,'cap'],[90,'roll'],
        [107,'spout'],[112,'roll'],[123,'jelly'],[129,'cap'])
      wing([13,3.75,'moth'],[28,2.8],[40.5,5.8],[51,3.3,'moth'],[72,3.2],
        [85.5,4.3,'moth'],[99,2.7],[112,5,'moth'],[125,2.9])
      sign(6.6,'pad'); sign(28,'roll'); prop(3,'post'); prop(49-.7,'arch')
      finish(134)
      break
    case 4:
      road([-5,16],[23,38,1],[41.6,50],[50,66,1.4],[73,97],[100,109,1],[109,121],[124.5,141])
      steps([5.9,10,1.65],[12,16,3.2],[23.6,30,4.3],[31.2,36,2.7],[44,48,1.8],
        [52,57,3.2],[59,64,4.9],[74.6,79,2.5],[85,90,4.9],[92,97,3.3],
        [102,106,3.15],[112,118,4.15],[119,123,5.5],[126,131,1.7])
      lift(18,21.2,1,1.7,0,4)
      lift(68,71.2,1.8,2,0,4.3)
      lift(80,83.6,2.8,0,1.6,4.5)
      spikes(27.3,29); spikes(54,56); spikes(77,78); spikes(103,105); spikes(130,132)
      pad(24); pad(86); pad(112.8)
      line(6.5,1.65); line(12.4,3.2); line(18.1,1,4); star(27.7,4.3); stash(33,2.7)
      arc(36.6,.6,6); lamp(42.75); line(52.4,3.2); line(60,4.9)
      line(67.8,1.8,5); line(75,2.5,4); star(88.5,4.9); arc(95.7,.7,6)
      lamp(101.25); line(102.4,3.15); stash(116,4.15); star(121.5,5.5)
      arc(119.8,.25,5.7); line(126.6,1.7); line(134,0,3)
      pack([8,'spout'],[14,'cap'],[32,'roll'],[36.8,'cap'],[48,'roll'],[59,'cap'],
        [63,'spout'],[75,'cap'],[83,'cap'],[89,'roll'],[95,'jelly'],[108,'roll'],
        [115,'cap'],[119,'spout'],[127,'roll'],[135,'cap'])
      wing([12,3.7,'moth'],[30,3.8],[39,3.3],[56.7,4.4,'moth'],[69,3.3],[80,4.1],
        [93,4.4,'moth'],[106.5,4],[118,5.7,'moth'],[130,2.7])
      sign(13.4,'lift'); prop(2,'arch'); prop(92.7,'post')
      finish(138)
      break
    case 6:
      road([-5,21],[24.5,35,1],[35,51],[53.8,67],[67,76,1.65],[76,99],[102,116],[122,151])
      steps([9.7,16,5.45],[17.3,21,6.85],[23,28,5.75],[31,36,3.2],[38,44,1.85],
        [50,55,4.1],[58,62,5.85],[69,74,3.6],[79,83,5.4],[85,91,7],
        [93,97,3.8],[103,108,1.8],[110,115,3.55],[122,126,4],[128,133,5.35],
        [135,140,1.9])
      air(10.3,0,6.3); air(49.3,0,5.4); air(79.6,0,6.4); air(123.4,0,5.1)
      lift(117.2,120.6,1.5,1.7,.6,4.7)
      pad(32.3); spikes(41,43); spikes(88.5,90.3); spikes(111,113.4); spikes(136.5,138)
      line(11.2,5.45,5); star(19.2,6.85); arc(19.9,.6,6)
      line(24.1,5.75); stash(33.4,3.2); line(38.3,1.85,6); lamp(45.5)
      arc(49.9,0,5.1); line(50.8,4.1,5); stash(60,5.85); line(69.3,3.6)
      line(80,5.4); star(88.4,7); arc(97.7,0,5.4); lamp(103.5); line(111.5,3.55)
      line(117.5,1.7,4); star(131.2,5.35); line(135.8,1.9,5); line(144,0,4)
      pack([7,'roll'],[16,'guard'],[26,'spout'],[30,'jelly'],[37,'cap'],[47.4,'spout'],
        [58,'guard'],[63,'cap'],[70,'guard'],[75,'jelly'],[85,'roll'],[94,'spout'],
        [107,'guard'],[114.5,'cap'],[128,'spout'],[133,'cap'],[142.5,'guard'])
      wing([15,6.1,'moth'],[23.2,3.1],[34,4.2,'prism'],[44.5,2.6],[52,5.5,'moth'],
        [65.7,3,'prism'],[82,5.3],[91.7,6.5,'moth'],[96,3.6],[111,3.9,'prism'],
        [122,4.6],[132.7,4.1,'moth'],[141,3])
      sign(8.1,'air'); sign(14.4,'guard'); prop(3,'post'); prop(66.1,'arch')
      finish(148)
      break
    case 7:
      road([-5,18],[26.5,39],[39,52,1],[58.5,80],[80,94,1.3],[97.6,112],[121,137],[137,153,1.4])
      steps([5,10,2],[12,17,3.8],[27,33,4.5],[36,41,3.1],[45,51,5.7],
        [61,66,2],[68,72,3.5],[75,79,5.2],[84,91,6.6],[93,97,4.8],[100,105,2],
        [107,111,4],[123,127,2],[130,136,3.9],[140,145,3.5])
      lift(20.5,24,1,2.9,.4,5)
      lift(53.3,57,2.45,1.4,1.45,4.8)
      lift(81,84.4,3.9,0,1.65)
      lift(113.2,116.2,1.5,1.5,1.2,4)
      lift(117.8,120.8,2,.6,1.1,4,Math.PI/2)
      air(27.9,0,5.3); air(46,1,6.3); air(89.6,1.3,6.6)
      pad(131); spikes(34.2,36); spikes(63.8,65.6); spikes(84,86); spikes(101,103.4)
      spikes(124,126.2); spikes(141.4,143.6)
      line(6,2); stash(15.4,3.8); line(21.1,1,4); star(31.4,4.5); line(37,3.1)
      lamp(42.5); line(46,5.7,5); line(54.2,2.6,3); line(61.6,2)
      line(68.6,3.5); star(77,5.2); line(85.3,6.6,4); stash(94.7,4.8); arc(92.8,.95,6)
      lamp(98.6); line(108,4,3); line(114,2.9,7); line(123.3,2); star(133.5,3.9)
      line(141.3,3.5); line(148,1.4,3)
      pack([7,'guard'],[13.5,'spout'],[31,'roll'],[37,'guard'],[48,'spout'],[60,'cap'],
        [69,'guard'],[75,'roll'],[82,'jelly'],[90,'guard'],[93,'spout'],
        [106,'roll'],[110,'guard'],[129,'cap'],[135,'spout'],[146,'guard'])
      wing([15.6,4.8,'prism'],[26,4.5],[37.5,3.7,'moth'],[47.5,6.7],[54,4.35,'prism'],
        [65.4,3.1],[74,5.35,'moth'],[84.4,4.8,'prism'],[94.5,2.55],[109,4.7,'prism'],
        [119,4.2],[133.5,5.4,'moth'],[142,4.7,'prism'])
      prop(1,'arch'); prop(73,'post'); prop(138.75,'post')
      finish(150)
      break
    case 9:
      road([-5,19],[22,37,1.2],[43,57],[60.7,75,1],[75,88],[95,116],
        [119,136,1.3],[136,162])
      steps([6.4,12,1.95],[13,18.5,3.65],[21,27,4.6],[29,35,3],[39,45,5.5],
        [48,57.6,4.3],[60,65,5],[67,73,3.25],[77,82,2.1],[85,88.5,4],
        [97,102,2.1],[104,110,5.8],[112,116,7.4],[120,126,4.9],
        [129,134,3.2],[137,143,2],[145,151,4.1])
      lift(37.8,41.9,1.2,1.45,.55)
      lift(89.6,93.4,1,2.3,.6,4.8)
      air(32,1.2,5.5); air(106,0,6.6); pad(51); pad(62); pad(148)
      spikes(8,10); spikes(25,27); spikes(47.4,49); spikes(69,71); spikes(80,82)
      spikes(110,112); spikes(131,133); spikes(140,142)
      line(7,1.95,5); line(14,3.65); arc(17.9,.8,5.5); star(24,4.6)
      line(40,5.5); line(38.3,1.5); stash(52,4.3); lamp(54.7)
      arc(56.1,.45,5.7); line(60.8,5); line(68,3.25,5)
      star(87,4); line(89.5,1.6,6); lamp(97); line(98,2.1)
      line(106,5.8); star(114,7.4); arc(114.5,.9,5.6)
      line(121,4.9); line(129.6,3.2); line(138,2); stash(150,4.1); line(155,0)
      pack([6.6,'jelly'],[14,'guard'],[24,'cap'],[28.6,'roll'],[34,'spout'],
        [49,'guard'],[56,'roll'],[66,'roll'],[72.7,'spout'],[78,'jelly'],[85,'guard'],
        [102,'guard'],[108,'cap'],[114,'roll'],[123,'spout'],[128,'guard'],
        [138,'roll'],[145,'cap'],[153,'guard'])
      wing([11.5,2.9,'moth'],[21.2,3.8,'prism'],[31,4.6],[41,4.2,'ember'],
        [52,5.8,'moth'],[63.7,3.8,'prism'],[74,3.45,'ember'],[80.3,3.1],
        [90.3,3.6,'moth'],[100.5,3.45,'ember'],[109.4,6.6,'prism'],[118,3.5],
        [132,4.2,'moth'],[141,3.4,'ember'],[150.4,4.95,'prism'])
      sign(5,'magic'); prop(1,'post'); prop(99.5,'arch')
      finish(159)
      break
    case 10:
      road([-5,16],[19.6,32],[39.6,62,1],[65.8,79.55],[82.8,98,1.5],[105,121],[125,138],[145,169])
      steps([6,11,1.8],[13,18,3.8],[22,26,5.6],[28,32,3.6],
        [41,47,3.1],[51,57,6.35],[59,63,4.9],[68,72,2],[74,78,4],
        [83,88,5.35],[91,97,3.6],[106,110,2.1],[113,117,5.8],[120,125,7.3],
        [128,133,4.5],[135,138,2],[146,151,2],[153,158,4.1],[160,164,2.6])
      lift(33.8,37.5,1.4,2,.6,4.5)
      lift(98.7,103,2,1.8,1.3,5)
      lift(140,143.6,1.6,1.7,1.2,4.5)
      air(23,0,6.4); air(52,1,6.55); air(114.4,0,6.65)
      pad(84.5); pad(129); pad(154)
      spikes(7.5,9.3); spikes(27,29); spikes(44,46); spikes(68.7,70.3); spikes(92,94)
      spikes(107,109); spikes(135.4,137); spikes(148,150); spikes(161,162.5)
      line(7,1.8); line(13.4,3.8,5); arc(15,0,5.6); star(25,5.6)
      line(34.5,1.5); line(42.1,3.1); lamp(48.8)
      stash(55.4,6.35); line(59.3,4.9); arc(60.9,.6,5.6); line(69,2); line(75,4)
      arc(78.1,.9,5.9); star(86.4,5.35); line(92,3.6); line(99.7,2.8)
      lamp(106); line(106.7,2.1); line(114.3,5.8); star(123,7.3)
      arc(119.8,0,6.4); line(129,4.5); lamp(132.6)
      line(140.2,2.25); line(147,2); stash(157,4.1); line(160.5,2.6)
      pack([6,'guard'],[12,'spout'],[15.3,'cap'],[25.1,'roll'],[30.3,'guard'],[41.5,'cap'],
        [47.6,'roll'],[55,'guard'],[60,'spout'],[67,'jelly'],[73.4,'roll'],[77,'cap'],
        [88,'guard'],[95.4,'spout'],[111,'spout'],[118,'guard'],[126,'cap'],[134,'guard'],
        [146,'cap'],[152.3,'roll'],[158,'guard'],[163.3,'spout'])
      wing([9.8,3.2,'ember'],[19.5,3.3,'moth'],[26.4,5.8,'prism'],[35.2,3.4,'ember'],
        [44,3.9],[52,6.6,'moth'],[61,3.9,'prism'],[71.5,3.1,'moth'],[79.8,4.4,'ember'],
        [88.5,5,'prism'],[96.8,3.4],[102.6,3.65,'moth'],[113,4.15,'ember'],
        [118.7,6.8,'prism'],[130,5.7,'moth'],[141.4,4.5],[149.5,3.3,'prism'],
        [157.2,5.15,'ember'])
      prop(2,'arch'); prop(45.8,'post'); prop(129.8,'post'); prop(165,'arch')
      finish(166)
      break
  }
  if (!width) throw Error('Stage not implemented: '+index)
  const exit=width-1.1
  // Leave the main path clear. Each visit is positioned at the nearby
  // lantern with space on both sides for the book and the floating cube.
  const offset=[1.45,-1.54,1.41,1.43,-1.58,1.41,-1.63,1.56,1.41,-1.48,-1.49,1.41][index]
  const rest=lamps[[6,9,10].includes(index)?1:0]
  const merchant=rest?{x:rest.x+offset,y:rest.y,stop:rest.x}:null
  return {index,zone,land,name:nameOf(index),width,exit,exitY:at(exit).y,bossRoom,
    platforms,coins,stars,chests,mobs,lamps,pads,thorns,winds,signs,props,merchant}
}
