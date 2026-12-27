import {newsRow} from '../../lib/edition/search.mjs';
import {articleUrl} from '../../lib/edition/topics.mjs';
import {editionData,summary,manual,publicEntry,service} from '../../lib/edition/content.mjs';
export async function onRequestGet(ctx){
 const d=await editionData(ctx);
 if(ctx.request&&new URL(ctx.request.url).searchParams.get('saturs')==='meklet'){
  // The static archive is already cached by the browser. Only send the
  // newly published service records, including older auto-updates by slug.
  const rows=d.all.filter(a=>!manual.has(articleUrl(a))).map(newsRow);
  if(!d.complete&&rows.length>=270){
   const known=new Set(rows.map(r=>r[0]));
   const older=await service(ctx,'/paths',120).catch(()=>null);
   for(const a of Array.isArray(older)?older:[]){
    if(!publicEntry(a,d.now))continue;
    const url=articleUrl(a);
    if(known.has(url)||manual.has(url))continue;
    known.add(url);
    const title=a.slug.replace(/-/g,' ');
    rows.push(newsRow({...a,title:title[0].toUpperCase()+title.slice(1)}));
   }
  }
  return Response.json(rows,{headers:{'Cache-Control':'public, max-age=60'}});
 }
 return Response.json(d.latest.slice(0,5).map(summary),{headers:{'Cache-Control':'public,max-age=60'}});
}
