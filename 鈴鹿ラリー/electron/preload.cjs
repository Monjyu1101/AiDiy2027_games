'use strict'
const {contextBridge, ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('desktop', {
  music: name => ipcRenderer.invoke('music-track', name),
  fullscreen: () => ipcRenderer.send('fullscreen'),
  quit: () => ipcRenderer.send('quit'),
})
