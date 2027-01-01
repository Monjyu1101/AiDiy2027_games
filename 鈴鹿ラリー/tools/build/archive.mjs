// UTF-8 ZIP32, no external installer, tools or locale-dependent filenames.
// Only local build outputs below the product directory are archived.
import {openSync,readFileSync,writeFileSync,writeSync,closeSync,readdirSync,statSync,mkdirSync,createReadStream} from 'node:fs'
import {join,dirname,basename,resolve,sep} from 'node:path'
import {deflateRawSync,inflateRawSync,crc32} from 'node:zlib'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'

export async function digest(file) {
  const hash=createHash('sha256')
  for await(const part of createReadStream(file))hash.update(part)
  return hash.digest('hex')
}
function* walk(root,base='') {
  for(const file of readdirSync(join(root,base),{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)) {
    const path=base+file.name
    if(file.isDirectory())yield* walk(root,path+'/')
    else if(file.isFile()) yield path
    else throw Error('Skipped unsupported directory entry '+path)
  }
}

export async function archive(folder,output) {
  const index=[],now=new Date()
  const time=now.getHours()*2048+now.getMinutes()*32+Math.floor(now.getSeconds()/2)
  const day=(now.getFullYear()-1980)*512+(now.getMonth()+1)*32+now.getDate()
  const flags=0x800
  let length=0
  const writer=openSync(output,'w')
  const store=data=>{
    for(let offset=0;offset<data.length;) {
      const n=writeSync(writer,data,offset,data.length-offset)
      assert.ok(n>0)
      offset+=n
      length+=n
    }
    assert.ok(length<0xffffffff,'Zip64 needed')
  }
  try {
    for(const path of walk(folder)) {
      const name=Buffer.from(basename(folder)+'/'+path,'utf8')
      const file=join(folder,path)
      const content=readFileSync(file)
      const method=/\.(?:png|ogg|ico|jpg|webp)$/i.test(path)||!content.length?0:8
      const payload=method?deflateRawSync(content,{level:6}):content
      const offset=length
      const header=Buffer.alloc(30)
      header.writeUInt32LE(0x04034b50,0)
      header.writeUInt16LE(20,4)
      header.writeUInt16LE(flags,6)
      header.writeUInt16LE(method,8)
      header.writeUInt16LE(time,10)
      header.writeUInt16LE(day,12)
      header.writeUInt32LE(crc32(content),14)
      header.writeUInt32LE(payload.length,18)
      header.writeUInt32LE(content.length,22)
      header.writeUInt16LE(name.length,26)
      store(header)
      store(name)
      store(payload)
      const entry=Buffer.alloc(46+name.length)
      entry.writeUInt32LE(0x02014b50,0)
      entry.writeUInt16LE(20,4)
      header.copy(entry,6,4)
      entry.writeUInt32LE(offset,42)
      name.copy(entry,46)
      index.push(entry)
    }
    const dirOffset=length
    index.forEach(store)
    const tail=Buffer.alloc(22)
    tail.writeUInt32LE(0x06054b50)
    tail.writeUInt16LE(index.length,8)
    tail.writeUInt16LE(index.length,10)
    tail.writeUInt32LE(length-dirOffset,12)
    tail.writeUInt32LE(dirOffset,16)
    store(tail)
  } finally {closeSync(writer)}
  const hash=await digest(output)
  writeFileSync(output+'.sha256',hash+'  '+basename(output)+'\n')
  return {file:output,sha256:hash,bytes:statSync(output).size,files:index.length}
}

export function verifyArchive(zip,source,destination=null) {
  const expected=new Set(walk(source))
  const data=readFileSync(zip)
  const end=data.length-22
  assert.equal(data.readUInt32LE(end),0x06054b50)
  let pos=data.readUInt32LE(end+16)
  const count=data.readUInt16LE(end+10)
  assert.equal(count,expected.size)
  for(let i=0;i<count;i++) {
    assert.equal(data.readUInt32LE(pos),0x02014b50)
    assert.equal(data.readUInt16LE(pos+8),0x800)
    const n=data.readUInt16LE(pos+28),offset=data.readUInt32LE(pos+42)
    const item=data.toString('utf8',pos+46,pos+46+n)
    const name=item.slice(basename(source).length+1)
    assert.ok(item.startsWith(basename(source)+'/')&&expected.delete(name),'Unexpected archive member '+item)
    assert.equal(data.readUInt32LE(offset),0x04034b50)
    assert.equal(data.toString('utf8',offset+30,offset+30+n),item)
    const len=data.readUInt32LE(pos+24)
    assert.equal(len,statSync(join(source,name)).size)
    const start=offset+30+n
    const bytes=data.subarray(start,start+data.readUInt32LE(pos+20))
    const tmp=data.readUInt16LE(pos+10)===8?inflateRawSync(bytes,{maxOutputLength:len}):bytes
    assert.equal(crc32(tmp),data.readUInt32LE(pos+16))
    assert.ok(tmp.equals(readFileSync(join(source,name))),'Input mismatch '+name)
    if(destination) {
      const target=resolve(destination,item)
      assert.ok(target.startsWith(resolve(destination)+sep))
      mkdirSync(dirname(target),{recursive:true})
      writeFileSync(target,tmp,{flag:'wx'})
    }
    pos+=46+n
  }
  assert.equal(pos,end)
  assert.equal(expected.size,0)
  return count
}
