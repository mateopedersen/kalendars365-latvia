const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),S=require('../assets/search-core.js');
function worker(fail=false){
 const messages=[],imports=[],calls=[],origin='https://kalendars365.lv';
 const context={URL,setTimeout,K365Search:S,self:{location:{href:origin+'/assets/search-worker.js?v=revision'},postMessage:r=>messages.push(r)},
  importScripts:url=>{
   imports.push(url);
   vm.runInContext(fs.readFileSync('.'+new URL(url).pathname,'utf8'),context);
  },
  fetch:async url=>{
   calls.push(url);
   if(fail)throw Error('offline');
   if(url==='/api/zinas?saturs=meklet')return {ok:true,json:async()=>[['/zinas/latvija/jauna-zina/','Šobrīd Latvijas virsrakstos','Latvija','Atvērts tilts','',Date.now()]]};
   const u=new URL(url);
   assert.equal(u.origin,origin);
   assert.equal(u.search,'?v=revision');
   const data={
    '/assets/search-index.json':[{url:'/skolas-brivlaiki/',title:'Skolas brīvlaiki',content:'Ziemas atpūta'}],
    '/assets/laiks/vietas.json':[[1,'cesis','Cēsis','p',57,25,0]],
    '/assets/zinas/meklet.json':[['/zinas/kultura/raksts/','Koncerti 2027','Kultūra','Biļetes','',1]]
   };
   assert(u.pathname in data);
   return{ok:true,json:async()=>data[u.pathname]};
  }};
 vm.createContext(context);
 vm.runInContext(fs.readFileSync('assets/search-worker.js','utf8'),context);
 return{messages,imports,calls,send:data=>context.self.onmessage({data})};
}
test('worker shares queries and loads three static indexes and the latest news only once',async()=>{
 const w=worker();
 await w.send({type:'warm'});
 const jobs=[['sk','/skolas-brivlaiki/'],['ziemas atputa','/skolas-brivlaiki/'],['Laiks Cēsīs','/laikapstakli/cesis/'],['Koncerti 2027','/zinas/kultura/raksts/'],['Šobrīd Latvijas virsrakstos','/zinas/latvija/jauna-zina/']];
 await Promise.all(jobs.map(([query],id)=>w.send({type:'search',id,query})));
 assert.equal(w.calls.length,4);assert.equal(new Set(w.calls).size,4);
 assert(w.imports[0].endsWith('search-core.js?v=revision'));
 assert(w.imports[1].endsWith('search-catalog.js?v=revision'));
 assert.equal(w.messages.length,jobs.length);
 for(const reply of w.messages){
  assert.equal(reply.result.results[0].url,jobs[reply.id][1]);
  assert.equal(reply.result.results[0].content,undefined);
  assert.equal(reply.result.results[0]._terms,undefined);
 }
});
test('failed worker fetch reports an error and can retry instead of keeping a rejected cache forever',async()=>{
 const w=worker(true);
 await w.send({type:'search',id:1,query:'sk'});await w.send({type:'search',id:2,query:'sk'});
 assert.equal(w.calls.filter(url=>url.includes('search-index')).length,2);
 assert.equal(w.messages.length,2);assert(w.messages.every(r=>r.error));
});
