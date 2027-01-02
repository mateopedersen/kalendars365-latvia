import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import productionAdPaths from '../functions/advertising-routes.js';
import {onRequest} from '../functions/_middleware.js';
import pdfCanonicalPaths from '../lib/pdf-canonical-paths.json' with { type: 'json' };
import {advertisingCandidate,advertisingCsp,advertisingResponse} from '../lib/advertising-csp.mjs';
const original="default-src 'self'; script-src 'self' 'sha256-abc' 'nonce-xyz'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src https://docs.google.com; object-src 'none'; form-action 'self'; frame-ancestors 'none'";
const host='kalendars365.lv',hosts=[host],paths=new Set(['/']);
test('only nonce-authorized scripts and their descendants run on public ad pages',()=>{
 const nonce='abcd1234abcd1234abcd1234';
 const p=advertisingCsp(original,nonce);
 for(const rule of ["'nonce-"+nonce+"'","'strict-dynamic'","script-src-attr 'none'","frame-ancestors 'none'","object-src 'none'","base-uri 'none'"])assert(p.includes(rule),rule);
 assert.match(p,/frame-src [^;]*googlesyndication/); assert.match(p,/connect-src [^;]*doubleclick/);
 assert.doesNotMatch(p,/script-src[^;]*'unsafe-|bauval|adsterra/);
 assert.equal(advertisingCsp(null,nonce),null); assert.equal(advertisingCsp(original,'short'),null);
});
test('private/query/preview/method/error/download responses never gain a provider exception or require body buffering',async()=>{
 for(const [url,method,status,type]of [[`https://${host}/?q=private`,'GET',200,'text/html'],[`https://${host}/private/`,'GET',200,'text/html'],['https://preview.pages.dev/','GET',200,'text/html'],[`https://${host}/`,'POST',200,'text/html'],[`https://${host}/`,'GET',404,'text/html'],[`https://${host}/`,'GET',200,'application/pdf']]){
  const response=new Response('body',{status,headers:{'Content-Type':type,'Content-Security-Policy':original}});response.clone=()=>{throw Error('Private body must not be buffered');};
  const result=await advertisingResponse({request:new Request(url,{method}),next:async()=>response},paths,hosts);assert.equal(result,response);assert.equal(result.headers.get('Content-Security-Policy'),original);
 }
});
test('a new response nonce covers only local scripts on public AdSense HTML',async()=>{
 const fixture='<script src="/assets/app.js?v=abc"></script><script data-k365-ad-client="test" src="/assets/advertising.mjs?v=abc"></script><script>alert(1)</script><script src="https://example.org/wrong.js"></script>';
 const code=fixture+'<aside data-advertising-slot="home"></aside>';
 const send=body=>advertisingResponse({
  request:new Request('https://'+host+'/'),
  next:async()=>new Response(body,{headers:{'Content-Type':'text/html','Content-Security-Policy':original,'ETag':'previous'}})
 },paths,hosts);
 const unchanged=await send(fixture);assert.equal(unchanged.headers.get('Content-Security-Policy'),original);
 const a=await send(code), b=await send(code);
 const csp=a.headers.get('Content-Security-Policy');
 const nonce=csp.match(/'nonce-([a-zA-Z0-9+/]{24})'/)[1];
 assert.notEqual(csp,b.headers.get('Content-Security-Policy'));
 const output=await a.text();
 assert.equal(output.split(' nonce="'+nonce+'"').length,3);
 assert(output.includes('<script>alert(1)</script>'));
 assert(output.includes('<script src="https://example.org/wrong.js">'));
 assert.equal(a.headers.get('ETag'),null);assert.match(a.headers.get('Cache-Control'),/no-store/);
});
test('the same tag reaches every region and Google controls the message',async()=>{
 const body='<script defer src="/assets/analytics.js"></script><script data-k365-ad-client="test" src="/assets/advertising.mjs?v=1"></script><aside data-advertising-slot="home"></aside>';
 for(const country of ['LV','DE','SI','FI','LT','GB','IE','CH','IS','NO','LI','US','TR','XX',undefined]){
  const request=new Request('https://'+host+'/',{headers:{'CF-IPCountry':'LV'}});
  if(country)Object.defineProperty(request,'cf',{value:{country}});
  const response=await advertisingResponse({request,next:async()=>new Response(body,{headers:{'Content-Type':'text/html','Content-Security-Policy':original}})},paths,hosts);
  const text=await response.text();
  assert.equal((text.match(/data-k365-ad-client=/g)||[]).length,1);
  assert.doesNotMatch(text,/data-ad-cmp|consent-banner|data-cookie-preferences/);
  assert.equal(text.replace(/ nonce="[^"]+"/g,''),body);
  assert(!text.includes('data-country'));assert.match(response.headers.get('cache-control'),/no-store/);
 }
});
test('published HTML contains no old provider tags or scripts',()=>{
 assert.equal(productionAdPaths.length,JSON.parse(fs.readFileSync('docs/route-manifest.json','utf8')).length);
 const site=new URL('../_site/',import.meta.url);
 const pages=fs.readdirSync(site,{recursive:true}).filter(file=>file.endsWith('.html'));
 assert(pages.length>900);
 for(const file of pages)assert.doesNotMatch(fs.readFileSync(new URL(encodeURI(file),site),'utf8'),/display-banner|id="advertising-config"|data-sponsored-link|data-banner-choice|adsterra\.com|bauval\.org/i,file);
});
test('generated Functions routing preserves APIs, horoscope handlers and exact PDF routes',()=>{
 const routing=JSON.parse(fs.readFileSync(new URL('../_site/_routes.json',import.meta.url),'utf8'));
 assert.equal(routing.version,1);assert(routing.include.includes('/api/*'));assert(routing.include.includes('/horoskops/*'));
 assert(!routing.include.includes('/*'));assert(routing.include.length+routing.exclude.length<=100);
 assert(routing.exclude.includes('/api/zinas'));
 assert(!routing.include.some(path=>path.startsWith('/zinas')));
 assert.deepEqual(routing.include.filter(path=>path.startsWith('/assets')),['/assets/fonts/DM-Sans-OFL.txt']);
 for(const path of routing.include){
  assert(path.length<=100);
  const matching=routing.include.filter(p=>p===path || (p.endsWith('/*') && path.startsWith(p.slice(0,-1))));
  assert.deepEqual(matching,[path],'Cloudflare rejects overlapping rules for '+path);
 }
 assert.deepEqual(routing.include.filter(path=>path.startsWith('/downloads')).sort(), [...pdfCanonicalPaths].sort());
 const exact=new Set(productionAdPaths);
 for(const url of exact)assert(routing.include.some(p=>p===url || (p.endsWith('*') && url.startsWith(p.slice(0,-1)))),url);
 const pages=fs.readdirSync(new URL('../_site/',import.meta.url),{recursive:true}).filter(file=>file.endsWith('/index.html')||file==='index.html');
 for(const file of pages){const html=fs.readFileSync(new URL('../_site/'+file,import.meta.url),'utf8');const path='/'+file.replace(/index\.html$/,'');assert.equal(exact.has(encodeURI(path)),html.includes('data-advertising-slot'),path);}
});

test('selected lunar PDFs retain their bytes and get canonical metadata after cache lookup', async () => {
 for (const path of pdfCanonicalPaths) {
  const canonical = `https://${host}${path}`;
  for (const [method, status, body] of [['GET', 200, '%PDF-sample'], ['HEAD', 200, null], ['GET', 206, '%PDF'], ['GET', 304, null]]) {
   const original = new Response(body, {status, headers: {'Content-Type': 'application/pdf', 'ETag': '"original"'}});
   const result = await onRequest({request: new Request(`${canonical}?v=0`, {method}), next: async () => original});
   assert.equal(result.status, status);
   assert.equal(result.headers.get('Link'), `<${canonical}>; rel="canonical"`);
   assert.equal(result.headers.get('ETag'), '"original"');
   assert.equal(await result.text(), body ?? '');
  }
  const missing = new Response('missing', {status: 404});
  assert.equal(await onRequest({request: new Request(canonical), next: async () => missing}), missing);
 }
});

test('font license uses the stable canonical without touching other assets',async()=>{
 const url='https://kalendars365.lv/assets/fonts/DM-Sans-OFL.txt';
 const next=async()=>new Response('OFL',{headers:{'Content-Type':'text/plain; charset=utf-8'}});
 const r=await onRequest({request:new Request(url+'?v=1'),next});
 assert.equal(r.headers.get('Link'),'<' + url + '>; rel="canonical"');
 assert.equal(await r.text(),'OFL');
 assert.equal((await onRequest({request:new Request(url+'x'),next})).headers.get('Link'),null);
});
