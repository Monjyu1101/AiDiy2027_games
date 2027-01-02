import {join} from 'node:path'
import {styleText} from 'node:util'
import {readFileSync,writeFileSync} from 'node:fs'
import {NtExecutable,NtExecutableResource,Data,Resource} from 'resedit'

// Only the new portable build gets application resources. The Electron runtime
// in node_modules is never changed. The generated application is unsigned.
export function writeGameExe(sourcePath,targetPath,iconPath,pkg){
  if(sourcePath===targetPath)throw Error('An output file is required')
  const exe=NtExecutable.from(readFileSync(sourcePath),{ignoreCert:true})
  const res=NtExecutableResource.from(exe)
  const icons=Data.IconFile.from(readFileSync(iconPath)).icons.map(entry=>entry.data)
  const groups=Resource.IconGroupEntry.fromEntries(res.entries)
  if(!groups.length||!icons.length)throw Error('Missing icon resources')
  for(const {id,lang} of groups){
    Resource.IconGroupEntry.replaceIconsForResource(res.entries,id,lang,icons)
  }
  for(const info of Resource.VersionInfo.fromEntries(res.entries)){
    for(const translation of info.getAllLanguagesForStringValues()){
      const {productName,version}=pkg
      info.setFileVersion(version,translation.lang)
      info.setProductVersion(version,translation.lang)
      info.removeStringValue(translation,'CompanyName')
      info.setStringValues(translation,{
        FileDescription:productName,ProductName:productName,ProductVersion:version,
        FileVersion:version,InternalName:pkg.name,OriginalFilename:productName+'.exe'
      })
    }
    info.outputToResourceEntries(res.entries)
  }
  res.outputResource(exe)
  writeFileSync(targetPath,Buffer.from(exe.generate()))
}

export function verifyGameExe(file,iconPath,pkg){
  const exe=NtExecutable.from(readFileSync(file))
  const {entries}=NtExecutableResource.from(exe)
  const refs=Data.IconFile.from(readFileSync(iconPath)).icons
  const group=Resource.IconGroupEntry.fromEntries(entries)[0]
  const embedded=group.getIconItemsFromEntries(entries)
  if(embedded.length!==refs.length||embedded.some((item,i)=>!Buffer.from(item.generate()).equals(Buffer.from(refs[i].data.generate())))){
    throw Error('Icon resources did not round-trip')
  }
  const info=Resource.VersionInfo.fromEntries(entries)[0]
  const strings=info.getStringValues(info.getAllLanguagesForStringValues()[0])
  if(strings.ProductName!==pkg.productName||strings.FileDescription!==pkg.productName||strings.ProductVersion!==pkg.version){
    throw Error('Application identity mismatch')
  }
  const sizes = group.icons.map(i=>i.width||256).join(', ')
  console.log(styleText('blueBright', `[OK] Windows の製品情報とアイコンを確認しました: ${strings.ProductName} ${strings.ProductVersion}（${sizes} px）`))
}

export function brand(root, target, pkg, base, source) {
  const icon = join(root, 'assets', 'icons', 'icon.ico')
  writeGameExe(source, target, icon, pkg)
  verifyGameExe(target, icon, pkg)
}
