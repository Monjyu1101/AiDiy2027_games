// Sets application metadata on the new portable EXE only. The
// Electron runtime under node_modules stays unchanged.
import {readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join,resolve,relative} from 'node:path'

const wide=text=>Buffer.from(text+'\0','utf16le')
const align=b=>Buffer.concat([b,Buffer.alloc((4-b.length%4)%4)])
function item(key,value=Buffer.alloc(0),children=[],isText=true) {
  const prefix=align(Buffer.concat([Buffer.alloc(6),wide(key)]))
  const parts=[prefix]
  if(value.length)parts.push(children.length?align(value):value)
  children.forEach((c,i)=>parts.push(i===children.length-1?c:align(c)))
  const buf=Buffer.concat(parts)
  buf.writeUInt16LE(buf.length,0)
  buf.writeUInt16LE(value.length/(isText?2:1),2)
  buf.writeUInt16LE(isText?1:0,4)
  return buf
}
function info(pkg) {
  const [hi,lo,patch]=pkg.version.split('.').map(Number)
  const a=hi*65536+lo,b=patch*65536
  const fixed=Buffer.alloc(52)
  const values=[0xfeef04bd,0x10000,a,b,a,b,63,0,0x40004,1,0,0,0]
  values.forEach((value,i)=>fixed.writeUInt32LE(value,4*i))
  const strings={
    FileDescription:pkg.productName,ProductName:pkg.productName,InternalName:pkg.productName,
    OriginalFilename:pkg.productName+'.exe',FileVersion:pkg.version,ProductVersion:pkg.version,
    Comments:pkg.description
  }
  const table=item('041104B0',undefined,Object.entries(strings).map(([k,v])=>item(k,wide(v))))
  const lang=item('Translation',Buffer.from([0x11,0x04,0xb0,0x04]),[],false)
  return item('VS_VERSION_INFO',fixed,[item('StringFileInfo',undefined,[table]),item('VarFileInfo',undefined,[lang])],false)
}

export function brand(root,target,pkg,base,source) {
  if(process.platform!=='win32')return
  const staging=/^compile-[A-Za-z0-9_-]+$/.test(relative(join(root,'.check'),base))
  if(!staging ||
      resolve(target)!==resolve(base,pkg.productName,pkg.productName+'.exe'))throw Error('Not a build output')
  copyFileSync(source,target)
  const version=join(base,'version.bin')
  writeFileSync(version,info(pkg))
  const icon=join(root,'assets','icons','icon.ico')
  const action=readFileSync(new URL('./branding.ps1',import.meta.url),'utf8')
  execFileSync('powershell.exe',['-NoLogo','-NoProfile','-NonInteractive','-Command',action],
    {stdio:'inherit',windowsHide:true,env:{...process.env,GAME_ICON:icon,GAME_EXE:target,GAME_VERSION:version}})
}
