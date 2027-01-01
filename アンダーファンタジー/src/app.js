import {Game} from './controller.js'

try {
  const game = new Game()
  await game.boot()
} catch (e) {
  console.error(e)
  document.querySelector('#boot').hidden = false
  document.querySelector('#loading').textContent = '起動できませんでした。' + (e.message || String(e))
}
