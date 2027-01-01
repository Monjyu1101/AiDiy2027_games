import {road} from './track.js'

// A short approach leaves time to set the line and brake for a chosen corner.
export const practicePoints=[
  ['メインストレート',0,0],['S字コーナー',740,36],['デグナー',1800,47],
  ['ヘアピン',2435,36],['西シケイン',2845,28],['スプーン',3290,44],
  ['130R',4280,56],['最終シケイン',4970,48]
].map(([name,s,v])=>({name,s,v:Math.min(v,road(s).safe*.86)}))

export const rewindSeconds=6
const samplePeriod=.1

// Free ride has no opponents or persistent lap records. Only this mode can
// restore an earlier state. Include sector and lap bookkeeping at the line.
export class Practice {
  constructor(race,index){
    const {s,v}=practicePoints[index]||practicePoints[0]
    this.intro=s>0
    if(this.intro){
      const gear=v>=50?6:v>=41?5:v>=32?4:3
      Object.assign(race.me,{s,v,gear,rpm:6400})
    }
    this.samples=[]
    this.capture(race)
  }
  capture(race){
    const samples=this.samples
    if(samples.length&&race.elapsed-samples.at(-1).elapsed<samplePeriod-1e-6)return
    samples.push({me:{...race.me},elapsed:race.elapsed,lapStart:race.lapStart,
      sectors:race.sectorTimes.slice(),times:race.times.length,fastest:race.fastest,
      topSpeed:race.topSpeed,intro:this.intro})
    if(samples.length>4*rewindSeconds/samplePeriod+1)samples.shift()
  }
  rewind(race){
    const {samples}=this
    const target=race.elapsed-rewindSeconds
    while(samples.length>1&&samples.at(-1).elapsed>target+1e-6)samples.pop()
    const at=samples.at(-1)
    const seconds=race.elapsed-at.elapsed
    Object.assign(race.me,at.me)
    race.elapsed=at.elapsed;race.lapStart=at.lapStart
    race.sectorTimes=at.sectors.slice()
    race.times.length=at.times
    race.fastest=at.fastest;race.topSpeed=at.topSpeed
    this.intro=at.intro
    race.events.length=0
    return seconds
  }
}
