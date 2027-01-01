import {LENGTH,clamp,mix,smooth} from './track.js'

// Metres from the lap line, lateral metres (+right), and the half-width between posts.
// Each gate leaves room to change line before the next, including at the crest of 130R.
const course=(name,focus,start,layout)=>({
  name,focus,start,gates:layout.map(([s,d,radius=2.3])=>({s,d,radius}))
})
export const stages=[
  course('東コース・S字','右、左と続くS字。次のゲートを見て早めに切り返そう。',0,[
    [135,0,2.9],[325,-2.4,2.6],[500,1.9],[660,1.8],[820,1.2],[930,-2.55],
    [1040,2.35],[1205,-2.2],[1360,1.8],[1570,-2.05]
  ]),
  course('デグナー・ヘアピン','立体交差を抜けたら右へ。折り返しでは左に寄ろう。',1615,[
    [1745,1.5],[1945,-2.3],[2113,2.6],[2200,-2.2],[2275,2.2],
    [2415,-1.7],[2605,1.8],[2742,-2.65],[2935,1.5],[3040,-2.05]
  ]),
  course('スプーン・西ストレート','スプーンを抜けたら高速スラローム。小さな入力で狙おう。',3060,[
    [3180,1.8],[3360,-1.8],[3515,2.5],[3665,-2.4],[3815,-2.35],
    [3935,1.95],[4065,-2.15],[4195,2.15],[4330,-2.15],[4460,2.15]
  ]),
  course('130R・シケイン','130Rから最終シケインへ。ブレーキをかける前に進入位置を決めよう。',4470,[
    [4595,-1.3],[4715,2],[4805,-2.25],[4965,1.85],[5110,-2.4],
    [5220,2.6],[5305,-2.25],[5405,2],[5580,-2.35],[LENGTH,0,2.6]
  ])
]
stages.push({name:'フルラップ',focus:'全区間を一気に攻略。40個のゲートに挑戦。',start:0,gates:stages.flatMap(stage=>stage.gates)})
export const centerBonus=.4
export const centerFraction=.32
export const thresholds=count=>[Math.ceil(count*.6),Math.ceil(count*.8),count]
export const medal=(hits,count)=>thresholds(count).filter(n=>hits>=n).length
export const isBetter=(candidate,best)=>!best||candidate.hits>best.hits||
  (candidate.hits===best.hits&&candidate.adjusted<best.adjusted)

export class GateRun {
  constructor(index=0){
    this.course=stages[index]||stages[0]
    this.gates=this.course.gates
    this.index=0
    this.hits=0
    this.centers=0
    this.streak=0
    this.longest=0
    this.marks=[]
    this.result=null
    this.last=null
  }
  get next(){return this.gates[this.index]}
  lineAt(s){
    let i=this.index
    while(i>0&&s<this.gates[i-1].s)i--
    while(i<this.gates.length&&s>this.gates[i].s)i++
    const before=this.gates[i-1],next=this.gates[i]
    if(!next)return before.d
    const fraction=1-(next.s-s)/(next.s-(before?.s??this.course.start))
    return mix(before?.d??0,next.d,smooth(fraction))
  }
  check(prevS,prevD,b,elapsed,dt){
    const gate=this.next
    if(!gate||b.s<gate.s)return
    // Interpolate at the plane of the gate. Frame rate and the last steering sample
    // must not decide a close call at the edge of a post.
    const progress=clamp((gate.s-prevS)/(b.s-prevS||1),0,1)
    const time=elapsed-(1-progress)*dt
    const error=Math.abs(mix(prevD,b.d,progress)-gate.d)
    const hit=error<=gate.radius,center=error<=gate.radius*centerFraction
    this.index++
    this.hits+=Number(hit);this.centers+=Number(center)
    this.streak=hit?this.streak+1:0
    this.longest=Math.max(this.longest,this.streak)
    this.marks.push(center?2:hit?1:0)
    this.last={type:'gate',time,gate,hit,center,streak:this.streak,index:this.index}
    if(!this.next){
      const {hits,centers,longest}=this
      this.result={time,hits,centers,longest,adjusted:Math.max(0,time-centers*centerBonus),medal:medal(hits,this.gates.length)}
    }
    return this.last
  }
}
