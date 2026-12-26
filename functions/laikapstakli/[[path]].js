import {places,children,placeData,url} from '../../lib/lv-weather/places.mjs';
import {imageResponse} from '../../lib/lv-weather/visual.mjs';
import {latestItems,weatherNews} from '../../lib/lv-weather/news.mjs';
import datasets from '../../lib/lv-weather/datasets.cjs';
import {forecast} from '../../lib/lv-weather/met.mjs';
import {modelFor,docTitle,description,detailPage,crumbs} from '../../assets/laiks/page.mjs';
import {redirect,send,shell,temporary,unsupported} from '../../lib/edition/shell.mjs';

export async function onRequest(ctx){
 const path=new URL(ctx.request.url).pathname;
 const image=path.match(/^\/laikapstakli\/atteli\/([a-z-]+)\.svg$/)?.[1];
 if(image){
   const place=places.get(image);
   if(!place)return new Response(null,{status:404});
   return unsupported(ctx)||imageResponse(ctx,place);
 }
 const slug=path.match(/^\/laikapstakli\/([a-z-]+)\/?$/)?.[1];
 const p=places.get(slug);
 if(!p)return ctx.next();
 const blocked=unsupported(ctx); if(blocked)return blocked;
 if(path!==url(p))return redirect(ctx,url(p));
 try{
   const [base,weather,items]=await Promise.all([shell(ctx,'/laikapstakli/'),forecast(ctx,p),latestItems(ctx)]);
   const meta=placeData(p),view=modelFor(meta,weather);
   const extra=weatherNews(meta,items);
   return send(ctx,base,{title:docTitle(meta),description:description(view),path,crumbs:crumbs(meta),place:p,climate:meta,
     body:detailPage(view,children.get(p.code)||[],extra,datasets)},weather.hourly?180:30);
 }catch(err){console.error('Weather page',err.message);return temporary();}
}

