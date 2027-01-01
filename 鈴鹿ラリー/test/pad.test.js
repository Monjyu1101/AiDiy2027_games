import {test} from 'node:test'
import assert from 'node:assert/strict'
import {padState} from '../src/input.js'

function device(x=0,pressed=[],gas=0,brake=0){
  return {connected:true,mapping:'standard',axes:[x,0],buttons:Array.from({length:16},(_,i)=>({
    pressed:pressed.includes(i),value:i===7?gas:i===6?brake:Number(pressed.includes(i))}))}
}
test('standard pad has a dead zone, continuous triggers and one event per press',()=>{
  const first=padState(device(.09,[3,5],.8,.13))
  assert.deepEqual(first.input,{steer:0,gas:.8,brake:.13,handbrake:false,back:true})
  assert.deepEqual(first.keys,['KeyV'])
  const held=padState(device(-.56,[3,5],.6),first.buttons,true)
  assert.ok(Math.abs(held.input.steer+.5)<1e-6)
  assert.deepEqual(held.keys,[])
  const lost=padState(null,held.buttons)
  assert.deepEqual(lost,{keys:[],buttons:[],input:{}})
  assert.equal(padState(device(1)).input.steer,1)
  assert.equal(padState(device(-1.01)).input.steer,-1)
  assert.deepEqual(padState({...device(1),mapping:''}),lost)
})
test('D-pad, A and B work in menus, LB is scoped to race or free ride',()=>{
  assert.deepEqual(padState(device(0,[12,13,14,15])).keys,['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])
  assert.deepEqual(padState(device(0,[0,1])).keys,['Enter','Escape'])
  assert.deepEqual(padState(device(0,[2,3,4,9,12]),[],true).keys,['KeyR','KeyV','KeyE','Escape','KeyH'])
  assert.deepEqual(padState(device(0,[4]),[],true,true).keys,['KeyQ'])
})

test('A applies the handbrake only while driving and the lever releases with the button',()=>{
  const p=device(.7,[0])
  const menu=padState(p)
  assert.equal(menu.input.handbrake,false)
  const held=padState(p,menu.buttons,true)
  assert.equal(held.input.handbrake,true)
  assert.equal(padState(device(.7),held.buttons,true).input.handbrake,false)
})

