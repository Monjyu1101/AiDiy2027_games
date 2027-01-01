import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lapRecords,raceHistory,stageRecords} from '../src/profile.js'

test('existing time, splits, and ghost arrays load without changing valid results',()=>{
  const value={time:123.45,sectors:[22,51,87,123.45],ghost:[[0,0,0],[0,0,0],[250,12,453]]}
  const original={0:value,2:{time:141}}
  assert.deepEqual(lapRecords(original),original)
  assert.deepEqual(raceHistory({races:4,wins:1,clean:27,podiums:3,best:129.5}),
    {races:4,wins:1,clean:27,podiums:3,best:129.5})
})
test('a malformed ghost or invalid split does not take a good lap time down with it',()=>{
  const record={time:130,sectors:[23,17,108,130],ghost:[[120,0,0],[75,0,0]]}
  assert.deepEqual(lapRecords({0:record,1:{time:85,ghost:[null,4]},2:{time:'123'}}),{0:{time:130},1:{time:85}})
  assert.deepEqual(lapRecords(null),{})
  assert.deepEqual(raceHistory({races:'invalid',wins:-2,clean:null,podiums:1.5,best:Infinity}),
    {races:0,wins:0,clean:0,podiums:0})
})
test('gate medals can be restored from actual hits alone',()=>{
  const stored={'0-0':{hits:8,adjusted:32.4},'2-4':{hits:40,adjusted:123,medal:1},'1-1':{hits:11,adjusted:19}}
  assert.deepEqual(stageRecords(stored),{'0-0':{hits:8,adjusted:32.4,medal:2},'2-4':{hits:40,adjusted:123,medal:3}})
})

test('rally ghost data retains pitch, ride height and drift but rejects corrupt poses',()=>{
  const record={time:162,ghost:[[55,-12,31,237,-75,134],[123,-8,27,251,-102,128]]}
  assert.deepEqual(lapRecords({1:record}),{1:record})
  record.ghost[1][4]=null
  assert.deepEqual(lapRecords({1:record}),{1:{time:162}})
})

