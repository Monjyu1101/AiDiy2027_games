import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cameraBank,followLean} from '../src/render/camera.js'

const rad=Math.PI/180
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,[a,b].join(' != '))
test('cutting to the cockpit immediately follows a deep lean to either side',()=>{
  for(const lean of [-60*rad,60*rad]){
    const head=followLean(-lean,lean,1/120,true)
    near(head,lean)
    near(cameraBank(head,0,1),-.9*lean)
    const chase=cameraBank(head,0,0),wide=cameraBank(head,0,2)
    assert.ok(Math.abs(chase)>Math.abs(wide))
    assert.ok(Math.abs(chase)<Math.abs(cameraBank(head,0,1)))
    assert.ok(Math.sign(chase)===-Math.sign(head))
    near(cameraBank(lean,Math.tan(3*rad),1),(.9*(3*rad-lean)))
  }
})
test('camera strength steps down to a horizon lock in all views',()=>{
  for(const view of [0,1,2,3]){
    let value=Infinity
    for(const strength of [0,1,2,3]){
      const angle=Math.abs(cameraBank(-.9,.04,view,strength,view===3))
      assert.ok(angle>=0&&angle<value)
      value=angle
    }
    near(value,0)
    near(cameraBank(.51,-.061,view,3,view===3),0)
  }
  near(cameraBank(.9,0,1,0,true),.9*.48)
  near(cameraBank(1.4,-.1,1),-1.02)
  near(cameraBank(-1.4,.1,1),1.02)
})
test('normal steering filters abrupt input independently of frame rate',()=>{
  const answer=followLean(0,.86,.25)
  assert.ok(answer<.86&&answer>.8)
  for(const fps of [24,60,144]){
    let bank=0
    for(let k=0;k<fps/4;k++)bank=followLean(bank,.86,1/fps)
    near(bank,answer)
  }
})
