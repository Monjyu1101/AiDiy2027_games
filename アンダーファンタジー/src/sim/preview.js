import {stream} from '../math.js'
import {HZ} from './keys.js'
import {offer,maxHealth} from './items.js'
import {pinInfo} from './charms.js'

export const TRY_SECONDS=12

// Mirror the running cave, including references from the boss, platforms
// and projectiles into the same object graph. Restore the generator from
// its current state without advancing the actual cave's random sequence.
export function copyWorld(original) {
  const {random,...state}=original
  const copy=Object.assign(Object.create(Object.getPrototypeOf(original)),structuredClone(state))
  copy.random=stream(random.state())
  return copy
}

export function previewOffer(p,selection) {
  if(selection?.startsWith('pin-')){
    const key=selection.slice(4),q=pinInfo(p,key)
    if(!q||q.locked||q.worn)return null
    return {pin:true,key,name:q.item.name,price:q.owned?0:q.item.price,icon:q.item.icon}
  }
  if(!selection?.startsWith('item-'))return null
  const key=selection.slice(5),q=offer(p,key)
  if(!q||q.full||q.item.instant&&p.hp>=maxHealth(p))return null
  return {pin:false,key,name:q.item.name,price:q.price,icon:q.item.icon}
}

export class Preview {
  static open(source,selection) {
    if(source?.state!=='play')return null
    const deal=previewOffer(source.data,selection)
    if(!deal)return null
    return new Preview(source,selection,deal)
  }
  constructor(source,selection,deal) {
    this.original=source
    this.selection=selection
    this.deal=deal
    this.until=source.tick+HZ*TRY_SECONDS
    const g=this.game=copyWorld(source)
    const p=g.data
    // Use the shop's real upgrade logic, even if the player is still saving.
    // A loan covers exactly the price and never enters the gold ledger.
    p.gold+=deal.price
    if(!(deal.pin?g.pin(deal.key):g.buy(deal.key)))throw Error('invalid shop preview')
    p.stats.spent=source.data.stats.spent
    p.stats.purchases=source.data.stats.purchases
    g.read()
    g.changed=false
  }
  get left(){return Math.max(0,(this.until-this.game.tick)/HZ)}
  get done(){return this.game.state!=='play'||this.left<=0}
}
