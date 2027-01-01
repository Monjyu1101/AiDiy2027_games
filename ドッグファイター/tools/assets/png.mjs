import {writeFileSync,readFileSync} from 'node:fs'
import {deflateSync,inflateSync,crc32} from 'node:zlib'

function chunk(name, bytes) {
  const block=Buffer.alloc(bytes.length+12)
  block.writeUInt32BE(bytes.length,0)
  block.write(name,4)
  bytes.copy(block,8)
  block.writeUInt32BE(crc32(block.subarray(4,-4)),bytes.length+8)
  return block
}

export function writeRGB(path,w,h,pixels) {
  const header=Buffer.alloc(13)
  header.writeUInt32BE(w,0)
  header.writeUInt32BE(h,4)
  header[8]=8
  header[9]=2
  const lines=Buffer.alloc(h*(w*3+1))
  for (let y=0;y<h;y++) lines.set(pixels.subarray(y*w*3,(y+1)*w*3),y*(w*3+1)+1)
  writeFileSync(path, Buffer.concat([
    Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(lines,{level:6})),chunk('IEND',Buffer.alloc(0))
  ]))
}

// Reader for the filter-0 RGB arrays emitted above, used by Node tests.
export function readRGB(path) {
  const file=readFileSync(path)
  const w=file.readUInt32BE(16), h=file.readUInt32BE(20)
  const lines=inflateSync(file.subarray(41,41+file.readUInt32BE(33)))
  const pixels=Buffer.alloc(3*w*h)
  for (let y=0;y<h;y++) lines.copy(pixels,y*w*3,y*(w*3+1)+1,(y+1)*(w*3+1))
  return pixels
}
