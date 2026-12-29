import manifest from './social-data.cjs';
import {crc32} from '../../assets/studio/binary-exports.mjs';
import {findPanel} from './preview-pack.mjs';
import {W,H,decodeFont,joinPanel,renderPanel} from './png.mjs';
import {dayTitle,allTopics} from './topics.mjs';

const encoder=new TextEncoder();
const id=str=>crc32(encoder.encode(str)).toString(36);
const imageKey=key=>manifest.photos[key];
const base='/assets/priekskats/';
export const coverPath=(page,card)=>page+'og-'+id(JSON.stringify([1,card,manifest.master]))+'.png';
export const social=(page,card)=>({
 src:coverPath(page,card),width:W,height:H,
 alt:card.point?.hub?'Laiks Latvijā · 15 dienu prognoze un Latvijas pilsētu karte':card.point?'Laikapstākļi · '+card.title+' · '+card.local+' · atrašanās vieta Latvijas kartē':
  card.section+' · '+card.title
});
export function newsCard(title,a,photo,section){
 const topic=a&&(allTopics[a.beat]||allTopics[a.section]);
 return {photo:imageKey('n:'+photo.src),title,section:topic||section||'Ziņas',date:a?dayTitle(a.published):''};
}
export function countryCard(points){
 const hub=['riga','liepaja','ventspils','jelgava','daugavpils','madona','valmiera','rezekne'].map(s=>points[s]).filter(Boolean);
 return {photo:imageKey('w:sky'),title:'Laiks Latvijā',local:'Šodien, rīt un turpmākās 15 dienas',point:{hub},coords:Object.keys(points).length.toLocaleString('en-US').replace(',',' ')+' vietas'};
}
export function weatherCard(p,parents,point,kind){
 const coords=[p.lat,p.lon].map((v,i)=>v.toFixed(4).replace('.',',')+'° '+(i?'A':'Z')).join('   ');
 const context=parents.slice().reverse().map(a=>a.name).join(', ');
 const local=context||('Šodien, rīt un 15 dienām');
 return {photo:imageKey('w:'+p.slug)||imageKey('w:sky'),title:p.name,local:p.kind==='p'&&kind&&context?kind+' · '+context:local,coords,point};
}

const readAsset=async (ctx,hash)=>{
 if(!hash||!/^[a-f0-9]{20}$/.test(hash))throw Error('Missing social asset');
 const res=await ctx.env.ASSETS.fetch(new Request(new URL(base+hash+'.bin',ctx.request.url)));
 if(!res.ok||/text\/html/i.test(res.headers.get('content-type')))throw Error('Unavailable social asset');
 return new Uint8Array(await res.arrayBuffer());
};
let alphabet;
async function face(ctx){
 if(!alphabet)alphabet=await decodeFont(await readAsset(ctx,manifest.master));
 return alphabet;
}
// Never vary the cached image by an untrusted query or text. Resolve the
// canonical record first. A changed title, image or date has a new URL.
export async function posterResponse(ctx,page,card){
 const path=coverPath(page,card),tag='"k365-'+path.split('/').at(-1)+'"';
 if(new URL(ctx.request.url).pathname!==path)return Response.redirect(new URL(path,ctx.request.url),302);
 const head={'Content-Type':'image/png','X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=86400, stale-while-revalidate=3600','ETag':tag};
 const edge=ctx.edge||globalThis.caches?.default;
 const key=new URL(path,ctx.request.url).href;
 const isHead=ctx.request.method==='HEAD';
 if(ctx.request.headers.get('If-None-Match')===tag)return new Response(null,{status:304,headers:head});
 try{
  const hit=await edge?.match(key);
  if(hit&&hit.status===200&&hit.headers.get('ETag')===tag)
   return isHead?new Response(null,{headers:hit.headers}):hit;
 }catch{/* Public previews work even when the region's edge cache is unavailable. */}
 // The national preview is also emitted at build time. Serving the static
 // copy keeps even a cold social crawler independent of font generation.
 if(card.point?.hub){
  let cached;
  try{cached=await ctx.env.ASSETS.fetch(new Request(key));}catch{/* Render below if the static copy is unavailable. */}
  if(cached?.ok&&cached.headers.get('Content-Type')?.startsWith('image/png')){
   const length=cached.headers.get('Content-Length');
   if(length)head['Content-Length']=length;
   return new Response(isHead?null:cached.body,{headers:head});
  }
 }
 // The build draws each published card once. A new item from the live
 // news feed may not yet have a panel, so it retains the original renderer.
 const [panel,photo]=await Promise.all([findPanel(ctx,path),readAsset(ctx,card.photo)]);
 const bytes=joinPanel(card,photo,panel||await renderPanel(card,await face(ctx)));
 const response=new Response(bytes,{headers:{...head,'Content-Length':String(bytes.length)}});
 if(edge&&ctx.waitUntil)ctx.waitUntil(edge.put(key,response.clone()).catch(()=>{}));
 return isHead?new Response(null,{headers:response.headers}):response;
}
