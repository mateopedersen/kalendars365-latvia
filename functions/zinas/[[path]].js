import {topics,newsName,manual,retired,directories,publicEntry,service,editionData,isIn,cover} from '../../lib/edition/content.mjs';
import {readCopy} from '../../lib/edition/prepared.mjs';
import {newsHub,story} from '../../lib/edition/render.mjs';
import {newsCard,posterResponse,social} from '../../lib/edition/social.mjs';
import {articleUrl,topicUrl,focus,isBeat} from '../../lib/edition/topics.mjs';
import {absolute,shell,send,unsupported,redirect,temporary} from '../../lib/edition/shell.mjs';
import {editionXml} from '../../lib/edition/sitemaps.mjs';
export async function onRequest(ctx){
 const blocked=unsupported(ctx);if(blocked)return blocked;
 const raw=new URL(ctx.request.url).pathname,png=/\/og-[a-z0-9]{1,7}\.png$/.test(raw);
 const path=png?raw.slice(0,raw.lastIndexOf('/')+1):raw.endsWith('/')?raw:raw+'/';
 try{
 if(/^\/zinas\/(karte|jaunumi|rss)\.xml$/.test(raw))return await editionXml(ctx,raw,await editionData(ctx));
 if(retired.has(path)){
  const message='<!doctype html><html lang="lv"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Raksts vairs nav pieejams | Kalendārs365</title><main><h1>Raksts vairs nav pieejams</h1><p><a href="/zinas/">Lasīt jaunākās ziņas Latvijā</a></p><p><a href="/">Kalendārs365 sākumlapa</a></p></main></html>';
  return new Response(ctx.request.method==='HEAD'?null:message,{status:410,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'public, max-age=600'}});
 }
 const k=path==='/zinas/'?'':directories.get(path);
 let a=manual.get(path);
 if(k===undefined&&!a){
 const match=path.match(/^\/zinas\/([a-z-]+)\/([a-z0-9-]{4,124})\/$/);
 if(!match||!directories.has(topicUrl(match[1])))return ctx.next();
 a=await service(ctx,'/article/'+match[2]);
 if(!a)return temporary();
 if(a.missing||articleUrl(a)!==path)return ctx.next();
 }
 if(a&&!publicEntry(a,ctx.now??Date.now()))return ctx.next();
 if(!png&&raw!==path)return redirect(ctx,path);
 const title=a?.title||topics[k]||newsName;
 const [base,d,scores,copy]=await Promise.all([png?null:shell(ctx,'/zinas/'),png&&a?null:editionData(ctx),
  !png&&a?.games?.length?service(ctx,'/matches/'+a.games.join(','),50).catch(()=>null):null,
  !png&&a&&manual.get(path)===a?readCopy(ctx,a):null]);
 if(a&&Array.isArray(scores)){
  const confirmed=scores.filter(m=>a.games.includes(m.id)&&Number.isSafeInteger(m.changed)&&m.changed<=Date.now());
  a={...a,updated:Math.max(a.updated||a.published,...confirmed.map(m=>m.changed))};
  d.tracked=scores;
 }
 const selected=a?[]:(k==='dienas-kopsavilkums'?d.daily:d.all.filter(b=>isIn(b,k))).slice(0,30);
 const photo=cover(a||selected[0]||{section:k});
 const card=newsCard(title,a,photo,isBeat(k)?'Sports':k?'Kalendārs365.lv':'Latvija');
 if(png)return await posterResponse(ctx,path,card);
 const crumbs=[['/','Sākums'],['/zinas/','Ziņas']];
 if(a)crumbs.push([topicUrl(a.section),topics[a.section]]);
 if(a||k)crumbs.push([path,title]);
 const items=selected.map(b=>[articleUrl(b),b.title]);
 return send(ctx,base,{path,title,crumbs,description:a?.lead||focus[k]||title+' · Kalendārs365 ziņas un praktiski padomi Latvijā.',
   body:a?story(a,d,copy):newsHub(d,k),cover:photo,share:social(path,card),...(a?{article:{...a,label:topics[a.section]}}:{items})},60);
 }catch(err){console.error('Ziņas',err.message);return temporary();}
}
