'use strict'
const {ipcMain}=require('electron')
const {readFile}=require('node:fs/promises')
const path=require('node:path')

// 読み込み先を同梱曲に限定する。
module.exports=function registerMusic(root){
  ipcMain.handle('music-track',async(_event,name)=>{
    if(!['asahi','gravel'].includes(name))throw Error('不明な曲です')
    const bytes=await readFile(path.join(root,'assets','audio',name+'.ogg'))
    return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
  })
}
