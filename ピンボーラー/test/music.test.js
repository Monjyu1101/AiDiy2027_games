import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Sound} from '../src/audio/sound.js'

test('タイムアタックの曲を龍星ラッシュ中だけ切り替え、リプレイでも同じ曲を選ぶ', () => {
  const sound = new Sound({})
  let levels
  sound.mixer = {music(...gains) { levels = gains }, bed() {}, still() {}, cancel() {}}
  const audible = () => levels.map(gain => gain > 0)
  const rush = on => sound.update({rush:on, power:0, rate:1, ball:{x:0}}, {table:true})
  sound.scene('home', false)
  assert.deepEqual(audible(), [true, false, false, false])
  sound.scene('play', true, 'arcade')
  assert.deepEqual(audible(), [false, true, false, false])
  for (const page of ['play', 'replay']) {
    sound.scene(page, true, 'time')
    assert.deepEqual(audible(), [false, false, false, true])
    const normal = levels[3]
    sound.hold(true)
    assert.ok(levels[3] > 0 && levels[3] < normal)
    sound.hold(false)
    assert.equal(levels[3], normal)
    rush(true)
    assert.deepEqual(audible(), [false, true, true, false])
    rush(false)
    assert.deepEqual(audible(), [false, false, false, true])
  }
})
