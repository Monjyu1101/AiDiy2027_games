// Build-only SVG rasterizer. This process opens no visible browser windows.
const {app,BrowserWindow}=require('electron')
const path=require('node:path'),fs=require('node:fs')
const temp=path.join(__dirname,'..','..','.check','icons')
app.setPath('userData',temp)
app.disableHardwareAcceleration()
app.whenReady().then(async()=>{
  const w=new BrowserWindow({show:false,webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true}})
  await w.loadURL('data:text/html;charset=utf-8,<title>Icon</title>')
  for(const n of [16,20,24,32,40,48,64,96,128,256,512,1024]) {
    const svg=fs.readFileSync(path.join(__dirname,'..','..','docs','art',n<=32?'icon-small.svg':'icon.svg'))
    const raw=await w.webContents.executeJavaScript(`(async()=>{
      const im=new Image()
      im.src='data:image/svg+xml;base64,${svg.toString('base64')}'
      await im.decode()
      const target=${n}
      const stage=(n,source)=>{
        const cv=document.createElement('canvas')
        cv.width=cv.height=n
        const c=cv.getContext('2d')
        c.imageSmoothingQuality='high'
        c.drawImage(source,0,0,n,n)
        return cv
      }
      const cv=stage(target,stage(1024,im))
      return cv.toDataURL().split(',')[1]
    })()`)
    fs.writeFileSync(path.join(temp,n+'.png'),Buffer.from(raw,'base64'))
  }
  app.exit(0)
}).catch(e=>{console.error(e);app.exit(1)})
