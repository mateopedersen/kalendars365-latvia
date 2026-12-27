import {countryCard,weatherCard,posterResponse,social} from '../../lib/edition/social.mjs';
import {places,children,placeData,url,ancestors,kindName} from '../../lib/lv-weather/places.mjs';
import {imageResponse} from '../../lib/lv-weather/visual.mjs';
import {visualPath} from '../../assets/laiks/visual.mjs';
import {latestItems,weatherNews} from '../../lib/lv-weather/news.mjs';
import datasets from '../../lib/lv-weather/datasets.cjs';
import {currentConditions} from '../../lib/lv-weather/conditions.mjs';
import {forecast} from '../../lib/lv-weather/met.mjs';
import {periods} from '../../assets/laiks/core.mjs';
import {modelFor,docTitle,description,detailPage,crumbs} from '../../assets/laiks/page.mjs';
import {redirect,send,shell,temporary,unsupported,shareHub} from '../../lib/edition/shell.mjs';

export async function onRequest(ctx){
 const path=new URL(ctx.request.url).pathname;
 const image=path.match(/^\/laikapstakli\/atteli\/(?:klimats\/)?([a-z-]+)\.svg$/)?.[1];
 if(image){
   const place=places.get(image);
   if(!place)return new Response(null,{status:404});
   const canonical=visualPath(place);
   return unsupported(ctx)||(path===canonical?imageResponse(ctx,place):redirect(ctx,canonical));
 }
 const png=path.match(/^\/laikapstakli\/(?:([a-z-]+)\/)?og-[a-z0-9]{1,7}\.png$/);
 if(path==='/laikapstakli/'||png&&!png[1]){
   const hub='/laikapstakli/',card=countryCard(datasets.geo.points);
   return unsupported(ctx)||(png?posterResponse(ctx,hub,card):shareHub(ctx,hub,social(hub,card)));
 }
 const slug=png?.[1]||path.match(/^\/laikapstakli\/([a-z-]+)\/?$/)?.[1];
 const p=places.get(slug);
 if(!p)return ctx.next();
 const blocked=unsupported(ctx); if(blocked)return blocked;
 if(!png&&path!==url(p))return redirect(ctx,url(p));
 try{
   const card=weatherCard(p,ancestors(p),datasets.geo.points[p.slug],kindName[p.kind]);
   if(png)return await posterResponse(ctx,url(p),card);
   // Read only fresh local cache entries in parallel with the core forecast.
   // A cold CAMS/LVC server must never delay the first byte of the page.
   let ready={};
   const lookup=currentConditions(ctx,p).then(value=>{ready=value;}).catch(()=>{});
   const [base,weather,items]=await Promise.all([shell(ctx,'/laikapstakli/'),forecast(ctx,p),latestItems(ctx)]);
   await Promise.race([lookup,new Promise(done=>setTimeout(done,20))]);
   const meta=placeData(p),view=modelFor(meta,weather);
   view.conditions=ready;
   const extra=weatherNews(meta,items);
   // A form submission works before hydration, with no script, and on slow mobile connections.
   const days=Number(new URL(ctx.request.url).searchParams.get('dienas'));
   const period=periods.includes(days)?days:5;
   return send(ctx,base,{title:docTitle(meta),description:description(view),path,share:social(path,card),crumbs:crumbs(meta),place:p,climate:meta,
     body:detailPage(view,children.get(p.code)||[],extra,datasets,period)},Math.min(weather.hourly?180:30,Math.max(1,3600-Math.floor(view.now/1000)%3600)));
 }catch(err){console.error('Weather page',err.message);return temporary();}
}

