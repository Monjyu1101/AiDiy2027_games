export const FX = [
  'cursor', 'accept', 'back', 'view', 'draw', 'notch', 'max', 'launch', 'gate',
  'flip', 'release', 'strike', 'rubber', 'wall', 'post', 'steel', 'sling',
  'blue', 'gold', 'red', 'lane', 'target', 'rail', 'exit', 'boost',
  'bank', 'skill', 'level', 'charged', 'rush', 'spawn', 'jackpot', 'calm',
  'lostExtra', 'save', 'drain', 'ready', 'finish', 'record', 'unstick',
  'rolling', 'railbed', 'air', 'charge', 'chime', 'ring', 'perfect','nudge'
]
export const LOOPING = ['rolling', 'railbed', 'air', 'charge']
export const RATE = 48000

// Mono 16-bit PCM slices. The same order is used by the offline synthesizer.
export function unpack(bank) {
  const data = new DataView(bank)
  if (data.getUint32(0) !== 0x50423031 || data.getUint32(4, true) !== RATE ||
      data.getUint32(8, true) !== FX.length) throw Error('効果音の形式が正しくありません。')
  const samples = {}
  let pos = 12
  for (const key of FX) {
    const n = data.getUint32(pos, true)
    pos += 4
    if (!n || pos + n * 2 > bank.byteLength) throw Error('効果音の長さが正しくありません。')
    samples[key] = new Int16Array(bank, pos, n)
    pos += 2 * n
  }
  if (pos !== bank.byteLength) throw Error('効果音のデータが欠落しています。')
  return samples
}
