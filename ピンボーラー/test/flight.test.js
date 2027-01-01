import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene, Vector3} from '../src/three.js'
import {Flight, PERIOD} from '../src/render/dragon.js'
import {dragonForm, SPINE, LINKS, PITCH} from '../src/render/dragon-form.js'

test('the articulated model has unit normals and valid joint indices', () => {
  const shape = dragonForm(null,new Scene()).geometry
  const {normal,position,link} = shape.attributes
  assert.equal(link.count,position.count)
  assert.equal(normal.count,position.count)
  assert.ok(shape.index.count / 3 < 26000)
  const used = new Set()
  const p = new Vector3()
  for (let i = 0; i < link.count; i++) {
    const id = link.getX(i)
    assert.ok(id >= 0 && id < SPINE + LINKS)
    used.add(Math.floor(id))
    assert.ok(Math.abs(p.fromBufferAttribute(normal,i).length()-1) < .0001)
    assert.ok(Number.isFinite(p.fromBufferAttribute(position,i).lengthSq()))
  }
  assert.equal(used.size,SPINE + LINKS)
})

test('the dragon follows a continuous course with no neck or tail discontinuity on rewind', () => {
  const rig = new Flight()
  const snapshot = t => rig.update(t,.84).map(j => j.elements.slice())
  const pose = snapshot(2.3)
  const a = new Vector3(), b = new Vector3()
  const last = Array.from({length:LINKS+1},() => new Vector3())
  for (let k = 0; k <= Math.ceil(PERIOD*30); k++) {
    const bones = rig.update(k / 30,.84)
    for (let i = 0; i <= LINKS; i++) {
      const m = bones[SPINE+i]
      a.set(0,0,-i*PITCH).applyMatrix4(m)
      if (i) {
        const distance = a.distanceTo(b)
        assert.ok(distance > .94 && distance < 2.04)
      }
      if (k) assert.ok(a.distanceTo(last[i]) < .65)
      assert.ok(Math.abs(m.determinant()-1)<.0001)
      last[i].copy(a)
      b.copy(a)
    }
  }
  assert.deepEqual(snapshot(2.3),pose)
})
