import {test} from 'node:test'
import assert from 'node:assert/strict'
import {keyName} from '../src/input.js'

test('physical driving keys win on non-US layouts',()=>{
  assert.equal(keyName({code:'KeyW',key:'z'}),'KeyW')
  assert.equal(keyName({code:'NumpadEnter',key:'Enter'}),'Enter')
  assert.equal(keyName({code:'ShiftRight'}),'ShiftRight')
})

test('logical keys drive the demo, menus and car without scan codes',()=>{
  for(const [key,expected] of [['d','KeyD'],['V','KeyV'],['Escape','Escape'],['Esc','Escape'],
    [' ','Space'],['Spacebar','Space'],['ArrowUp','ArrowUp'],['Enter','Enter']]){
    assert.equal(keyName({key}),expected)
    assert.equal(keyName({key,code:'Unidentified'}),expected)
  }
  assert.equal(keyName({key:'Shift',location:2}),'ShiftRight')
  assert.equal(keyName({key:'Shift',location:1}),'ShiftLeft')
})

test('Windows virtual key fallback only maps known codes',()=>{
  for(const [keyCode,expected] of [[68,'KeyD'],[27,'Escape'],[32,'Space'],[13,'Enter'],
    [38,'ArrowUp'],[37,'ArrowLeft'],[229,'']]){
    assert.equal(keyName({key:'Unidentified',keyCode}),expected)
    assert.equal(keyName({key:'Process',keyCode}),expected)
  }
  assert.equal(keyName({}),'')
})
