// Keep the serving bundle small. Copy only the credit fields from the
// responsible photo catalog, preserving the exact public attribution links.
// Run from the repository after adding or replacing news photographs.
const fs=require('node:fs');
const path=require('node:path');
const data=name=>require('../_data/'+name+'.json');

function attributions(){
 const sources=new Map();
 function add(item,credit){
  if(!item?.src||!item.author||!item.licenseUrl)return;
  const author=item.creditLv||item.author;
  const license=item.licenseUrl.replace(/^http:/,'https:');
  if(!license.startsWith('https://'))throw Error(item.src);
  sources.set(item.src,{credit,author,license});
 }
 for(const photo of Object.values(data('event-guide-photos').photos)){
  if(photo?.id)add(photo,'pasakumu-foto-'+photo.id);
 }
 for(const photo of data('blog-photos').photos)add(photo,'blog-photo-'+photo.id);
 for(const photo of Object.values(data('calendar-photos')))add(photo,photo.credit);
 for(const city of data('cities').cities)add(city.photo,city.id);
 for(const [key,photo] of Object.entries(data('news-photos')))add(photo,'zinas-'+key);
 const entries={};
 for(const [id,p] of Object.entries(require('../lib/edition/pictures.json'))){
  const entry=sources.get(p.src);
  if(entry?.credit)entries[id]=entry;
 }
 return entries;
}
module.exports=attributions;
if(require.main===module){
 const dest=path.resolve(__dirname,'../lib/edition/attributions.json');
 fs.writeFileSync(dest,JSON.stringify(attributions(),null,1)+'\n');
}
