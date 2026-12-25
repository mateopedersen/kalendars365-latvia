import {places,children,placeData,url} from '../../lib/lv-weather/places.mjs';
import {forecast} from '../../lib/lv-weather/met.mjs';
import {modelFor,docTitle,description,detailPage,crumbs} from '../../assets/laiks/page.mjs';
import {redirect,send,shell,temporary,unsupported} from '../../lib/edition/shell.mjs';

export async function onRequest(ctx){
 const path=new URL(ctx.request.url).pathname;
 const slug=path.match(/^\/laikapstakli\/([a-z-]+)\/?$/)?.[1];
 const p=places.get(slug);
 if(!p)return ctx.next();
 const blocked=unsupported(ctx); if(blocked)return blocked;
 if(path!==url(p))return redirect(ctx,url(p));
 try{
   const [base,weather]=await Promise.all([shell(ctx,'/laikapstakli/'),forecast(ctx,p)]);
   const meta=placeData(p),view=modelFor(meta,weather);
   const extra='<nav class="wx-block wx-shortcuts" aria-label="Vēl par Latviju"><a href="/zinas/laikapstakli/">Laikapstākļu ziņas</a><a href="/zinas/satiksme/">Satiksmes ziņas</a><a href="/zinas/novadi/">Novadu ziņas</a></nav>';
   return send(ctx,base,{title:docTitle(meta),description:description(view),path,crumbs:crumbs(meta),place:p,
     body:detailPage(view,children.get(p.code)||[],extra)},weather.hourly?180:30);
 }catch(err){console.error('Weather page',err.message);return temporary();}
}

