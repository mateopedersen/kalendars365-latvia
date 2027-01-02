import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {heroFiles} from '../lib/edition/hero-files.mjs';
import data from '../lib/lv-weather/datasets.cjs';
import {ancestors,kindName,places,url} from '../lib/lv-weather/places.mjs';
import {weatherCard,social} from '../lib/edition/social.mjs';
import {decodeFont} from '../lib/edition/png.mjs';
import manifest from '../lib/edition/social-data.cjs';
import {safeShareImage} from '../assets/share-core.mjs';
import {onRequest as weather} from '../functions/laikapstakli/[[path]].js';

const root='https://kalendars365.lv';
const stage='_site/assets/priekskats/';
const read=k=>readFileSync(stage+k+'.bin');
function context(path,options={}){
 const request=new Request(root+path,options);
 const env={ASSETS:{fetch(r){
  const path=new URL(r.url).pathname;
  if(path.endsWith('.png')){const b=readFileSync('_site'+path);return new Response(b,{headers:{'Content-Type':'image/png','Content-Length':b.length}});}
  if(path.endsWith('.bin'))return new Response(readFileSync('_site'+path));
  return new Response(readFileSync('_site'+path+'index.html'),{headers:{'content-type':'text/html'}});
 }}};
 return {request,env,next:()=>new Response('missing',{status:404})};
}
async function validate(handler,src){
 const path=new URL(src,root).pathname;
 assert.equal(safeShareImage(src),root+path);
 const resp=await handler(context(path));
 assert.equal(resp.status,200,path);
 assert.equal(resp.headers.get('Content-Type'),'image/png');
 const data=Buffer.from(await resp.arrayBuffer());
 assert.equal(Number(resp.headers.get('Content-Length')),data.length);
 assert.equal(data.toString('hex',0,8),'89504e470d0a1a0a');
 assert.equal(data.readUInt32BE(16),1200);assert.equal(data.readUInt32BE(20),630);
 const fragments=[];
 for(let p=8;p<data.length;){
  const size=data.readUInt32BE(p);
  if(data.toString('ascii',p+4,p+8)==='IDAT')fragments.push(data.subarray(p+8,p+8+size));
  p+=size+12;
 }
 assert.equal(inflateSync(Buffer.concat(fragments)).length,1201*630);
 const tag=resp.headers.get('ETag');
 assert.ok(tag);
 const head=await handler(context(path,{method:'HEAD'}));
 assert.equal(head.status,200);
 assert.equal(head.headers.get('ETag'),tag);
 assert.equal(head.body,null);
 const cached=await handler(context(path,{headers:{'If-None-Match':tag}}));
 assert.equal(cached.status,304);
}
test('every weather locality has a dedicated social preview',async()=>{
 const keys=Object.keys(heroFiles({},data));
 assert.deepEqual(Object.keys(manifest.photos),keys);
 for(const id of new Set(Object.values(manifest.photos)))assert.ok(existsSync(stage+id+'.bin'),id);
 const images=new Set();
 const face=await decodeFont(read(manifest.master));
 const check=(path,card)=>{
  assert.ok(card.photo,path);
  for(const c of [card.title,card.local,card.section,card.date,card.coords].join(''))assert.ok(face.glyphs[25][c],path+' glyph '+c);
  const item=social(path,card);
  assert.equal(safeShareImage(item.src),root+item.src);
  assert.ok(item.alt.includes(card.title));
  assert.equal(item.src.slice(0,path.length),path);
  assert.ok(!images.has(item.src));images.add(item.src);
 };
 for(const p of places.values()){
  assert.ok(data.geo.points[p.slug]);
  check(url(p),weatherCard(p,ancestors(p),data.geo.points[p.slug],kindName[p.kind]));
 }
 assert.equal(images.size,places.size);
});
test('weather schema and sharing use the national poster',async()=>{
 for(const path of ['/laikapstakli/']){
  const h=weather;
  const resp=await h(context(path));
  const html=await resp.text();
  assert.equal(resp.status,200,path);
  const src=html.match(/property="og:image" content="([^"]+)"/)?.[1];
  assert.ok(src?.startsWith(root+path+'og-'),path);
  for(const attr of ['og:image:secure_url','twitter:image'])assert.ok(html.includes(`"${attr}" content="${src}"`),attr);
  assert.ok(html.includes('property="og:image:type" content="image/png"'));
  assert.ok(html.includes('data-image="'+src.slice(root.length)+'"'));
  if(path==='/laikapstakli/'){
   const graph=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
   const poster=graph['@graph'].find(item=>item['@type']==='ImageObject');
   assert.equal(poster.url,src);assert.equal(poster.contentUrl,src);
  }
  await validate(h,src);
 }
});
test('weather posters use local map data without calling a provider',async()=>{
 for(const kind of Object.keys(kindName)){
  const p=[...places.values()].filter(v=>v.kind===kind).sort((a,b)=>b.name.length-a.name.length)[0];
  const info=social(url(p),weatherCard(p,ancestors(p),data.geo.points[p.slug],kindName[p.kind]));
  await validate(weather,info.src);
 }
});
test('invalid or withdrawn names cannot generate arbitrary images',async()=>{
 assert.equal((await weather(context('/laikapstakli/riga/og-test.png'))).status,302);
 assert.equal((await weather(context('/laikapstakli/nonexistent/og-test.png'))).status,404);
 for(const invalid of ['https://example.com/zinas/og-ab.png','/zinas/hack.png','/zinas/a/b/c/og-ab.png','/laikapstakli/og.svg','/zinas/../og-aaa.png'])assert.throws(()=>safeShareImage(invalid));
});
