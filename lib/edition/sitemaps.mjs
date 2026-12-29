import {cover,newsName,directories,isIn,service,publicEntry} from './content.mjs';
import {articleUrl} from './topics.mjs';
import {absolute} from './shell.mjs';
import {et} from '../../assets/laiks/core.mjs';

const declaration='<?xml version="1.0" encoding="UTF-8"?>';
const sitemap='http://www.sitemaps.org/schemas/sitemap/0.9';
const news='http://www.google.com/schemas/sitemap-news/0.9';
const publication='<news:publication><news:name>Kalendārs365</news:name><news:language>lv</news:language></news:publication>';
const windowMs=48*3600000;
const iso=t=>new Date(t).toISOString();
const escape=s=>et(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'');

function rssItem(a){
 const url=absolute(articleUrl(a));
 return `<item><title>${escape(a.title)}</title><link>${url}</link><guid>${url}</guid><description>${escape(a.lead)}</description><pubDate>${new Date(a.published).toUTCString()}</pubDate></item>`;
}
function newsEntry(a){
 return `<url><loc>${absolute(articleUrl(a))}</loc><news:news>${publication}<news:publication_date>${iso(a.published)}</news:publication_date><news:title>${escape(a.title)}</news:title></news:news></url>`;
}
async function archive(ctx,d){
 // A failed or incomplete history query must not take the entire map offline.
 const older=d.complete?[]:await service(ctx,'/paths',120).catch(()=>null);
 const paths=new Map();
 for(const a of Array.isArray(older)?older:[])if(publicEntry(a,d.now))paths.set(articleUrl(a),a);
 for(const a of d.all)paths.set(articleUrl(a),a);
 const rows=[];
 for(const [path,k] of directories){
  if(k==='saglabatie'||!(k==='dienas-kopsavilkums'?d.daily.length:d.all.some(a=>isIn(a,k))))continue;
  rows.push(`<url><loc>${absolute(path)}</loc></url>`);
 }
 for(const [path,a] of paths){
  // The history-only fallback can lack the photo. Never advertise a guessed image.
  const image=a.photo?`<image:image><image:loc>${escape(absolute(cover(a).src))}</image:loc></image:image>`:'';
  rows.push(`<url><loc>${absolute(path)}</loc><lastmod>${iso(a.updated||a.published)}</lastmod>${image}</url>`);
 }
 return `<urlset xmlns="${sitemap}" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${rows.join('')}</urlset>`;
}
export async function editionXml(ctx,path,d){
 const rss=path.endsWith('rss.xml');
 let xml,ttl=90;
 if(rss){
  xml=`<rss version="2.0"><channel><title>Kalendārs365</title><link>${absolute('/zinas/')}</link><description>${escape(newsName)}</description><language>lv</language>${d.latest.slice(0,40).map(rssItem).join('')}</channel></rss>`;
 }else if(path.endsWith('jaunumi.xml')){
  // Revisions never restart the Google News window. Even cached copies
  // must expire before the oldest story turns 48 hours old.
  const rows=d.latest.filter(a=>a.published>d.now-windowMs&&a.published<=d.now).slice(0,1000);
  if(rows.length)ttl=Math.min(ttl,Math.floor((rows.at(-1).published+windowMs-d.now)/1000));
  xml=`<urlset xmlns="${sitemap}" xmlns:news="${news}">${rows.map(newsEntry).join('')}</urlset>`;
 }else xml=await archive(ctx,d);
 return new Response(ctx.request.method==='HEAD'?null:declaration+xml,{headers:{
  'Content-Type':(rss?'application/rss+xml':'application/xml')+'; charset=utf-8',
  'X-Content-Type-Options':'nosniff','Cache-Control':`public, max-age=${ttl}, must-revalidate`
 }});
}
