'use strict'
const {ipcMain}=require('electron')
const {readFile}=require('node:fs/promises')
const path=require('node:path')

// The sandboxed renderer can request this one bundled track. No path or
// network access is exposed to the page.
module.exports=function registerMenuTrack(root){
  ipcMain.handle('menu-track',async()=>{
    const bytes=await readFile(path.join(root,'assets','audio','asahi.ogg'))
    return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
  })
}
