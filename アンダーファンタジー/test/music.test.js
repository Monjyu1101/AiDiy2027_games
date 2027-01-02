import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sceneOf} from '../src/audio/sound.js'
import {TRACKS} from '../src/audio/effects.js'
import {LANDS} from '../src/sim/lands.js'
import {scores} from '../tools/assets/scores.mjs'

test('星竜との戦いに専用曲があり、ショップとエンディングが優先される',()=>{
  assert.equal(sceneOf({page:'home'}),'title')
  for(const land of LANDS){
    const game={map:{land},arena:false}
    const theme=page=>sceneOf({page,game})
    assert.equal(theme('play'),land.id)
    game.arena=true
    const battle=land.id==='luna'?'starweave':'boss'
    assert.equal(theme('play'),battle)
    assert.equal(theme('shop'),'shop')
    assert.equal(theme('play'),battle)
    assert.equal(theme('ending'),'dawn')
  }
})

test('楽譜で生成する曲と完成音源の全曲が作品内にある',()=>{
  assert.deepEqual(TRACKS.toSorted(),[...Object.keys(scores),'starweave'].sort())
  for(const key of TRACKS){
    const bytes=readFileSync(new URL('../assets/audio/'+key+'.ogg',import.meta.url))
    assert.equal(bytes.toString('ascii',0,4),'OggS',key)
  }
})
