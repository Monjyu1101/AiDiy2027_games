import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from '../src/three.js'
import {Cave,describeCave,carve} from '../src/render/cave.js'
import {Workshop,fromBuffers} from '../src/render/workshop.js'
import {Studio} from '../src/render/studio.js'
import {stage} from '../src/sim/stages.js'
import {ambient} from '../src/render/ambient.js'
import {mona} from '../src/render/mona.js'
import {edges,hypercube} from '../src/dimension.js'
import {World} from '../src/sim/world.js'
import {journey,depart} from '../src/sim/journey.js'

function transfer(g) {
  const {position,ink,glaze,normal}=g.attributes
  const arrays=[position.array,ink.array,glaze.array,normal.array,g.index.array]
  return structuredClone({arrays,bound:g.boundingSphere},{transfer:arrays.map(a=>a.buffer)})
}
test('parallel geometry matches rebuilding a visible piece on demand, including the bounding sphere',()=>{
  const pieces=describeCave(stage(3))
  for(const part of [pieces[0],pieces.at(-2)]) {
    const copy=transfer(carve(part))
    const fromWorker=fromBuffers(copy.arrays,copy.bound)
    const local=carve(part)
    assert.deepEqual(fromWorker.boundingSphere,local.boundingSphere)
    for(const attr of ['position','normal','ink','glaze']) {
      assert.deepEqual(fromWorker.attributes[attr].array,local.attributes[attr].array)
      assert.equal(fromWorker.attributes[attr].normalized,local.attributes[attr].normalized)
    }
    assert.deepEqual(fromWorker.index.array,local.index.array)
  }
})
test('only visible meshes enter the scene, late results cannot resurrect a discarded stage',()=>{
  const studio=new Studio(new Scene())
  const workshop=new Workshop()
  workshop.stop()
  const map=stage(2),pieces=workshop.enter(map,2)
  const cave=new Cave(studio,map,pieces)
  const old=workshop.active.ticket
  assert.equal(studio.scene.children.length,0)
  cave.show(2,4)
  const count=studio.scene.children.length
  assert.ok(count>1 && count<pieces.length)
  cave.show(2,4)
  assert.equal(studio.scene.children.length,count)
  cave.show(28,4)
  assert.ok(studio.scene.children.length>count)
  cave.dispose()
  assert.equal(studio.scene.children.length,0)
  workshop.enter(stage(3),2)
  workshop.receive({ticket:old,id:0})
  assert.equal(workshop.active.index,3)
  assert.equal(studio.scene.children.length,0)
  studio.dispose()
})
test('all four miniature scenes balance their model transforms and use finite vertices',()=>{
  const s=new Studio(new Scene())
  for(let i=0;i<4;i++){
    ambient(s,i,.68,7,10)
    s.flush()
    assert.equal(s.top,0)
    assert.ok(s.scene.children.some(c=>c.visible))
  }
  for(const batch of s.library.values()){
    for(const field of ['position','normal'])assert.ok(batch.geo.attributes[field].array.every(Number.isFinite))
    assert.ok(batch.mesh.instanceMatrix.array.every(Number.isFinite))
  }
  s.dispose()
})
test("Mona's four dimensional sign is a rotating hypercube with 32 distinct edges",()=>{
  assert.equal(edges.length,32)
  assert.equal(new Set(edges.map(([i,j])=>[Math.min(i,j),Math.max(i,j)].join('/'))).size,32)
  for(let i=0;i<16;i++)assert.equal(edges.filter(p=>p.includes(i)).length,4)
  for(const [i,j] of edges)assert.ok([1,2,4,8].includes(i^j))
  for(const t of [0,.357,1,3.14,99,763.53]){
    const pts=hypercube(t)
    assert.equal(pts.length,16)
    assert.ok(pts.flat().every(Number.isFinite))
  }
  assert.notDeepEqual(hypercube(0),hypercube(1))
})
test('the flying book visits a working rest stop on every course and never blocks treasure',()=>{
  const s=new Studio(new Scene())
  for(let i=0;i<12;i++){
    const p=journey()
    p.unlocked=i
    assert.equal(depart(p,i),true)
    const g=new World(p),m=g.map.merchant
    assert.equal(g.nearMona,false)
    assert.ok(g.map.lamps.some(t=>m.stop===t.x&&m.y===t.y))
    Object.assign(g.h,{x:m.stop,y:m.y})
    assert.equal(g.nearMona,true,'rest stop '+i)
    g.nearChest=0
    assert.equal(g.nearMona,false)
    mona(s,g,i*1.68,m)
    s.flush()
    assert.equal(s.library.get('cube-node').mesh.count,16)
    assert.equal(s.library.get('cube-ray').mesh.count,32)
    for(const batch of s.library.values()){
      assert.ok(batch.mesh.instanceMatrix.array.every(Number.isFinite))
    }
    if(i%3===2)assert.equal(new World(p,true).map.merchant,null)
  }
  for(const b of s.library.values())for(const name of ['normal','position'])
    assert.ok(b.geo.attributes[name].array.every(Number.isFinite))
  s.dispose()
})
