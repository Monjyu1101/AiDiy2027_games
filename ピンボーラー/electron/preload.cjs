'use strict'
const {contextBridge, ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('desktop', {
  fullscreen: () => ipcRenderer.send('fullscreen'),
  quit: () => ipcRenderer.send('quit'),
  picture: () => ipcRenderer.invoke('picture'),
  photograph: bytes => ipcRenderer.invoke('photograph', bytes),
  effects: () => ipcRenderer.invoke('audio-bank'),
  music: song => ipcRenderer.invoke('score-music', song),
})
