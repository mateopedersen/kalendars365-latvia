import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {crc32} from '../assets/studio/binary-exports.mjs';
import {manual,cover,publicEntry} from '../lib/edition/content.mjs';
import {places,url,ancestors,kindName} from '../lib/lv-weather/places.mjs';
import data from '../lib/lv-weather/datasets.cjs';
import manifest from '../lib/edition/social-data.cjs';
import {decodeFont,renderPanel,pack} from '../lib/edition/png.mjs';
import {coverPath,newsCard,weatherCard} from '../lib/edition/social.mjs';
import {panelFile,readPanel} from '../lib/edition/preview-pack.mjs';

const groups=new Map();
function add(page,card){
 const path=coverPath(page,card),file=panelFile(path);
 if(!groups.has(file))groups.set(file,[]);
 groups.get(file).push([path,card]);
}
for(const p of places.values())add(url(p),weatherCard(p,ancestors(p),data.geo.points[p.slug],kindName[p.kind]));
const now=Date.now();
for(const [path,a] of manual)if(publicEntry(a,now))add(path,newsCard(a.title,a,cover(a),'Latvija'));
const font=await decodeFont(await readFile('_site/assets/priekskats/'+manifest.master+'.bin'));
await mkdir(dirname('_site'+panelFile('/')),{recursive:true});
const pending=groups.entries();
let count=0,total=0;
async function build(){
 for(const [file,rows] of pending){
  const index=[],chunks=[];
  let offset=0;
  for(const [path,card] of rows){
   const panel=await renderPanel(card,font);
   index.push([path,offset,panel.length,crc32(panel)]);
   chunks.push(panel);
   offset+=panel.length;
  }
  const header=Buffer.from(JSON.stringify(index));
  const bundle=Buffer.concat([pack(header.length),header,...chunks]);
  if(bundle.length>25000000)throw Error('Oversized preview pack '+file);
  for(const [path] of rows)if(!readPanel(bundle,path))throw Error('Preview lookup failed '+path);
  await writeFile('_site'+file,bundle);
  count+=rows.length;total+=bundle.length;
 }
}
await Promise.all([build(),build(),build(),build()]);
console.log(count+' preview panels in '+groups.size+' files, '+total+' bytes');
