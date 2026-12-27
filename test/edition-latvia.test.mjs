import {test} from 'node:test';
import assert from 'node:assert/strict';
import {manual,retired,combine} from '../lib/edition/content.mjs';
import {story,newsHub} from '../lib/edition/render.mjs';
import {onRequest} from '../functions/zinas/[[path]].js';

test('Local articles cite Latvian newsrooms, associations or institutions',()=>{
 const approved=new Set(['sportacentrs.com','www.sportazinas.com','biathlonmadona.com','rimirigamarathon.com','www.riga-airport.com','liepaja.travel','www.dienvidkurzeme.travel','visittalsi.com']);
 const supplements=new Set(['www.delfi.lt','www.iihf.com','www.nba.com','www.nhl.com','www.zuzeum.com','lkl.lt','sodra.lt','socmin.lrv.lt','eur-lex.europa.eu','vilnius.lt','rothkomuseum.com','www.ynet.co.il','zalgiris.lt','www.world.tennis']);
 const latvian=host=>host.endsWith('.lv')||approved.has(host);
 for(const [path,a]of manual){
  assert(!retired.has(path),path);
  assert(a.links.some(([u])=>latvian(new URL(u).hostname)),path);
  for(const [u]of a.links){
   const url=new URL(u);
   assert(url.protocol==='https:'&&!url.username&&!url.password&&!url.port);
   assert(latvian(url.hostname)||(a.longform&&!a.auto&&supplements.has(url.hostname)),u);
  }
  for(const [label,target]of a.anchors||[]){
   if(typeof target==='number')assert(a.links[target],label);
   else assert(!retired.has(target),target);
  }
 }
});
test('Comparison tables appear once under the specified section of each article',()=>{
 const d=combine();
 for(const [path,a] of manual){
  if(!a.comparison)continue;
  const {after}=a.comparison;
  assert(Number.isInteger(after)&&after>=1&&after<=a.body.length,path);
  const html=story(a,d), caption='<caption id="zn-data-title">';
  assert.equal(html.split(caption).length,2,path);
  const {columns,rows,compact}=a.comparison;
  const stack=columns.length>=3&&!compact;
  const labels=html.match(/class="zn-cell-label" aria-hidden="true" data-column="[^"]*"/g)||[];
  assert.equal(labels.length,stack?columns.length*rows.length:0,path);
  const before=html.slice(0,html.indexOf(caption));
  assert.equal((before.match(/<h2 id="temats-\d+">/g)||[]).length,after,path);
 }
});
test('Public contact details in news and application text work without the CDN script',async()=>{
 const [path]=[...manual].find(([,a])=>a.body.flat().some(s=>s.includes('iksd.izglitiba@riga.lv')));
 const source='<html><head><title>Kalendārs</title></head><body><main id="main">Ziņas</main></body></html>';
 const res=await onRequest({request:new Request('https://kalendars365.lv'+path),env:{ASSETS:{fetch:async()=>new Response(source,{headers:{'content-type':'text/html'}})}}});
 assert.equal(res.status,200);
 const html=await res.text();
 assert.equal((html.match(/<!--email_off-->iksd\.izglitiba@riga\.lv<!--\/email_off-->/g)||[]).length,2);
 assert(html.includes('<!--email_off-->ikvd@ikvd.gov.lv<!--/email_off-->'));
 assert(!html.split('<main id="main">')[0].includes('email_off'));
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
