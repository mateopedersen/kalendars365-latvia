import {test} from 'node:test';
import assert from 'node:assert/strict';
import {manual,retired,combine} from '../lib/edition/content.mjs';
import {story,newsHub} from '../lib/edition/render.mjs';
import {onRequest} from '../functions/zinas/[[path]].js';

test('Local articles cite Latvian newsrooms, associations or institutions',()=>{
 const approved=new Set(['sportacentrs.com','www.sportazinas.com','biathlonmadona.com','rimirigamarathon.com','www.riga-airport.com','liepaja.travel','www.dienvidkurzeme.travel','visittalsi.com']);
 for(const [path,a]of manual){
  assert(!retired.has(path),path);
  assert(a.links.length);
  for(const [u]of a.links){
   const url=new URL(u);
   assert(url.protocol==='https:'&&!url.username&&!url.password&&!url.port);
   assert(url.hostname.endsWith('.lv')||approved.has(url.hostname),u);
  }
  for(const [label,target]of a.anchors||[]){
   if(typeof target==='number')assert(a.links[target],label);
   else assert(!retired.has(target),target);
  }
 }
});
test('Archived withdrawals cannot be revived by cached sources or linked from lists and sitemaps',async()=>{
 const ghosts=[...retired].map(path=>{
  const [, ,section,slug]=path.split('/');
  return {section,slug,published:10,updated:20};
 });
 const current=combine({items:ghosts});
 assert.equal(current.all.length,manual.size);
 const hub=newsHub(current);
 const request=(path,method='GET')=>onRequest({request:new Request('https://kalendars365.lv'+path,{method}),env:{}});
 for(const file of ['karte.xml','jaunumi.xml','rss.xml']){
  const r=await request('/zinas/'+file);assert.equal(r.status,200);
  const body=await r.text();
  for(const path of retired)assert(!body.includes(path),path);
 }
 for(const path of retired){
  assert(!hub.includes(path));
  const r=await request(path);
  assert.equal(r.status,410);assert.equal(r.headers.get('x-robots-tag'),'noindex');
  assert.match(await r.text(),/href="\/zinas\/"/);
  assert.equal((await request(path.slice(0,-1),'HEAD')).status,410);
 }
 for(const a of manual.values()){
  const rendered=story(a,current);
  for(const path of retired)assert(!rendered.includes(path),path);
 }
});
