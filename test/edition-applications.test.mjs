import test from 'node:test';
import assert from 'node:assert/strict';
import datasets from '../lib/edition/datasets.cjs';
import {application} from '../lib/edition/application.mjs';
import {storyList,combine} from '../lib/edition/content.mjs';
import {newsHub,story} from '../lib/edition/render.mjs';
import {et} from '../assets/laiks/core.mjs';

test('Application instructions belong to a real article and use the checked destination',()=>{
 const items=Object.entries(datasets.applications);
 assert.ok(items.length);
 for(const [slug,guide] of items){
  const a=storyList.find(s=>s.slug===slug);
  assert.ok(a,slug);
  const now=Date.parse((guide.start||guide.deadline||guide.end||'2026-12-26')+'T08:00:00Z');
  const html=application(a,now);
  assert.ok(html.includes(et(guide.title)),slug);
  assert.ok(guide.steps.length);
  assert.ok(guide.links.length);
  assert.equal(new URL(guide.source).protocol,'https:');
  for(const [u,label] of guide.links){
   const url=new URL(u);
   assert.equal(url.protocol,'https:');
   assert.equal(url.username+url.password,'');
   assert.ok(html.includes(`href="${et(u)}"><strong>${et(label)}</strong>`),slug);
  }
  if(guide.deadline||guide.end){
   const closed=application(a,now+2*86400000);
   if(!guide.start)assert.doesNotMatch(closed,/zn-actions/);
  }
 }
 assert.equal(application({slug:'cite-elsewhere'}),'');
});
test('Form closes on the Riga calendar date and the invitation remains accessible',()=>{
 const a=storyList.find(s=>s.slug==='dobeles-handbola-seminaram-japiesakas-vel-sogad');
 const d=combine({},Date.parse('2026-12-29T21:59:59Z'));
 assert.match(story(a,d),/zn-actions[\s\S]*Aizpildīt LHF ziemas semināra pieteikumu/);
 const closed=application(a,d.now+1000);
 assert.match(closed,/Termiņš ir beidzies/);
 // After closing, retain just the federation's original invitation.
 const destinations=[...closed.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(destinations,['https://handball.lv/news/ka-veidot-specigaku-handbolistu-lhf-aicina-uz-treneru-seminaru-dobele']);
});
test('Readers can reach the latest news directly',()=>{
 assert.match(newsHub(),/<a href="\/zinas\/jaunakas\/">Jaunākās ziņas<\/a>/);
 assert.match(newsHub(combine(),'jaunakas'),/<h1[^>]*>Jaunākās ziņas<\/h1>/);
});
