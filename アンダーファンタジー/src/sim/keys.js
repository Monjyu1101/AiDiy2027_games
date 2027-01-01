export const LEFT=1, RIGHT=2, DOWN=4, UP=8, JUMP=16, ATTACK=32, DASH=64, MAGIC=128, USE=256
export const HZ = 120, DT = 1 / HZ
export const GRAVITY = 24
export const SPEED = 5.65, LEAP = 11.1
export const actions = [
  ['left','左へ移動','ArrowLeft','KeyA',LEFT],
  ['right','右へ移動','ArrowRight','KeyD',RIGHT],
  ['down','降りる・急降下','ArrowDown','KeyS',DOWN],
  ['up','調べる・上斬り','ArrowUp','KeyW',UP],
  ['jump','ジャンプ','Space','KeyZ',JUMP],
  ['attack','剣で攻撃','KeyX','KeyJ',ATTACK],
  ['dash','ダッシュ','KeyC','ShiftLeft',DASH],
  ['magic','星魔法','KeyV','KeyK',MAGIC],
  ['shop','４次元ショップ','KeyE','Tab',0],
  ['map','地図','KeyM','KeyQ',0]
]
export const keyName = k => ({ArrowLeft:'←',ArrowRight:'→',ArrowDown:'↓',ArrowUp:'↑',Space:'Space',
  ShiftLeft:'Shift',ShiftRight:'右Shift',Escape:'Esc',Slash:'/',Comma:',',Period:'.',Semicolon:';',BracketLeft:'[',BracketRight:']'}[k] || k.replace(/^Key|^Digit/,''))
export const defaults = () => Object.fromEntries(actions.map(([id,,key])=>[id,key]))
