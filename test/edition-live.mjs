// Read-only checks for a release. Set the deployed URL as the first argument.
import assert from 'node:assert/strict';
import {dayTitle,hour} from '../lib/edition/topics.mjs';
import {et} from '../assets/laiks/core.mjs';
const base=process.argv[2], origin='https://kalendars365.lv';
assert(base===origin||/^https:\/\/[a-z0-9-]+\.kalendars365-latvia-27t\.pages\.dev$/.test(base));
async function get(path){
 const response=await fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(26000),headers:{'User-Agent':'Kalendars365/2.0 (+https://kalendars365.lv/zinas/)'}});
 const payload=await response.text();
 console.log(path,response.status,payload.length);
 assert.equal(response.status,200,path+' '+payload.slice(0,82));
 if(base===origin&&response.headers.get('content-type')?.startsWith('text/html')){
  const directive=response.headers.get('x-robots-tag')||'';
  assert.doesNotMatch(directive,/\b(?:noindex|none)\b/i,path+' blocks indexing via its HTTP header');
  for(const [tag] of payload.matchAll(/<meta\b[^>]+>/gi)){
   if(/\bname\s*=\s*["'](?:robots|googlebot(?:-news|-image)?)["']/i.test(tag))assert.doesNotMatch(tag,/\b(noindex|none)\b/i,path);
  }
 }
 return payload;
}
async function doc(p,{publication,isStory=Boolean(publication)}={}){
 const s=await get(p);
 assert.equal(s.match(/<h1[ >]/g)?.length,1,p);
 assert(s.includes('rel="canonical" href="'+origin+p+'"'),p);
 if(p==='/'){
  const shortcuts=s.match(/<nav class="today-lv"[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.deepEqual([...shortcuts.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['/zinas/','/laikapstakli/']);
  assert.deepEqual([...shortcuts.matchAll(/<span>([^<]+)<\/span>/g)].map(m=>m[1]),['Ziņas','Laikapstākļi']);
  assert.doesNotMatch(s,/data-front-|\/zinas\/home\.mjs/);
 }
 // A sports subsection and a story both have two path segments under /zinas/.
 if(isStory){
  assert(s.includes('<article class="zn-story"'),p);
  assert(s.includes('data-share-open')&&s.includes('data-save'),p);
 }
 if(p==='/zinas/sports/cinas-sports/'){
  assert.match(s,/href="\/zinas\/sports\/latvijas-sportam-pieskir/);
  assert(s.includes('data-save'),p);
 }
 if(p==='/zinas/saglabatie/')assert.match(s,/<div data-saved data-nosnippet><\/div>/);
 if(/^\/laikapstakli\/.+\/$/.test(p))assert(s.includes('MET Norway'));
 // Production adds a CSP nonce to scripts. Do not depend on attribute order.
 const graphs=Array.from(s.matchAll(/<script\b[^>]*\stype=["']application\/ld\+json["'][^>]*>([\s\S]+?)<\/script>/gi),m=>JSON.parse(m[1]));
 assert(graphs.length>0,p+' has no JSON-LD');
 if(publication){
  assert(!/name="(?:robots|googlebot(?:-news)?)"[^>]*noindex/i.test(s));
  assert(s.includes('<title>'+publication.title+'</title>')&&s.includes('<h1>'+publication.title+'</h1>'));
  const article=graphs.flatMap(g=>g['@graph']||[]).find(n=>n['@type']==='NewsArticle');
  assert.equal(article?.url,origin+p);
  assert.equal(et(article.headline),publication.title);
  assert.equal(article.datePublished,publication.date);
  assert.equal(article.author.name,'Kalendārs365');
  const time=Date.parse(publication.date);
  const byline=s.split('class="zn-byline"')[1].split('class="zn-actions"')[0];
  assert(byline.includes('datetime="'+publication.date+'"'));
  assert(byline.replaceAll('&nbsp;',' ').replaceAll('\u00a0',' ').includes(dayTitle(time)+', plkst. '+hour(time)));
 }
}
async function map(p){
 const s=await get(p);
 const urls=Array.from(s.matchAll(/<loc>([^<]+)<\/loc>/g),r=>r[1]);
 assert.equal(new Set(urls).size,urls.length);
 assert(urls.every(x=>x.startsWith(origin+'/')));
 console.log(p,'items',urls.length);return urls;
}
let errors=0;
async function check(fn){try{await fn();}catch(error){console.log('FAILED',error.message.slice(0,135));errors++;}}
for(const p of ['/','/zinas/','/zinas/sports/','/zinas/sports/cinas-sports/','/zinas/saglabatie/','/laikapstakli/','/laikapstakli/riga/','/laikapstakli/abableva/'])await check(()=>doc(p));
await check(async()=>{
 const urls=await map('/laikapstakli/karte.xml');
 assert(urls.length>=6800&&urls.every(x=>/^\/laikapstakli\/[a-z-]+\/$/.test(x.slice(origin.length))));
});
await check(async()=>{
 const start=Date.now();
 const [news,xml]=await Promise.all([map('/zinas/karte.xml'),get('/zinas/jaunumi.xml')]);
 assert(xml.includes('xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"'));
 const records=Array.from(xml.matchAll(/<url>([\s\S]+?)<\/url>/g),([,s])=>{
  const url=s.match(/<loc>([^<]+)<\/loc>/)[1];
  assert.equal(s.match(/<news:news>/g)?.length,1);
  assert(s.includes('<news:name>Kalendārs365</news:name><news:language>lv</news:language>'));
  const date=s.match(/<news:publication_date>([^<]+)<\/news:publication_date>/)[1];
  const title=s.match(/<news:title>([^<]+)<\/news:title>/)[1];
  assert(Date.parse(date)>start-48*3600000&&Date.parse(date)<=Date.now(),url);
  return {url,date,title};
 });
 assert.equal(records.length,(xml.match(/<loc>/g)||[]).length);
 assert(records.length<=1000&&new Set(records.map(r=>r.url)).size===records.length);
 assert(news.length>=110&&records.every(r=>news.includes(r.url)));
 assert(!news.some(x=>x.includes('saglabatie')));
 assert(news.includes(origin+'/zinas/sports/cinas-sports/'));
 console.log('Google News articles in last 48 hours',records.length);
 for(const r of new Set([records[0],records.at(-1)]))if(r)await doc(r.url.slice(origin.length),{publication:r});
});
await check(async()=>{
 const articles=JSON.parse(await get('/api/zinas'));
 assert(articles.length&&/^\/zinas\/[a-z-]+\/[a-z0-9-]+\/$/.test(articles[0].url));
 await doc(articles[0].url,{isStory:true});
});
const rows=[];
for(const place of ['riga','liepaja'])await check(async()=>{
 const v=JSON.parse(await get('/api/vide?vieta='+place)).data;
 console.log(place,'hours',v.hourly?.values?.length,'days',v.daily?.values?.length);
 assert(v.hourly?.values?.length>12);
 rows.push(v.hourly.values.slice(0,24).map(h=>[h.temp,h.wind,h.rain]));
});
if(rows.length===2)assert.notDeepEqual(rows[0],rows[1]);
for(const type of ['gaiss','udens','celi'])await check(async()=>{
 const v=JSON.parse(await get('/api/vide?vieta=riga&dati='+type));
 console.log(type,Object.keys(v.data||{}).slice(0,9));
 assert(v.data);
});
await check(async()=>{const sitemap=await map('/sitemap.xml');for(const p of ['/zinas/','/laikapstakli/'])assert(sitemap.includes(origin+p));});
await check(async()=>{const txt=await get('/robots.txt');for(const p of ['/zinas/karte.xml','/zinas/jaunumi.xml','/laikapstakli/karte.xml'])assert(txt.includes(origin+p));});
assert.equal(errors,0,'Unexpected responses: '+errors);
