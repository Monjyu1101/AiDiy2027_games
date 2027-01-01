'use strict'
const fs = require('node:fs')
const path = require('node:path')

function writeWav(filename, encoded) {
  const pcm = Buffer.from(encoded, 'base64')
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(2, 22)
  header.writeUInt32LE(48000, 24)
  header.writeUInt32LE(48000 * 4, 28)
  header.writeUInt16LE(4, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(pcm.length, 40)
  fs.writeFileSync(filename, Buffer.concat([header, pcm]))
}

module.exports = async ({run, report, output}) => {
  const {data, ...result} = await run('check.testAudio(check.app.sound)')
  writeWav(path.join(output, 'audio-test.wav'), data)
  fs.writeFileSync(path.join(output, 'audio-test.json'), JSON.stringify(result, null, 2))
  report('AUDIO', result)
}
module.exports.writeWav = writeWav
