import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene, PerspectiveCamera, Vector3} from '../src/three.js'
import {Batch,steel} from '../src/render/batch.js'
import {Visibility} from '../src/render/visibility.js'
import {Quality} from '../src/render/quality.js'
import {Balls} from '../src/render/balls.js'
import {Director} from '../src/render/director.js'
import {Match} from '../src/sim/match.js'
import {escapeY} from '../src/ui/nudge.js'
import {practiceY} from '../src/ui/training.js'

test('index ranges include on-screen solids from every view without changing triangle order', () => {
  const batch = new Batch(), scene = new Scene()
  for (let i=0;i<40;i++) {
    const angle = Math.PI*i/20
    batch.sphere([18*Math.cos(angle),i%3,18*Math.sin(angle)],1,steel,24)
  }
  // This pipe crosses the screen even when both ends are out of frame.
  batch.rod([-28,1,7],[28,1,7],.43,steel)
  const material = {}, mesh = batch.build(material,scene)
  const {index,attributes,groups} = mesh.geometry, original = index.array.slice()
  const visibility = new Visibility([mesh])
  const eye = new PerspectiveCamera(66,16/9,.03,100)
  const p = new Vector3()
  for (let i=0;i<36;i++) {
    eye.rotation.y = Math.PI*i/18
    eye.updateMatrixWorld()
    visibility.update(eye)
    let end = 0, shown = 0
    const drawn = new Uint8Array(index.count)
    for (const g of groups) {
      assert.equal(mesh.material[g.materialIndex],material)
      assert.ok(g.start>=end && g.count>0 && g.count%3===0 && g.start%3===0)
      end = g.start+g.count
      assert.ok(end<=index.count)
      drawn.fill(1,g.start,end)
      shown += g.count
    }
    assert.ok(shown>0 && shown<index.count*.75)
    for (let j=0;j<index.count;j++) {
      if (drawn[j]) continue
      p.fromBufferAttribute(attributes.position,index.array[j]).project(eye)
      assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>1)
    }
    if (i===18) assert.equal(drawn.at(-1),1)
  }
  assert.deepEqual(index.array,original)
  visibility.enabled = false
  visibility.update(eye)
  assert.deepEqual(groups,[{start:0,count:index.count,materialIndex:0}])
  visibility.enabled = true
  eye.position.set(0,70,0)
  eye.lookAt(0,100,0)
  eye.updateMatrixWorld()
  visibility.update(eye)
  assert.equal(groups.length,0)
})

function qualityFixture(t,mode=0) {
  const surface = {innerWidth:1920,innerHeight:1080,devicePixelRatio:1}
  for (const [key,val] of Object.entries(surface)) {
    const prev = Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value:val,configurable:true,writable:true})
    t.after(()=>prev ? Object.defineProperty(globalThis,key,prev) : delete globalThis[key])
  }
  const sizes = []
  const q = new Quality({resize:(w,h,limit,level)=>sizes.push([limit,level])},mode)
  const run = (fps,seconds) => {
    for (let i=0;i<fps*seconds;i++) q.sample(1/fps)
    return sizes.at(-1)
  }
  return {q,sizes,run}
}

test('the automatic scale reacts to sustained load and avoids bouncing on single stutters', t => {
  const {q,sizes,run} = qualityFixture(t)
  assert.deepEqual(run(60,1),[720,1])
  q.sample(1)
  q.sample(.21)
  run(60,2)
  assert.equal(sizes.length,1)
  assert.deepEqual(run(45,2),[720,0])
  assert.deepEqual(run(45,2.5),[624,0])
  assert.deepEqual(run(60,5),[624,0])
  assert.deepEqual(run(60,5),[720,0])
  assert.deepEqual(run(60,39),[1080,2])
  assert.equal(q.auto,6)
})

test('heavy load gets a faster response without reducing fixed quality settings', t => {
  const {q,run} = qualityFixture(t)
  assert.deepEqual(run(31,1.96),[624,0])
  assert.deepEqual(run(29,5),[432,0])
  for (const [index,fixed] of [[1,[540,0]],[2,[900,1]],[3,[1440,2]]]) {
    q.mode = index
    q.resize()
    assert.deepEqual(run(20,9),fixed)
    assert.deepEqual(run(120,20),fixed)
  }
})

test('the contact view only reveals the actual ball over a flipper, clearing the controls', () => {
  const scene = new Scene()
  const balls = new Balls({scene,deck:{uniforms:{}},uniforms:{},venue:{}})
  const director = new Director(), camera = director.camera
  const m = new Match()
  const b = m.ball
  const app = {table:false,view:{director}}
  function draw(table=false,replay=false) {
    director.reset()
    director.update(m,table,0,16/9,1,replay)
    balls.update(m,table,camera)
    return balls.items[0]
  }
  assert.equal(draw().visible,false)
  m.launch(1)
  for (let i=0;i<250;i++) m.step()
  assert.ok(b.ride)
  assert.equal(draw().visible,false)
  Object.assign(b,{x:2.5,y:.5,z:13.7,vx:-8,vy:0,vz:12,inLane:false,ride:null})
  const mesh = draw()
  assert.equal(mesh.material,balls.contact)
  assert.equal(mesh.material.uniforms.opacity.value,1)
  assert.ok(mesh.visible)
  assert.deepEqual(mesh.position.toArray(),[b.x,b.y,b.z])
  assert.ok(practiceY(app,720)+95<360)
  assert.ok(escapeY(false,720)+24<360)
  assert.equal(escapeY(true,720),660)
  draw(false,true)
  const p = new Vector3()
  for (let i=0;i<mesh.geometry.attributes.position.count;i++) {
    p.fromBufferAttribute(mesh.geometry.attributes.position,i).add(mesh.position).project(camera)
    assert.ok((1-p.y)*360<654)
  }
  assert.equal(draw(true).material,balls.standard[0])
  m.addBall(1)
  m.focus=m.balls[1].id
  assert.equal(draw().material,balls.standard[0])
  assert.ok(mesh.visible && !balls.items[1].visible)
})
