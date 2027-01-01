import * as T from '../three.js'
async function load(name){
  const map=await new T.TextureLoader().loadAsync(new URL('../../assets/images/'+name+'.png',import.meta.url).href)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
export const [day,sunset,trees]=await Promise.all(['day','dusk','canopy'].map(load))
