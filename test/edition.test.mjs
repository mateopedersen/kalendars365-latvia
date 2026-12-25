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
