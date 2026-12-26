// All image inputs come from the photo registries or the local weather art.
// Small villages get a sky scene and an exact locator, never a different town.
export function heroFiles(photos,weather){
 const files={};
 for(const photo of Object.values(photos))files['n:'+photo.src]=photo.src;
 for(const [slug,p] of Object.entries(weather.portraits))files['w:'+slug]=p.img;
 for(const [slug,p] of Object.entries(weather.counties))files['w:'+slug]=p.src;
 files['w:sky']='/assets/laiks/sky/partly-cloudy.webp';
 return files;
}
