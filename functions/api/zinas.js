import {newsRow} from '../../lib/edition/search.mjs';
import {articleUrl} from '../../lib/edition/topics.mjs';
import {editionData,summary,manual,retired,service} from '../../lib/edition/content.mjs';
export async function onRequestGet(ctx){
 const d=await editionData(ctx);
 if(ctx.request&&new URL(ctx.request.url).searchParams.get('saturs')==='meklet'){
  // The static archive is already cached by the browser. Only send the
  // newly published service records, including older auto-updates by slug.
  const rows=d.all.filter(a=>!manual.has(articleUrl(a))).map(newsRow);
  if(rows.length>=270){
   const known=new Set(rows.map(r=>r[0]));
   for(const a of await service(ctx,'/paths',120).catch(()=>null)||[]){
    const url=articleUrl(a);
    if(known.has(url)||manual.has(url)||retired.has(url)||a.published>d.now)continue;
    const title=a.slug.replace(/-/g,' ');
    rows.push(newsRow({...a,title:title[0].toUpperCase()+title.slice(1)}));
   }
  }
  return Response.json(rows,{headers:{'Cache-Control':'public, max-age=60'}});
 }
 return Response.json(d.latest.slice(0,5).map(summary),{headers:{'Cache-Control':'public,max-age=60'}});
}
