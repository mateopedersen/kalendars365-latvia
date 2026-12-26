import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {header} from '../lib/edition/navigation.mjs';
import {topics,isIn,iconPath,combine} from '../lib/edition/content.mjs';

const d=combine();
test('All category bars use the same topic artwork, including the news front',()=>{
 const paths=new Set();
 for(const topic of Object.keys(topics)){
  const src=iconPath(topic);
  assert.equal(src,'/assets/zinas/temas/'+topic+'.svg');
  const svg=fs.readFileSync('.'+src,'utf8');
  assert.match(svg,/<svg\b[^>]*viewBox/);
  assert.doesNotMatch(svg,/<(?:script|foreignObject)\b|\bonload\s*=/i);
  paths.add(svg);
 }
 assert.equal(paths.size,Object.keys(topics).length);
 for(const key of ['','kultura','sports','nba','jaunakas']){
  const h=header(key,topics[key]||'Ziņas',d);
  assert.ok(h.includes(iconPath('jaunakas')));
  assert.ok(h.includes(iconPath('kultura')));
  assert.ok(h.includes(iconPath('saglabatie')));
  assert.ok(h.includes(iconPath('dienas-kopsavilkums')));
  assert.equal(h.includes('data-open-set="sport"'),['sports','nba'].includes(key));
  for(const [,topic,count] of h.matchAll(/data-topic="([^"]+)"[^>]*><img [^>]+><span>[^<]+<\/span><small>(\d+)<\/small>/g)){
   assert.equal(Number(count),d.all.filter(a=>isIn(a,topic)).length,topic);
  }
  assert.match(h,/data-topic="basketbols"/);
 }
});
test('White federation marks are paired with contrasting backgrounds and official sites',()=>{
 const h=header('sports','Sports',d);
 const links=[...h.matchAll(/class="zn-union zn-union-(\w+)" href="([^"]+)"[^>]*><img src="([^"]+)"/g)];
 assert.equal(links.length,6);
 for(const [,tone,url,src] of links){
  assert.ok(fs.statSync('.'+src).size>200);
  assert.equal(new URL(url).protocol,'https:');
  if(/\/(lbs|lff|handball)\./.test(src))assert.notEqual(tone,'paper');
 }
});
