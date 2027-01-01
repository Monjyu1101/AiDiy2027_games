import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Mesh,MeshBasicMaterial,Scene,Vector3} from '../src/three.js'
import {Match} from '../src/sim/match.js'
import {Pilot} from '../src/sim/pilot.js'
import {Director} from '../src/render/director.js'
import {PhotoRig} from '../src/render/photo.js'
import {clearPortrait} from '../src/render/sight.js'

function rig(m,table=false) {
  const view = {director:new Director(),aspect:16/9}
  view.director.update(m,table,1/60,view.aspect)
  const photo = new PhotoRig(view,m,1,table)
  return {view,photo}
}

test('photo rig opens exactly on the live view and never rotates the play camera',()=>{
  const m = new Match()
  m.launch(1)
  for(let i=0;i<356;i++) m.step()
  assert.ok(m.ball.ride)
  for (const table of [false,true]) {
    const {view,photo} = rig(m,table)
    const camera = view.director.camera
    const q = camera.quaternion.clone(), x = camera.position.clone()
    const before = JSON.stringify(m)
    assert.ok(x.distanceTo(photo.camera.position)<1e-8)
    assert.ok(q.angleTo(photo.camera.quaternion)<1e-6)
    assert.equal(photo.table,table)
    for (let i=0;i<6;i++) {
      photo.command('KeyC')
      photo.turn(1.2, -6)
      photo.zoom(38)
      photo.update(i%2 ? 2.3 : .93)
      assert.equal(photo.current.zoom,5)
      assert.ok(photo.camera.matrixWorld.elements.every(Number.isFinite))
      assert.ok(photo.camera.projectionMatrix.elements.every(Number.isFinite))
      photo.command('KeyR')
      assert.equal(photo.current.zoom,1)
    }
    assert.deepEqual(x,camera.position)
    assert.deepEqual(q.toArray(),camera.quaternion.toArray())
    assert.equal(JSON.stringify(m),before)
  }
})

test('photo subjects cover all live balls and V still switches between board and POV',()=>{
  const m = new Match({seed:51}), pilot = new Pilot(51,.86)
  while (m.tick<6793) m.step(pilot.read(m))
  const {photo} = rig(m)
  assert.equal(photo.poses.length,5)
  for (const [i,b] of m.balls.entries()) {
    photo.command('KeyC')
    photo.update(16/9)
    assert.equal(photo.current.ball,i)
    const p = new Vector3(b.x,b.y,b.z).project(photo.camera)
    assert.ok(Math.abs(p.x)<1e-8 && Math.abs(p.y)<1e-8 && p.z<1)
  }
  photo.command('KeyC')
  assert.equal(photo.index,1)
  photo.command('KeyV')
  assert.equal(photo.index,0)
  photo.command('KeyV')
  assert.equal(photo.index,1)
})

test('a blocked portrait automatically looks around the obstacle',()=>{
  const view = {scene:new Scene(),materials:new MeshBasicMaterial()}
  const m = new Mesh(new BoxGeometry(2,2,1),view.materials)
  const center = new Vector3(21,0,33)
  m.position.copy(center).add(new Vector3(0,0,2.5))
  view.scene.add(m)
  const pose = {center,angle:0,tilt:0,distance:4.8}
  assert.equal(clearPortrait(view,pose),0)
  assert.ok(pose.angle || pose.tilt)
  m.visible = false
  Object.assign(pose,{angle:0,tilt:0})
  assert.equal(clearPortrait(view,pose),0)
  assert.equal(pose.tilt,0)
})

test('pausing mid-rebound cannot advance the live camera during a still',()=>{
  const m = new Match({seed:51}), pilot = new Pilot(51,.86), director = new Director()
  for(let n=0;n<1200;n+=4) {
    for(let i=0;i<4;i++) m.step(pilot.read(m))
    director.update(m,false,1/60,16/9)
    const frame=director.camera.quaternion.toArray()
    director.update(m,false,0,16/9)
    assert.deepEqual(director.camera.quaternion.toArray(),frame)
  }
})
