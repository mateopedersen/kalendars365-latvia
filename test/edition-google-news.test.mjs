import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {Edition} from '../tooling/edition/database.mjs';
import {onRequest} from '../functions/zinas/[[path]].js';
import {combine,manual,directories,editionData,service} from '../lib/edition/content.mjs';
import {articleUrl} from '../lib/edition/topics.mjs';
import {editionXml} from '../lib/edition/sitemaps.mjs';
import {story} from '../lib/edition/render.mjs';
import {pageGraph,absolute} from '../lib/edition/shell.mjs';

const H=3600000, now=Date.parse('2031-01-07T00:00:00Z');
const entry=(slug,time=now)=>({...manual.values().next().value,slug,section:'latvija',title:'Sākums & fināls <Rīgā>',kind:'news',published:time,updated:time});
const request=(path='jaunumi',method='GET')=>new Request(absolute('/zinas/'+path+'.xml'),{method});
const dbForTest=()=>{
 const sqlite=new DatabaseSync(':memory:');
 const queries=[];
 const db=new Edition({exec(sql,...args){queries.push(sql);return sqlite.prepare(sql).all(...args);}});
 return {db,queries,sqlite};
};
test('48-hour feed expires on the original instant, escapes XML, and excludes withdrawn, future, guide and duplicate records',async()=>{
 const old={...entry('vakardienas-raksts',now-48*H),updated:now};
 const last=entry('pedejais-raksts',now-48*H+1749);
 const rows=[old,last,{...last},{...last,slug:'abc?&'},entry('ritdienas-raksts',now+1),
   {...entry('ieteikumi'),kind:'guide'},entry('svaigs-raksts'),{...last,section:'nezinama'},null];
 const d=combine({items:rows},now);
 const res=await editionXml({request:request()},'jaunumi.xml',d);
 assert.equal(res.headers.get('Cache-Control'),'public, max-age=1, must-revalidate');
 const xml=await res.text();
 assert.equal(xml.match(/<news:news>/g).length,2);
 assert.equal(xml.match(/<news:publication_date>/g).length,2);
 assert(xml.includes('<news:name>Kalendārs365</news:name><news:language>lv</news:language>'));
 assert(xml.includes('<news:title>Sākums &amp; fināls &lt;Rīgā&gt;</news:title>'));
 assert(xml.includes('2031-01-05T00:00:01.749Z'));
 assert(xml.includes('svaigs-raksts/'));
 assert(!/vakardienas|ritdienas|ieteikumi|nezinama|abc\?|<lastmod>/.test(xml));
 const left=await editionXml({request:request()},'jaunumi.xml',combine({items:[last]},now+1748));
 assert.match(left.headers.get('Cache-Control'),/max-age=0,/);
 const zero=await editionXml({request:request()},'jaunumi.xml',combine({items:[last]},now+1749));
 assert.match(await zero.text(),/<urlset [^>]*><\/urlset>$/);
});
test('Most recent 1000 eligible records appear once, even under a burst',async()=>{
 const items=Array.from({length:1003},(_,i)=>entry('izrades-'+i,now-1003+i));
 const d=combine({items},now);
 const xml=await(await editionXml({request:request()},'jaunumi.xml',d)).text();
 assert.equal(xml.match(/<news:news>/g).length,1000);
 assert(!xml.includes('/izrades-2/'));assert(xml.includes('/izrades-3/'));assert(xml.includes('/izrades-1002/'));
 const res=await editionXml({request:request('jaunumi','HEAD')},'jaunumi.xml',d);
 assert.equal(await res.text(),'');assert.match(res.headers.get('Content-Type'),/^application\/xml/);
});
test('Both maps remain valid when the history backend is unavailable, a warm snapshot never presents stale scores',async()=>{
 let failed=true;
 const item=entry('jauna-zina',now);
 const calls=[];
 const env={K365_EDITION:{async fetch(u){
  const path=new URL(u).pathname;
  calls.push(path);
  if(failed)return new Response('Temporarily unavailable',{status:503});
  if(path==='/snapshot')return Response.json({items:[item],complete:true,games:[{id:1}],polled:now});
  if(path.startsWith('/matches/'))return Response.json([{id:1}]);
  return Response.json(item);
 }}};
 const ctx={request:request('karte'),env,edge:false,now};
 const res=await onRequest(ctx);
 assert.equal(res.status,200);
 const cold=await res.text();
 assert(cold.includes([...manual.keys()][0]));assert(!cold.includes('/jauna-zina/'));
 assert.equal((await onRequest({...ctx,request:request('jaunumi')})).status,200);
 assert.deepEqual(calls,['/snapshot','/paths']);
 failed=false;
 const warm={...ctx,now:now+21000};
 assert((await(await onRequest(warm)).text()).includes('/jauna-zina/'));
 assert.equal(calls.filter(u=>u==='/paths').length,1);
 assert.equal((await service(warm,'/article/jauna-zina')).title,item.title);
 assert.equal((await service(warm,'/matches/sc:1')).length,1);
 failed=true;
 const outage={...ctx,now:now+2*H};
 const d=await editionData(outage);
 assert.equal(d.latest[0].slug,item.slug);
 assert.equal(d.games.length,0);assert(!d.polled);
 assert.equal((await service(outage,'/article/jauna-zina')).published,item.published);
 await assert.rejects(service(outage,'/matches/sc:1'));
 const expired=await editionData({...ctx,now:now+25*H});
 assert(!expired.all.some(a=>a.slug===item.slug));
});
test('Byline follows Latvia in summer and winter, and a rebuild cannot move either instant',()=>{
 for(const [input,expect] of [['2027-06-22T21:05:00Z','2027. gada 23. jūnijs, plkst.&nbsp;00:05'],['2027-12-26T21:05:00Z','2027. gada 26. decembris, plkst.&nbsp;23:05']]){
  const ms=Date.parse(input),a=entry('laiks-latvija',ms);
  const detail=story(a,combine({items:[a]},now));
  assert(detail.includes(expect));assert(!detail.includes('Atjaunināts <time'));
  const title=a.title,path=articleUrl(a);
  const graph=pageGraph({title,path,description:a.lead,article:a,crumbs:[]},'/assets/blog/jurmala-960.webp')['@graph'];
  const s=graph.find(n=>n['@type']==='NewsArticle');
  assert.equal(s.datePublished,new Date(ms).toISOString());
  assert.equal(s.datePublished,s.dateModified);
  assert.equal(s.author.name,'Kalendārs365');assert.equal(s.publisher.url,absolute('/'));
 }
});
test('Shared snapshot caches SQL across edge requests, is bounded and invalidates on publication',()=>{
 const {db,queries,sqlite}=dbForTest();
 try{
  const a=entry('jauns-raksts');
  db.save(a,'test',now);
  const initial=db.publicSnapshot(now);
  const count=queries.length;
  assert(initial.complete);assert.equal(initial.items.length,1);
  for(let n=1;n<501;n++)assert.equal(db.publicSnapshot(now+n*200),initial);
  assert.equal(queries.length,count);assert.equal(db.usage.hits,500);
  const b={...a,title:'Pārskatīts ziņojums'};
  db.save(b,'test',now+105000);
  const revised=db.publicSnapshot(now+106000);
  assert.equal(revised.items[0].published,now);
  assert.equal(revised.items[0].title,b.title);
  assert.notEqual(db.publicSnapshot(now+227000),revised);
  const plan=sqlite.prepare('EXPLAIN QUERY PLAN '+queries.find(q=>q.includes('INDEXED BY undated'))).all(now);
  assert(plan.some(p=>p.detail.includes('INDEX undated')));
  assert(!plan.some(p=>p.detail.includes('TEMP B-TREE')));
  queries.length=0;db.status(false);
  assert(!queries.some(q=>q.includes('GROUP BY mark')));
 }finally{sqlite.close();}
});
test('The public feed does not lose a report after the 270th recent article',()=>{
 const {db,sqlite}=dbForTest();
 try{
  for(let i=0;i<285;i++)db.save(entry('piemers-'+i,now-i),'row'+i,now-i);
  const d=db.snapshot(now);
  assert.equal(d.complete,false);assert.equal(d.items.length,285);
  assert(d.items.some(r=>r.slug==='piemers-284'));
  assert.equal(db.snapshot(now+49*H).items.length,270);
 }finally{sqlite.close();}
});

test('News uses public indexing rules on the main domain, independent of shell and URL parameters',async()=>{
 const path=manual.keys().next().value;
 const source=`<html><head><title>Kalendārs</title>
 <meta name="robots" content="noindex,follow,max-image-preview:large">
 <meta content='none' name='Googlebot-News'><meta name="googlebot" content="NOINDEX">
 </head><body><main id="main">Ziņas</main></body></html>`;
 const run=(url,method='GET',tag='noindex')=>onRequest({now,edge:false,request:new Request(url,{method}),env:{
  ASSETS:{fetch:async()=>new Response(source,{headers:{'Content-Type':'text/html','X-Robots-Tag':tag,'X-Content-Type-Options':'nosniff'}})}
 }});
 for(const method of ['GET','HEAD']){
  const current=await run(absolute(path),method);
  assert.equal(current.status,200);
  assert.equal(current.headers.get('X-Content-Type-Options'),'nosniff');
  assert.equal(current.headers.get('X-Robots-Tag'),null);
  assert.equal((await run('https://preview.example.pages.dev'+path,method)).headers.get('X-Robots-Tag'),'noindex');
  for(const u of [absolute('/zinas/'),absolute('/zinas/saglabatie/'),absolute('/zinas/sports/cinas-sports/'),
    absolute(path+'?utm_source=zinotne'),'https://www.kalendars365.lv'+path]){
   const res=await run(u,method,'googlebot-news: noindex, googlebot: none, noarchive');
   assert.equal(res.status,200);
   assert.doesNotMatch(res.headers.get('X-Robots-Tag')||'',/\b(noindex|none)\b/i);
   assert.match(res.headers.get('X-Robots-Tag')||'',/noarchive/);
   const head=(await res.text()).split('</head>')[0];
   if(method==='GET'){
    assert.doesNotMatch(head,/<meta\b[^>]*\b(?:noindex|none)\b/i);
    assert.match(head,/max-image-preview:large/);
   }else assert.equal(head,'');
  }
  assert.equal((await run(absolute(path),method,'noarchive')).headers.get('X-Robots-Tag'),'noarchive');
  const preview='max-image-preview:none, googlebot: noindex';
  assert.equal((await run(absolute(path),method,preview)).headers.get('X-Robots-Tag'),'max-image-preview:none, googlebot: index');
 }
});

test('All news pages, including every published report, guide and section, allow indexing',async()=>{
 const source='<html><head><title>Ziņas</title><meta name="robots" content="index,follow,max-image-preview:large"></head><body><main id="main">Ziņas</main></body></html>';
 const env={ASSETS:{fetch:async()=>new Response(source,{headers:{'content-type':'text/html','X-Robots-Tag':'noindex, follow'}})}};
 for(const path of ['/zinas/',...directories.keys(),...manual.keys()]){
  const res=await onRequest({now,edge:false,request:new Request(absolute(path)),env});
  assert.equal(res.status,200,path);
  assert.doesNotMatch(res.headers.get('X-Robots-Tag')||'',/\b(?:noindex|none)\b/i,path);
  const s=await res.text();
  assert.doesNotMatch(s,/<meta\b[^>]*\b(?:noindex|none)\b/i,path);
  assert.match(s,/<meta name="robots" content="index,follow,max-image-preview:large">/,path);
  if(path==='/zinas/sports/cinas-sports/')assert.match(s,/href="\/zinas\/sports\/latvijas-sportam-pieskir/);
  if(path==='/zinas/saglabatie/')assert.match(s,/<div data-saved data-nosnippet><\/div>/);
 }
});

import {cover,summary,newsName} from '../lib/edition/content.mjs';
import {newsHub} from '../lib/edition/render.mjs';
import {writtenText} from '../lib/edition/reading.mjs';
import {weatherPhoto} from '../lib/edition/photo-choice.mjs';
import {et} from '../assets/laiks/core.mjs';
import datasets from '../lib/edition/datasets.cjs';
import attributions from '../scripts/news_attributions.cjs';

test('Only reviewed identities are published as image creators',()=>{
 const entries=attributions();
 const night=entries['event-riga-night'];
 assert.deepEqual(night.creator,{'@type':'Person',name:'Ainars Brūvelis'});
 assert.match(night.source,/Riga_at_the_night/);
 assert.equal(night.terms,'CC BY-SA 3.0');
 assert(!('creator' in entries['foto-orions']));
 assert.deepEqual(entries.monthly.creator,{'@type':'Person',name:'Eric Rothermel'});
 assert.deepEqual(entries.moon.creator,{'@type':'Organization',name:'NASA'});
});

test('Shared credit registry, public bylines, article images and archive entries stay aligned',async()=>{
 assert.deepEqual(datasets.attributions,attributions(),'Regenerate the photo credits with node scripts/news_attributions.cjs');
 const d=combine({},now),archive=newsHub(d,'arhivs');
 const xml=await(await editionXml({request:request('karte')},'karte.xml',d)).text();
 assert(xml.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'));
 assert.equal(xml.match(/<image:image>/g)?.length,manual.size);
 const entries=new Map([...xml.matchAll(/<url><loc>([^<]+)<\/loc>(.*?)<\/url>/g)].map(m=>[m[1],m[2]]));
 for(const [path,a] of manual){
  const p=cover(a),html=story(a,d),title=a.title;
  assert(p.author&&p.license.startsWith('https://'),path);
  assert.equal(summary(a).photo,p.src);
  assert(entries.get(absolute(path)).includes('<image:loc>'+absolute(p.src)+'</image:loc>'),path);
  assert(archive.includes('href="'+path+'">'+et(title)+'</a>'),path);
  assert(html.includes('rel="author" href="/redakcijas-politika/#zinas">Kalendārs365</a>'),path);
  assert(html.includes('aria-describedby="zn-caption"'),path);
  assert(html.includes('href="/pilsetas-un-fotografijas/#'+p.credit+'">'+et(p.author)+'</a>'),path);
  const graph=pageGraph({title,path,article:a,crumbs:[],cover:p},p.src)['@graph'];
  const item=graph.find(n=>n.headline),image=graph.find(n=>n['@type']==='ImageObject');
  assert.equal(item.author.url,absolute('/redakcijas-politika/#zinas'));
  assert.equal(item.headline,title);
  assert.equal(image.contentUrl,item.image[0]);
  assert.equal(image.creditText,p.author);
  assert.equal(image.license,p.license);
  assert.equal(image.isBasedOn,p.source);
  assert.equal(image.acquireLicensePage,p.source);
  assert.match(image.acquireLicensePage,/^https:\/\//);
  assert.equal(image.copyrightNotice,p.author+' · '+p.terms);
  assert.deepEqual(image.creator,p.creator);
  if(!p.creator)assert(!('creator' in image));
  assert.equal(graph.find(g=>g['@type']==='WebPage').primaryImageOfPage['@id'],image['@id']);
 }
 assert(archive.includes('>Visi raksti</h1>'));
 assert(newsHub(d).includes('>'+newsName+'</h1>'));
});

test('The 28 and 29 December news briefs fit the editorial character range without counting headlines or navigation',()=>{
 const articles=[...manual.values()].filter(a=>['2026-12-28','2026-12-29'].includes(a.sourceDay)&&!a.longform);
 assert.equal(articles.length,41);
 for(const a of articles){
  const body=a.body.flatMap(section=>section.slice(1)).join(' ').normalize('NFC');
  const full=writtenText(a).normalize('NFC');
  assert(body.length>=1500&&full.length<=2000,a.slug);
 }
});

test('Selected photographs identify the actual subject and keep sourced illustrations separate from event photography',()=>{
 const d=combine();
 for(const [storyKey,id] of [
  ['gripas-epidemija-latvija-no-30-decembra-spkc','foto-a-gripas-viruss'],
  ['somija-dronu-radari-80-miljoni-eiro','foto-anti-hekenens-somija'],
  ['porzingis-warriors-wizards-deiviss-nba-maina','foto-kristaps-porzingis-wizards'],
  ['latvijas-basketbola-kauss-ogre-valmiera-liepaja-ceturtdalfinals','foto-valmieras-olimpiska-centra-basketbola-zale'],
  ['kitija-laksa-skio-famila-italijas-superkauss-venecija','foto-kitija-laksa-skio'],
  ['tavi-draugi-dedzinasana-telegram-versijas-vdd-izmeklesana','foto-telegram-ikona'],
  ['ano-guterress-atklata-jura-plastmasas-piesarnojums-2027','foto-antoniu-guterress-cop30']
 ]){
  const a=d.all.find(i=>i.slug===storyKey);
  assert.equal(cover(a).src,datasets.photos[id].src);
  const html=story(a,d);
  assert(html.includes('id="zn-caption">'+(['foto-telegram-ikona','foto-a-gripas-viruss'].includes(id)?'Ilustrācija.':'Arhīva foto.')));
 }
 const old={slug:'laika-prognoze-latvijas-pilsetas-2026-12-28',photo:'lv-riga',title:'Lielākā nokrišņu summa'};
 assert.equal(cover(old).src,cover({...old,met:{rows:[]}}).src);
 assert.equal(cover(old).src,datasets.photos['foto-lietus-laukums'].src);
 assert.equal(cover({...old,title:'Prognozē sausu laiku'}).src,datasets.photos['foto-makoni-virs-rigas'].src);
 assert.equal(cover({slug:'latvijas-mediju-apskats-2026-12-28',photo:'latvijas-karogi'}).src,datasets.photos['foto-avizu-izdevumi'].src);
 assert.equal(weatherPhoto([{min:-3,rain:0}]),'foto-makoni-virs-rigas');
 assert.equal(weatherPhoto([{min:-3,rain:3,scene:{symbol:'heavysnow'}}]),'foto-ziemas-sniegs-riga');
 assert.equal(weatherPhoto([{min:1,rain:1}]),'foto-lietus-laukums');
});

test('31 December local briefs retain their article structure, sources and archive photographs',()=>{
 const briefs=[...manual.values()].filter(a=>a.sourceDay==='2026-12-31'&&!a.longform);
 assert(briefs.length>=4);
 const d=combine({},now);
 for(const a of briefs){
  const copy=a.body.flatMap(x=>x.slice(1)).join(' ');
  assert(copy.length>=1500&&writtenText(a).length<=2000,a.slug);
  const html=story(a,d);
  assert.equal(html.match(/<h1>/g)?.length,1);
  for(const tag of ['<h2 ','<h3>','<table>','<strong>'])assert(html.includes(tag),a.slug+' '+tag);
  assert(cover(a).src.match(/\.(jpg|webp)$/));
  for(const [label,v] of a.anchors){
   const url=typeof v==='number'?a.links[v][0]:v;
   assert(html.includes('href="'+url+'"'),label);
  }
 }
});
