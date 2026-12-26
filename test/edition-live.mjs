// Read-only checks for a release. Set the deployed URL as the first argument.
import assert from 'node:assert/strict';
const base=process.argv[2], origin='https://kalendars365.lv';
assert(base===origin||/^https:\/\/[a-z0-9-]+\.kalendars365-latvia-27t\.pages\.dev$/.test(base));
async function get(path){
 const response=await fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(26000),headers:{'User-Agent':'Kalendars365/2.0 (+https://kalendars365.lv/zinas/)'}});
 const payload=await response.text();
 console.log(path,response.status,payload.length);
 assert.equal(response.status,200,path+' '+payload.slice(0,82));
 return payload;
}
async function doc(p){
 const s=await get(p);
 assert.equal(s.match(/<h1[ >]/g)?.length,1,p);
 assert(s.includes('rel="canonical" href="'+origin+p+'"'),p);
 if(p==='/'){
  const shortcuts=s.match(/<nav class="today-lv"[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.deepEqual([...shortcuts.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['/zinas/','/laikapstakli/']);
  assert.equal(shortcuts.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim(),'Ziņas Laikapstākļi');
  assert.doesNotMatch(s,/data-front-|\/zinas\/home\.mjs/);
 }
 if(/^\/zinas\/.+\/.+\/$/.test(p))assert(s.includes('data-share-open')&&s.includes('data-save'));
 if(/^\/laikapstakli\/.+\/$/.test(p))assert(s.includes('MET Norway'));
 for(const m of s.matchAll(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/g))JSON.parse(m[1]);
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
for(const p of ['/','/zinas/','/zinas/sports/','/zinas/saglabatie/','/laikapstakli/','/laikapstakli/riga/','/laikapstakli/abableva/'])await check(()=>doc(p));
await check(async()=>{
 const urls=await map('/laikapstakli/karte.xml');
 assert(urls.length>=6800&&urls.every(x=>/^\/laikapstakli\/[a-z-]+\/$/.test(x.slice(origin.length))));
});
await check(async()=>{
 const [news,recent]=await Promise.all([map('/zinas/karte.xml'),map('/zinas/jaunumi.xml')]);
 assert(news.length>=110&&recent.every(x=>news.includes(x)));
 assert(!news.some(x=>x.includes('saglabatie')));
 if(recent.length)await doc(recent.at(-1).slice(origin.length));
});
await check(async()=>{
 const articles=JSON.parse(await get('/api/zinas'));
 assert(articles.length&&/^\/zinas\/[a-z-]+\/[a-z0-9-]+\/$/.test(articles[0].url));
 await doc(articles[0].url);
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
