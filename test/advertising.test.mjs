import './display-banner.test.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import paths from '../functions/advertising-routes.js';
const read=f=>fs.readFileSync(f,'utf8');
const config=JSON.parse(read('_data/advertising.json'));
const client='ca-pub-2597035827677267';
const productionIds=['8805781924','8478478864','4866536916','5908155847','6642332215','2240373572','4016168876','1577707799','4539233857','9927291908'];

test('the ten manual responsive units use the approved publisher and ads.txt',()=>{
 assert(config.enabled);assert.equal(config.client,client);
 assert.deepEqual(Object.values(config.slots),productionIds);
 assert(read('_site/ads.txt').includes('google.com, '+client.slice(3)+', DIRECT, f08c47fec0942fa0'));
 const allowed=new Set(paths), seen=new Set();
 for(const page of JSON.parse(read('docs/route-manifest.json'))){
  const url=page.url, html=read('_site'+url+'index.html');
  const tags=[...html.matchAll(/<aside class="ad-placement no-print" data-advertising-slot="(\w+)"[^>]+hidden>[\s\S]*?<template>(<ins [^>]+>)<\/ins><\/template>\s*<\/aside>/g)];
  const scripts=html.match(/<script [^>]*data-k365-ad-client=/g)||[];
  assert.equal(scripts.length,allowed.has(encodeURI(url))?1:0,url);
  assert.equal(tags.length>0,!!scripts.length,url);
  assert(tags.length<=2,url);
  assert.equal(new Set(tags.map(row=>row[1])).size,tags.length,url);
  assert.doesNotMatch(html,/<script [^>]*src="https:.*?adsbygoogle\.js/i,url);
  assert.doesNotMatch(html,/id="consent-banner"|data-consent=|data-action="consent"|data-cookie-preferences|data-inline-analytics|consent-state\.js|privacy-choice\.js|data-ad-cmp/,url);
  assert.equal(html.includes('data-measure-visits'),url==='/privatuma-politika/',url);
  assert.equal(scripts.length,1,'all published routes including information and noindex credits: '+url);
  assert(tags.length>0,url);
  const introduction=html.slice(0,tags[0].index).split('<main id="main">').pop().trimEnd();
  assert.match(introduction,/<h1\b[^>]*>[\s\S]*?<\/h1>/,url);
  const end=url==='/nedelas-kalendars/2031/01/'?'</h1>':['/', '/pdf-kalendari/'].includes(url)?'</section>':'</header>';
  assert(introduction.endsWith(end),url);
  assert.doesNotMatch(introduction,/<div class="dashboard"|<section class="page-reading"|<section class="fieldbook"/,url);
  assert.equal((html.match(/class="adsbygoogle"/g)||[]).length,tags.length,url);
  for(const [i,[,name,ins]] of tags.entries()){
   assert.equal(name==='continuation',i===1,url);
   assert(config.slots[name]);seen.add(name);
   if(name==='continuation'){
    assert(ins.includes('data-ad-format="auto"')&&ins.includes('data-full-width-responsive="true"'),url);
   }else{
    assert.match(tags[i][0],/data-stable-banner/,url);
    assert.doesNotMatch(ins,/data-ad-format|data-full-width-responsive/,url);
    assert.equal((html.match(/data-week-glance/g)||[]).length,1,url);
   }
   for(const attr of ['data-ad-client="'+client+'"','data-ad-slot="'+config.slots[name]+'"','style="display:block"'])assert(ins.includes(attr),url+' '+attr);
  }
 }
 assert.deepEqual([...seen].sort(),Object.keys(config.slots).sort());
 for(const url of ['/','/kalendars/2027/','/nedelas-kalendars/2027/01/','/meness-fazes/','/saullekts-saulriets/riga/'])assert(allowed.has(url),url);
 for(const url of ['/meklesana/','/nodoklu-kalkulators/','/pabalstu-izmaksas/','/gimenes-kalendars/','/kontakti/','/izveidot-kalendaru/','/privatuma-politika/','/sikdatnu-politika/','/par-projektu/','/biezak-uzdotie-jautajumi/'])assert(allowed.has(url),url);
 for(const f of ['404.html','500.html'])assert.doesNotMatch(read('_site/'+f),/data-advertising-slot|data-k365-ad-client/);
});
test('advertising, privacy, cookies and funding information agree',()=>{
 const privacy=read('_site/privatuma-politika/index.html');
 for(const target of ['adssettings.google.com/partnerads','policies.google.com/technologies/partner-sites','support.google.com/adsense/answer/9012903','/sikdatnu-politika/#reklama','id="reklama"'])assert(privacy.includes(target),target);
 for(const page of ['privatuma-politika','sikdatnu-politika','par-projektu','biezak-uzdotie-jautajumi']){
  const html=read('_site/'+page+'/index.html');
  assert(html.includes('Google AdSense'),page);
  assert(html.includes('data-advertising-slot='),page);
  assert.doesNotMatch(html,/reklāmas netiek rādītas|Sīkdatņu iestatījumi”/);
 }
});

test('sensitive tools use non-personalized requests outside editable controls and dynamic results',()=>{
 for(const url of ['/meklesana/','/horoskops/','/horoskops/auns/','/kontakti/','/nodoklu-kalkulators/','/pabalstu-izmaksas/','/pabalstu-izmaksas/slimibas-pabalsts/','/izveidot-kalendaru/','/atvalinajuma-planotajs/']){
  const html=read('_site'+url+'index.html');
  assert.match(html,/<script [^>]*data-context-only="true" [^>]*src="\/assets\/advertising\.mjs/,url);
  for(const [piece] of html.matchAll(/<(form|nav|dialog|button|textarea)\b[^>]*>[\s\S]*?<\/\1>|<!--K365-HOROSCOPE-BEGIN[\s\S]*?<!--K365-HOROSCOPE-END/g))assert(!piece.includes('data-advertising-slot'),url);
 }
});
