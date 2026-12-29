import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {combine,manual,cover} from '../lib/edition/content.mjs';
import {newsHub} from '../lib/edition/render.mjs';
import {mediaDigest,topSubjects} from '../lib/edition/digest.mjs';
import {renderPage} from '../lib/edition/shell.mjs';
import datasets from '../lib/edition/datasets.cjs';

test('The news cover has distinct stories, local photos, quick search and a compact latest list',()=>{
 const html=newsHub();
 assert.equal(html.match(/<h1\b/g)?.length,1);
 assert.equal(html.match(/\bdata-zn-search\b/g)?.length,1);
 assert.equal(html.match(/fetchpriority="high"/g)?.length,1);
 assert.match(html,/\/assets\/zinas\/riga\.svg/);
 const page=html.split('<div class="zn-front">')[1];
 const latest=page.split('<aside class="zn-rail"')[1].split('</aside>')[0];
 const mini=[...latest.matchAll(/<img [^>]*src="([^"]+)"/g)];
 assert.equal(mini.length,6);
 for(const [,src] of mini){
  assert.match(src,/^\/assets\/zinas\/kartites\/[a-f0-9]+\.webp$/);
  assert.ok(fs.statSync('.'+src).size<46000,src);
 }
 const cards=[...page.matchAll(/<article class="zn-card"><div class="zn-card-main"><img [^>]+><small>[^<]*<\/small><h[23]><a class="zn-title-link" href="([^"]+)">([^<]+)<\/a>/g)];
 assert.equal(cards.length,page.match(/<article class="zn-card">/g).length);
 const small=[...latest.matchAll(/<a class="zn-title-link" href="([^"]+)">([^<]+)<\/a>/g)];
 assert.equal(small.length,6);
 const links=[...cards,...small].map(m=>m[1]);
 assert.ok(links.length>=26);
 assert.equal(new Set(links).size,links.length);
 for(const link of links)assert.ok(manual.has(link),link);
 const top=cards.slice(0,3).map(m=>manual.get(m[1]).section);
 assert.equal(new Set(top).size,3);
 for(const a of manual.values()){
  const entry=datasets.previews[cover(a).src]?.[0];
  assert.ok(entry&&entry[0]<=192,a.slug);
 }
});

test('Each active subject in the same category links to its own daily summary',()=>{
 const d=combine();
 d.pulse={last:d.now-60000,count:122,topics:['Ziemassvētki','Jaunais gads'].map((label,i)=>({key:'svetki',label,count:9-i,editors:3,links:[]}))};
 const links=[...topSubjects(d).matchAll(/href="\/zinas\/dienas-kopsavilkums\/#([^"]+)"/g)].map(m=>m[1]);
 assert.equal(links.length,3);
 assert.equal(new Set(links).size,3);
 const body=mediaDigest(d);
 for(const id of links)assert.equal(body.split('id="'+id+'"').length,2);
 d.pulse.last-=7*3600000;
 assert.equal(topSubjects(d),'');
});

test('The illustrated front stylesheet and font only load on the news homepage',()=>{
 const links=fs.readFileSync('_layouts/default.html','utf8').match(/<link data-news-front\b[^>]*>/g);
 assert.equal(links?.length,2);
 const shell='<head>'+links.join('')+'</head><main id="main">News</main>';
 const render=path=>renderPage(shell,{path,title:'Ziņas',description:'Ziņas Latvijā',body:'<h1>Latvija</h1>',cover:{src:'/a.jpg'}});
 assert.match(render('/zinas/'),/avize\.css/);
 assert.doesNotMatch(render('/zinas/latvija/'),/avize\.css|Literata-Press/);
});

import {story} from '../lib/edition/render.mjs';
import {toolsFor} from '../lib/edition/content.mjs';

test('Source panels retain each link, the correction route and exact photo credit',()=>{
 const d=combine();
 for(const a of manual.values()){
  const html=story(a,d),panel=html.split('<section class="zn-sources"')[1].split('</section>')[0];
  assert.ok(!html.includes('Kā veidojam ziņas'));
  assert.ok(!panel.includes('/redakcijas-politika/'));
  assert.equal(panel.match(/<li>/g)?.length,a.links.length,a.slug);
  for(const [url] of [...toolsFor(a),...a.links])assert.ok(panel.includes('href="'+url.replaceAll('&','&amp;')+'"'),a.slug);
  assert.ok(panel.includes('href="/labojumi/"'));
  assert.ok(panel.includes('href="/pilsetas-un-fotografijas/#'+cover(a).credit+'"'));
 }
 const [article]=manual.values();
 assert.ok(story({...article,auto:true},d).includes('Raksts sagatavots automātiski.'));
});
