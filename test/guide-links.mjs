import assert from 'node:assert/strict';
import fs from 'node:fs';
import {directories} from '../lib/edition/content.mjs';
import {onRequest} from '../functions/zinas/[[path]].js';

const checked=new Set();
// The footer includes the latest feed and daily summary. They are served
// by the news function, so resolve them against the actual built news shell.
export async function checkGuideLinks(page,origin){
 for(const [,href] of page.matchAll(/<a\b[^>]*href="(\/(?!\/)[^"]*)"/g)){
  const path=href.split(/[?#]/)[0];
  if(!path||checked.has(path))continue;
  const file='_site'+path+(path.endsWith('/')?'index.html':'');
  if(fs.existsSync(file))assert(fs.statSync(file).isFile(),origin+' '+href);
  else {
   assert(directories.has(path),origin+' broken link '+href);
   const url='https://kalendars365.lv'+path;
   const response=await onRequest({
    request:new Request(url),
    env:{ASSETS:{fetch(req){
     assert.equal(new URL(req.url).pathname,'/zinas/');
     return new Response(fs.readFileSync('_site/zinas/index.html'),{headers:{'content-type':'text/html'}});
    }}},
    next:()=>new Response(null,{status:404})
   });
   assert.equal(response.status,200,origin+' '+href);
   const html=await response.text();
   assert(html.includes('rel="canonical" href="'+url+'"'),origin+' canonical '+href);
   assert.equal((html.match(/<h1\b/g)||[]).length,1,origin+' '+href);
  }
  checked.add(path);
 }
}
