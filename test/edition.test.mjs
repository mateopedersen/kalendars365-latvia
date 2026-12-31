import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {manual,directories,cover,combine,topics,iconPath} from '../lib/edition/content.mjs';
import {story,newsHub} from '../lib/edition/render.mjs';
import {onRequest} from '../functions/zinas/[[path]].js';
import {places} from '../lib/lv-weather/places.mjs';
import {newsServices} from '../assets/zinas/networks.mjs';
import {shareServices} from '../assets/share-services.mjs';
test('Latvian place slugs are unique words and not record numbers',()=>{
 assert(places.size>=6800);
 for(const k of places.keys())assert.match(k,/^[a-z]+(-[a-z]+)*$/);
});
test('Articles, categories, sources and actions',()=>{
 const d=combine();
 assert.equal(manual.size,d.all.length);
 for(const k of Object.keys(topics))assert(fs.existsSync('.'+iconPath(k)),k);
 for(const [u,a] of manual){
 assert(!directories.has(u));assert(fs.existsSync('.'+cover(a).src),u);
 assert(a.body.length&&a.links.length&&a.links.every(([url])=>url.startsWith('https://')));
 const page=story(a,d);
 assert.equal(page.match(/<h1>/g)?.length,1);
 assert(page.includes('data-save="'+u+'"'));assert(!page.includes('undefined'),u);
 }
 assert(newsHub().includes('zn-top'));
 assert(new Set([...newsServices,...shareServices].map(a=>a.id)).size>=100);
});
test('Only public URLs and recent reporting enter the news maps',async()=>{
 for(const key of ['karte','jaunumi']){
 const xml=await (await onRequest({request:new Request('https://kalendars365.lv/zinas/'+key+'.xml'),env:{}})).text();
 assert(xml.includes('<urlset'));assert(!xml.includes('/saglabatie/'));
 if(key==='karte')for(const path of manual.keys())assert(xml.includes(path));
 else for(const [path,a] of manual)if(a.kind==='guide'||Date.now()-a.published>172800000)assert(!xml.includes(path));
 }
});

import {pulse} from '../tooling/edition/pulse.mjs';
import {paragraphs} from '../lib/edition/links.mjs';
import {articleUrl,dayKey} from '../lib/edition/topics.mjs';
import {toolsFor} from '../lib/edition/content.mjs';
test('Daily summary handles midnight, no overnight data and the return of the first new report',()=>{
 const first=[...manual.values()][0],midnight=Date.parse('2030-12-26T22:00:00Z');
 const a={...first,slug:'tests-jauns-raksts',published:midnight-1,updated:midnight-1};
 const before=combine({items:[a]},midnight+100);
 assert.equal(dayKey(before.summaryDay),'2030-12-26');
 assert(newsHub(before,'dienas-kopsavilkums').includes('Pēdējais apkopojums'));
 const b={...a,slug:'tests-nakamais',published:midnight+20,updated:midnight+20};
 const after=combine({items:[a,b]},midnight+100);
 assert.equal(dayKey(after.summaryDay),'2030-12-27');
 assert.equal(after.daily.length,1);
 assert(newsHub(after,'dienas-kopsavilkums').includes(articleUrl(b)));
});
test('Media topics count only distinct, dated publications, not mirrors, future or expired headlines',()=>{
 const now=Date.now();
 const rows=Array.from({length:21},(_,i)=>({url:'https://www.lsm.lv/'+i,source:['delfi','lsm','tvnet'][i%3],title:(i<11?'Hokeja jaunumi numur ':'Futbola sacensības numur ')+i,at:now-i*1000}));
 const result=pulse([...rows,rows[0],{...rows[1],at:now+1,title:'Vēl nav publicēts'},{...rows[1],at:now-86400000,title:'Iepriekšējais datums'}],now);
 assert.equal(result.count,21);assert.equal(result.topics[0].count,11);
 assert.equal(pulse(rows.map((r,i)=>({...r,source:i%2?'delfi':'delfiru'})),now),null);
 const markup=newsHub(combine({pulse:result},now),'dienas-kopsavilkums');
 assert(markup.includes('<meter'));assert(markup.includes('id="temats-hokejs"'));
});
test('No lunar suggestions on a monthly payment or accidental source markup',()=>{
 const a={title:'Darba samaksa',lead:'1500 eiro mēnesī uz rokas',body:[['Mēnesim atvēlētā summa','2025. gada janvārī']],section:'ekonomika',links:[['https://www.nasa.gov/','NASA']]};
 assert(!toolsFor(a).some(x=>/meness-fazes|2027/.test(x[0])));
 const inline=paragraphs(a);
 assert.equal(inline('2025. gada janvārī'),'2025. gada janvārī');
 assert(inline('2027. gada 2. janvārī').includes('href="/kalendars/2027/janvaris/"'));
 assert(!inline('Ziemassvētki <img>').includes('<img>'));
 assert(inline('NASA & dati').includes('NASA</a> &amp; dati'));
});

import {createHash} from 'node:crypto';
import {sections,beats} from '../lib/edition/topics.mjs';
test('News, search, topics and old automatic editions always use a local photograph',()=>{
 const db=JSON.parse(fs.readFileSync('_data/news-photos.json'));
 for(const [id,entry] of Object.entries(db)){
  const p=cover({photo:id});
  assert.equal(p.src,entry.src);assert.equal(p.alt,entry.alt);
  assert.equal(p.credit,'zinas-'+id);
  assert(entry.author&&entry.license&&entry.licenseUrl.startsWith('https://')&&entry.sourceUrl.startsWith('https://'));
  for(const [path,sha] of [[p.src,entry.sha256],[p.preview,entry.previewSha256]]){
   if(!path){assert.equal(entry.preview,undefined);continue}
   assert.equal(createHash('sha256').update(fs.readFileSync('.'+path)).digest('hex'),sha,path);
  }
 }
 const all=[...manual.values(),...Object.keys(sections).map(section=>({section,photo:'i-retired'})),...Object.keys(beats).map(beat=>({beat,section:'sports'}))];
 for(const a of all){
  const pic=cover(a);assert.match(pic.src,/^\/assets\/.+\.(jpg|webp)$/);
  assert(pic.width>0&&pic.height>0&&pic.alt&&pic.credit&&fs.existsSync('.'+pic.src),pic.src);
 }
 assert(!newsHub().includes('-cover.png'));
});
test('Selected words link to a cited page or another local story and never to untrusted markup',()=>{
 const p=paragraphs({links:[['https://example.org/news','Report']],anchors:[['Lorem',0],['Ipsum','/zinas/sports/'],['Other','//example.org/'],['Foo','javascript:alert(1)'],['No',88]],highlights:['Lorem','Ipsum']});
 assert.equal(p('Lorem & Ipsum Other Foo No'),'<strong><a class="zn-inline" href="https://example.org/news">Lorem</a></strong> &amp; <strong><a class="zn-inline" href="/zinas/sports/">Ipsum</a></strong> Other Foo No');
 assert.equal(p('Lorem Ipsum'),'Lorem Ipsum');
});

import {weatherHub} from '../lib/lv-weather/hub.mjs';
import {cities, counties, placeData} from '../lib/lv-weather/places.mjs';
import {visualPath,visualTitle} from '../assets/laiks/visual.mjs';
import {onRequest as weatherRequest} from '../functions/laikapstakli/[[path]].js';
import {dayCards} from '../assets/laiks/forecast.mjs';
import {modelFor} from '../assets/laiks/page.mjs';
import {addDays} from '../assets/laiks/core.mjs';

test('One eager front page photograph, small cards, unchanged large originals and credits',()=>{
 const front=newsHub(),photos=JSON.parse(fs.readFileSync('lib/edition/card-images.json'));
 assert.equal((front.match(/loading="eager"/g)||[]).length,1);
 assert(front.includes('srcset="/assets/zinas/kartites/'));
 for(const [src,variants] of Object.entries(photos)){
  const original=fs.statSync('.'+src);
  const widths=new Set();
  for(const [width,key] of variants){
   assert(width>0&&width<=880&&!widths.has(width),src);
   widths.add(width);
   const copy=fs.readFileSync('assets/zinas/kartites/'+key+'.webp');
   assert.equal(createHash('sha256').update(copy).digest('hex').slice(0,20),key);
   assert.equal(copy.subarray(8,12).toString(),'WEBP');
   assert(copy.length<original.size);
  }
 }
});
test('Place directory uses the right local photographs and unique weather illustration URLs',async()=>{
 const html=weatherHub();
 const credits=JSON.parse(fs.readFileSync('_data/weather-photos.json'));
 for(const p of [...cities,...counties]){
  const path='/assets/laiks/vietu-foto/'+p.slug+'.webp';
  assert(html.includes('src="'+path+'"'),p.slug);
  const bytes=fs.readFileSync('.'+path);
  assert.equal(bytes.subarray(8,12).toString(),'WEBP');
  if(counties.includes(p)){
    assert.equal(createHash('sha256').update(bytes).digest('hex'),credits[p.slug].sha256);
    assert(credits[p.slug].sourceUrl.startsWith('https://')&&credits[p.slug].license);
  }
 }
 assert.equal(new Set([...places.values()].map(visualPath)).size,places.size);
 for(const slug of ['riga','liepaja','dienvidkurzemes-novads','abableva']){
  const p=places.get(slug);
  const res=await weatherRequest({request:new Request('https://kalendars365.lv'+visualPath(p))});
  assert.equal(res.status,200);assert.match(res.headers.get('content-type'),/^image\/svg\+xml/);
  assert(!res.headers.has('X-Robots-Tag'));
  const svg=await res.text();
  assert(svg.includes(visualTitle(placeData(p))),slug);
  assert.doesNotMatch(svg,/undefined|NaN|<script|<foreignObject/);
 }
});
test('Forecast tabs cover consecutive local dates, including New Year, leap day and clock changes',()=>{
 const place=placeData(places.get('riga'));
 for(const stamp of ['2026-12-25','2027-03-23','2027-10-24','2028-02-24']){
  const model=modelFor(place,null,Date.parse(stamp+'T12:00:00Z'));
  for(const days of [1,3,5,7,10,15,30,45,90]){
   const html=dayCards(model,days);
   const keys=[...html.matchAll(/data-day-key="([^"]+)"/g)].map(m=>m[1]);
   assert.deepEqual(keys,Array.from({length:days},(_,i)=>addDays(stamp,i)));
   assert.equal((html.match(/data-kind="climate"/g)||[]).length,Math.max(0,days-15));
   assert.doesNotMatch(html,/undefined|NaN|Infinity/);
  }
 }
});

test('Kopīgošanas oriģināli, lasīšanas laiks un jautājumu navigācija',async()=>{
 const {createHash}=await import('node:crypto');
 const {wordCount}=await import('../lib/edition/reading.mjs');
 const d=combine(),a=d.all.find(a=>a.slug.startsWith('pavilosta-lidz-janvara-'));
 const html=story(a,d);
 assert(wordCount(a)>=450);
 assert(html.includes(Math.ceil(wordCount(a)/200)+' min lasīšanai'));
 const byline=html.split('class="zn-byline"')[1].split('class="zn-actions"')[0];
 assert.match(byline,/Publicēts <time datetime="2026-12-26T07:34:04.533Z"[^>]*>2026\. gada 26\. decembris, plkst.&nbsp;09:34<\/time>/);
 assert.match(byline,/Atjaunināts <time datetime="2026-12-26T12:08:46.397Z"[^>]*>[^<]*14:08<\/time>/);
 assert.equal(byline.match(/<time /g)?.length,2);
 const page=fs.readFileSync('_includes/app.html','utf8');
 const home=page.match(/<nav class="today-lv"[^>]*>([\s\S]*?)<\/nav>/)[1];
 assert.deepEqual([...home.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['/zinas/','/laikapstakli/']);
 assert.deepEqual([...home.matchAll(/<span>([^<]+)<\/span>/g)].map(m=>m[1]),['Ziņas','Laikapstākļi']);
 assert.doesNotMatch(page,/data-front-|\/zinas\/home\.mjs/);
 assert(html.includes('data-share-kind="topic"'));
 for(const [id,sha] of Object.entries({
  whatsapp:'f7b1311db718533e671645f57cd94b92f0e006e61d7e6581a80675fc5a478fc4',
  telegram:'85059d5e5bf7bda91ebab30664993c49867a26be6b947834aca16c846581766a',
  facebook:'e5708fcd902210b4f6551c57bb8647994592e291dc5b6165412a801e2ee00993',
 })){
  const src='/assets/zinas/brands/'+id+'.svg';
  assert.equal(createHash('sha256').update(fs.readFileSync('.'+src)).digest('hex'),sha);
  assert(html.includes('src="'+src+'"'));
 }
 for(const [i] of a.body.entries()){
  assert(html.includes('href="#temats-'+(i+1)+'"'));
  assert(html.includes('<h2 id="temats-'+(i+1)+'">'));
 }
 assert(html.includes('<h3>'));
 assert(html.match(/<strong>/g).length>=5);
 assert(html.match(/class="zn-inline" href="https:/g).length>=5);
 assert(html.match(/class="zn-inline" href="\//g).length>=3);
 assert(d.all.every((a,i)=>i===0||a.published<=d.all[i-1].published));
});

test('Only production weather pages drop inherited indexing blocks, including period views',async()=>{
 const {shell}=await import('../lib/edition/shell.mjs');
 const markup='<html><head><meta name="robots" content="noindex,follow,max-image-preview:large"><meta content="none" name="googlebot"></head><body>noindex</body></html>';
 const env={ASSETS:{fetch:async()=>new Response(markup,{headers:{'Content-Type':'text/html','X-Robots-Tag':'googlebot: noindex, noarchive'}})}};
 for(const method of ['GET','HEAD']){
  for(const path of ['/laikapstakli/','/laikapstakli/adazi/','/laikapstakli/zvieri/?dienas=15']){
   const run=host=>shell({env,request:new Request('https://'+host+path,{method})},'/laikapstakli/');
   const live=await run('kalendars365.lv');
   assert.equal(live.headers.get('X-Robots-Tag'),'googlebot: index, noarchive');
   assert.match(live.source,/index,follow,max-image-preview:large/);
   assert.doesNotMatch(live.source.split('</head>')[0],/noindex|none/);
   assert.match(live.source,/<body>noindex/);
   const preview=await run('preview.example.pages.dev');
   assert.equal(preview.headers.get('X-Robots-Tag'),'googlebot: noindex, noarchive');
   assert.equal(preview.source,markup);
  }
 }
});

test('Each local chart links its own design credit and licence terms, including Malta',async()=>{
 const {pageGraph}=await import('../lib/edition/shell.mjs');
 const page=fs.readFileSync('_includes/weather-photo-credits.html','utf8');
 assert(page.includes('id="vietu-klimata-grafiki"')&&page.includes('href="/kontakti/"'));
 for(const slug of ['malta-maltas-pagasts','riga','dienvidkurzemes-novads','abableva']){
  const place=places.get(slug);
  const graph=pageGraph({crumbs:[],path:'/laikapstakli/'+slug+'/',place,climate:placeData(place)},visualPath(place));
  const entry=graph['@graph'].find(x=>x['@type']==='ImageObject');
  assert.equal(entry.creator.name,'Kalendārs365');
  assert.match(entry.copyrightNotice,/Kalendārs365/);
  assert.equal(entry.license,'https://kalendars365.lv/pilsetas-un-fotografijas/#vietu-klimata-grafiki');
  assert.equal(entry.acquireLicensePage,entry.license);
  assert.equal(entry.contentUrl,'https://kalendars365.lv'+visualPath(place));
 }
});

test('Public sections only retry temporary template outages once',async()=>{
 const {shell}=await import('../lib/edition/shell.mjs');
 for(const hub of ['/zinas/','/laikapstakli/']){
  for(const status of [0,404,429,503]){
   let n=0;
   const ctx={request:new Request('https://kalendars365.lv'+hub),env:{ASSETS:{fetch:async()=>{
    n++;
    if(n>1)return new Response('<html></html>',{headers:{'content-type':'text/html'}});
    if(!status)throw new TypeError('network');
    return new Response(null,{status});
   }}}};
   if(!status||status===503){assert.equal((await shell(ctx,hub)).source,'<html></html>');assert.equal(n,2);}
   else{await assert.rejects(()=>shell(ctx,hub),/Missing section shell/);assert.equal(n,1);}
  }
 }
});
