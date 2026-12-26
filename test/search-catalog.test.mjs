import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import Search from '../assets/search-core.js';
import '../assets/search-catalog.js';
import {places as directory} from '../lib/lv-weather/places.mjs';
import {indexPlaces,matches} from '../assets/laiks/directory.mjs';
import {manual,storyList,retired} from '../lib/edition/content.mjs';
import {newsCatalogue} from '../lib/edition/search.mjs';
import {onRequestGet} from '../functions/api/zinas.js';
const C=globalThis.K365Catalog;
const data=path=>JSON.parse(fs.readFileSync('.'+path));
const news=data('/assets/zinas/meklet.json'),raw=data('/assets/laiks/vietas.json');
const desk=C.news(news),location=C.places(raw);
test('news catalogue has exactly the published stories plus useful directories, including the newest headline',()=>{
 assert.deepEqual(news,newsCatalogue(storyList));
 assert.equal(new Set(news.map(r=>r[0])).size,news.length);
 for(const [url,a] of manual){
  assert(!retired.has(url));
  for(const q of [a.title,C.fold(a.title)]){
   const found=C.newsMatches(desk,q).sort((a,b)=>b.score-a.score);
   assert(found.slice(0,5).some(r=>r.url===url),q);
  }
 }
 for(const url of retired)assert(!desk.has(url));
});
test('each address, including duplicate villages, is retrievable by name, parent and slug',()=>{
 assert.equal(location.places.length,directory.size);
 for(const p of location.places){
  assert.equal(directory.get(p.slug).name,p.name);
  for(const value of [p.key,p.label,p.alias,'laika prognoze '+p.label]){
   const found=C.weatherMatches(location,value);
   assert(found.some(row=>row.url==='/laikapstakli/'+p.slug+'/'),value+' '+p.slug);
  }
 }
});
test('site and weather controls agree on spelling, time period and parent disambiguation',()=>{
 const index=indexPlaces(raw);
 for(const q of ['Rīgā','Riga','Laiks Rīgā','laika prognoze Rīga','Rīga 15 dienām','Riga 90 dienas']){
  assert.equal(matches(index,q)[0].slug,'riga');
  assert.equal(C.weatherMatches(location,C.fold(q))[0].url,'/laikapstakli/riga/'+(q.includes('90')?'?dienas=90':''));
 }
 const list=C.weatherMatches(location,'noviki');
 assert(list.length>=2);assert.equal(new Set(list.map(r=>r.description)).size,list.length);
 for(const row of list){
  const slug=row.url.split('/')[2],p=index.bySlug.get(slug);
  assert(matches(index,p.label).some(t=>t.slug===slug));
  assert(matches(index,p.slug).some(t=>t.slug===slug));
 }
});
test('current newsroom and search form work independently from older articles, missing services and calendars',async()=>{
 const fake={slug:'speciala-zina',title:'Jauns Daugavas tilts',section:'latvija',published:Date.now()-1e4,updated:Date.now()-1e4,lead:'Atklāšana piektdien.'};
 const request=new Request('https://kalendars365.lv/api/zinas?saturs=meklet');
 const response=await onRequestGet({request,env:{K365_EDITION:{fetch:async()=>Response.json({items:[fake,storyList[0]]})}}});
 const items=await response.json();assert.equal(items.length,1);
 const client=C.client(Search,p=>p,async url=>({ok:true,json:async()=>url.includes('/api/')?items:data(url)}));
 await client.warm();
 for(const [q,dest] of [['Laikapstākļi','/laikapstakli/'],['Ziņas','/zinas/'],['Ziņas par sportu','/zinas/sports/'],['Jaunākās ziņas','/zinas/jaunakas/'],['Jauns Daugavas tilts','/zinas/latvija/speciala-zina/'],['Rīga','/laikapstakli/riga/'],['VAI ŠODIEN LĪS RĪGĀ','/laikapstakli/riga/'],['saullēkts Rīga','/saullekts-saulriets/riga/'],['PDF 2027','/pdf-kalendari/2027/']]){
  const r=await client.search(q,{limit:5});assert.equal(r.results[0].url,dest,q);
 }
 const unavailable=C.client(Search,p=>p,async url=>url.includes('/api/')||url.includes('vietas')?{ok:false}:{ok:true,json:async()=>data(url)});
 assert.equal((await unavailable.search('2028 februāris')).results[0].url,'/kalendars/2028/februaris/');
});
