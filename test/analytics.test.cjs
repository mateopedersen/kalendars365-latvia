'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('assets/analytics.js','utf8'),key='k365.analytics-consent.v1',id='G-5E1KZEJCNR';
function browser({saved,blocked=false,host='kalendars365.lv',settings=false}={}){
 const data=new Map([['kalendars365.v1',JSON.stringify({events:[{title:'Private event'}],notes:{today:'Private note'}})]]),listeners={},scripts=[];
 const cookies=new Map([['_ga','test'],['_ga_5E1KZEJCNR','test'],['unrelated','keep'],['FCCDCF','google-managed'],['__gads','keep']]);
 if(saved)data.set(key,JSON.stringify(saved));
 const input={checked:false,addEventListener(k,f){listeners[k]=f}};
 const group={hidden:true,querySelector:s=>s==='[data-measure-visits]'?input:null};
 const document={referrer:'https://example.com/path?email=private#secret',title:'Calendar',
  querySelector:s=>settings&&s==='[data-analytics-setting]'?group:null,
  createElement(tag){assert.equal(tag,'script');return {tag}},head:{append(n){scripts.push(n)}}};
 Object.defineProperty(document,'cookie',{get:()=>[...cookies].map(([k,v])=>k+'='+v).join('; '),set:s=>{const [name]=s.split('=');if(/Max-Age=0/.test(s))cookies.delete(name)}});
 const context={document,URL,Date,location:{hostname:host,href:'https://'+host+'/?q=private#secret'},
  localStorage:{getItem(k){assert.equal(k,key);if(blocked)throw Error('blocked');return data.get(k)||null},
    setItem(k,v){assert.equal(k,key);if(blocked)throw Error('blocked');data.set(k,v)}},
  addEventListener(k,f){listeners['window:'+k]=f}};
 context.window=context;
 vm.createContext(context);vm.runInContext(code,context);
 return {context,data,scripts,cookies,group,input,
   choose(on){input.checked=on;listeners.change()},again:()=>vm.runInContext(code,context),
   storage:k=>listeners['window:storage']({key:k}),commands:()=>Array.from(context.dataLayer||[],x=>Array.from(x))};
}
const stored=analytics=>({version:1,analytics,expiresAt:Date.now()+60000});
test('no automatic prompt, analytics script or consent command for a new visitor or a refusal',()=>{
 for(const saved of [undefined,stored(false),{...stored(true),expiresAt:Date.now()-1},{...stored(true),version:0},stored('true')]){
  const b=browser({saved});assert.equal(b.scripts.length,0);assert.equal(b.context.dataLayer,undefined);
  assert.equal(b.context['ga-disable-'+id],true);assert.equal(b.group.hidden,true);
 }
 assert.equal(browser({host:'127.0.0.1',saved:stored(true)}).scripts.length,0);
 assert.doesNotMatch(code,/adsbygoogle|__tcfapi|adsense-consent|googlefc|showModal|consent-banner/);
});
test('analytics can be changed on the privacy page only and never overwrites Google ad signals',()=>{
 const b=browser({settings:true});assert(!b.group.hidden);assert(!b.input.checked);
 b.choose(true);b.again();assert.equal(b.scripts.length,1);
 const commands=b.commands(),config=commands.filter(x=>x[0]==='config');
 assert.equal(config.length,1);assert.equal(config[0][1],id);
 assert.equal(config[0][2].send_page_view,true);assert.equal(config[0][2].page_location,'https://kalendars365.lv/');
 assert.equal(config[0][2].page_referrer,'https://example.com/path');assert(!JSON.stringify(commands).includes('private'));
 assert.equal(config[0][2].allow_google_signals,false);assert.equal(config[0][2].allow_ad_personalization_signals,false);
 for(const c of commands.filter(x=>x[0]==='consent'))assert.deepEqual(Object.keys(c[2]),['analytics_storage']);
});
test('analytics opt-out keeps Google CMP and calendar data, opt-in does not duplicate page views',()=>{
 const b=browser({settings:true,saved:stored(true)}),personal=b.data.get('kalendars365.v1');
 assert(b.input.checked);assert.equal(b.scripts.length,1);
 b.choose(false);assert(b.context['ga-disable-'+id]);assert.deepEqual([...b.cookies.keys()],['unrelated','FCCDCF','__gads']);
 assert.equal(b.commands().at(-1)[2].analytics_storage,'denied');
 assert.equal(b.data.get('kalendars365.v1'),personal);
 b.choose(true);assert.equal(b.commands().filter(x=>x[0]==='config').length,1);
 b.data.delete(key);b.storage(key);assert.equal(b.context['ga-disable-'+id],true);assert(!b.input.checked);
 assert.equal(b.scripts.length,1);
});
test('blocked storage supports only the current analytics session',()=>{
 const b=browser({settings:true,blocked:true});b.choose(true);
 assert.equal(b.scripts.length,1);assert(!b.data.has(key));b.choose(false);assert(b.context['ga-disable-'+id]);
});
