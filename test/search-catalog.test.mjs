import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import Search from '../assets/search-core.js';
import '../assets/search-catalog.js';
import {places as directory} from '../lib/lv-weather/places.mjs';
import {indexPlaces,matches} from '../assets/laiks/directory.mjs';
const C=globalThis.K365Catalog;
const data=path=>JSON.parse(fs.readFileSync('.'+path));
const raw=data('/assets/laiks/vietas.json');
const location=C.places(raw);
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
test('site search keeps place and calendar lookups independent', async()=>{
 const reads=[];
 const client=C.client(Search,p=>p,async url=>{
  reads.push(url);
  return {ok:true,json:async()=>data(url)};
 });
 await client.warm();
 for(const [query,url] of [['Laikapstākļi','/laikapstakli/'],['Rīga','/laikapstakli/riga/'],['PDF 2027','/pdf-kalendari/2027/']]){
  const result=await client.search(query,{limit:5});
  assert.equal(result.results[0].url,url);
 }
 assert.deepEqual(reads.sort(),['/assets/laiks/vietas.json','/assets/search-index.json']);
});
