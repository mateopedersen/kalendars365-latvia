import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {manual,combine,cover,publicEntry} from '../lib/edition/content.mjs';
import {articleUrl} from '../lib/edition/topics.mjs';
import {story} from '../lib/edition/render.mjs';
import {copyPath,readCopy} from '../lib/edition/prepared.mjs';
import {coverPath,newsCard} from '../lib/edition/social.mjs';
import {decodeFont,renderPanel} from '../lib/edition/png.mjs';
import manifest from '../lib/edition/social-data.cjs';
import {panelFile,readPanel} from '../lib/edition/preview-pack.mjs';
import {onRequest as middleware} from '../functions/_middleware.js';
import {onRequest as news} from '../functions/zinas/[[path]].js';

const origin='https://kalendars365.lv';
const now=Date.now();
const published=[...manual.values()].filter(a=>publicEntry(a,now));
const file=path=>readFileSync('_site'+path);
function context(path){
 const env={ASSETS:{fetch(req){
  const path=new URL(req.url).pathname;
  if(path.endsWith('.bin'))return new Response(file(path));
  return new Response(file(path+'index.html'),{headers:{
   'Content-Type':'text/html','Content-Security-Policy':"default-src 'self'; script-src 'self'",
  }});
 }}};
 return {data:{},env,request:new Request(new URL(path,origin)),now};
}

test('prepared copy agrees with the original renderer, including a new live story and reordered results',async()=>{
 const a=published[0],live={...a,slug:'parbaudes-raksts',title:'Tests',auto:true};
 const d=combine({items:[live]},now);
 d.all.reverse();
 for(const article of [a,published.at(-1),published.find(row=>row.games?.length)||published[1]]){
  const ctx=context(articleUrl(article));
  const copy=await readCopy(ctx,article);
  assert.ok(copy?.body);
  assert.equal(story(article,d,copy),story(article,d));
  assert.notEqual(copyPath({...article,title:'Changed'}),copyPath(article));
  ctx.env.ASSETS.fetch=()=>new Response('missing',{status:404});
  assert.equal(await readCopy(ctx,article),null);
 }
});
test('the packed panel matches the full renderer and is bound to one card revision',async()=>{
 const a=published[0],card=newsCard(a.title,a,cover(a),'Latvija');
 const path=coverPath(articleUrl(a),card);
 const bytes=file(panelFile(path));
 const expected=await renderPanel(card,await decodeFont(file('/assets/priekskats/'+manifest.master+'.bin')));
 assert.deepEqual(new Uint8Array(readPanel(bytes,path)),expected);
 assert.equal(readPanel(bytes,path+'-other'),null);
 const panel=readPanel(bytes,path);
 panel[0]^=1;
 assert.equal(readPanel(bytes,path),null);
});
test('prepared public HTML uses a different nonce per request and keeps previews and queries separate',async()=>{
 const path=articleUrl(published[0]);
 async function visit(suffix){
  const ctx=context(path+suffix);
  return middleware({...ctx,next:()=>news(ctx)});
 }
 const first=await visit(''),second=await visit('');
 const policy=r=>r.headers.get('content-security-policy');
 const nonce=policy(first).match(/'nonce-([^']+)'/)[1];
 assert.ok(!policy(second).includes(nonce));
 assert.match(first.headers.get('cache-control'),/no-store/);
 const html=await first.text();
 assert.ok(html.includes('nonce="'+nonce+'"'));
 assert.ok(html.includes('data-advertising-slot='));
 assert.ok(!policy(await visit('?test=1')).includes('nonce-'));
});
