import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute,Color,Group,Mesh} from '../src/three.js'
import {liveries,colorsAvailable,newlyAvailable} from '../src/sim/liveries.js'
import {paintwork} from '../src/render/paintwork.js'
import {paint} from '../src/sim/race.js'

test('three starting colors and four goals derive from existing player records',()=>{
  const initial=colorsAvailable()
  assert.equal(initial.length,liveries.length)
  assert.equal(liveries[0].body,paint[0])
  assert.deepEqual(initial,[true,true,true,false,false,false,false])
  assert.deepEqual(colorsAvailable({wins:0},{0:{}},{'1-1':{medal:1}}),initial)
  const timed=colorsAvailable({}, {1:{time:151}})
  assert.deepEqual(newlyAvailable(initial,timed),[liveries[4]])
  const firstGold=colorsAvailable({wins:1},{1:{time:150}},{'0-4':{medal:3}})
  assert.deepEqual(newlyAvailable(timed,firstGold),[liveries[3],liveries[5]])
  const medals=Object.fromEntries([0,1,2,3,4].map(i=>[i%3+'-'+i,{medal:3}]))
  const all=colorsAvailable({wins:2},{0:{time:152}},medals)
  assert.ok(all.every(Boolean))
  assert.deepEqual(newlyAvailable(firstGold,all),[liveries[6]])
  assert.deepEqual(newlyAvailable(all,all),[])
})
test('cycling paint does not recolor brake lamps or permanently modify the original palette',()=>{
  const root=new Group()
  const sources=[liveries[0].body,liveries[0].accent,liveries[0].stripe,'#ff2641','#ffffff']
  const values=sources.flatMap(s=>new Color(s).toArray())
  const geometry=new BufferGeometry()
  const colors=new Float32BufferAttribute(values,3)
  geometry.setAttribute('color',colors)
  root.add(new Mesh(geometry))
  const set=paintwork(root)
  for(const p of [1,5,3,6,0,4,2,0]){
    set(p)
    const {body,accent,stripe}=liveries[p]
    const expected=[body,accent,stripe,...sources.slice(3)].flatMap(s=>new Color(s).toArray())
    assert.deepEqual(colors.array,Float32Array.from(expected))
  }
  assert.deepEqual(colors.array,Float32Array.from(values))
})
