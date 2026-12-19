'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {normalizeCalendarStore}=require('../assets/app.js');
test('retiring the old banner preserves personal records and no longer consumes its decision',()=>{
 const saved={events:[{id:'a',date:'2027-01-02',title:'Event',time:''}],tasks:[{id:'b',title:'Task',done:false}],notes:{'2027-03-04':'Keep this'}};
 for(const old of [{choice:'all'},{choice:'necessary'},null]){
  const record=normalizeCalendarStore({...saved,consent:old});
  for(const key of Object.keys(saved))assert.deepEqual(record[key],saved[key]);
 }
 assert.equal(normalizeCalendarStore(null),null);
 assert.doesNotMatch(fs.readFileSync('assets/app.js','utf8'),/consentDialog|store\.consent|K365PrivacyChoice|updateConsentBanner/);
});
test('smaller browser datasets preserve every consumed date, name, holiday and Moon value',()=>{
 const full=JSON.parse(fs.readFileSync('assets/calendar-data.json')),runtime=JSON.parse(fs.readFileSync('assets/calendar-runtime.json')),summary=JSON.parse(fs.readFileSync('assets/calendar-summary.json'));
 const project=n=>Object.fromEntries(['name','month','day','kind'].map(k=>[k,n[k]]));
 assert.deepEqual(runtime.names,full.names.map(project));assert.equal(runtime.names.length,5652);
 assert.deepEqual(summary.names,full.names.filter(n=>n.kind==='traditional').map(project));assert.equal(summary.names.length,1032);
 for(const key of Object.keys(full).filter(k=>k!=='names')){assert.deepEqual(runtime[key],full[key],key);assert.deepEqual(summary[key],full[key],key);}
 assert(fs.statSync('assets/calendar-summary.json').size<fs.statSync('assets/calendar-data.json').size*.15);
 const app=fs.readFileSync('assets/app.js','utf8');assert(app.includes("localStorage.getItem(KEY)"));assert(app.includes('/assets/calendar-summary.json'));
 // Monthly indices already ship the VVC entries. Searching one name must not
 // wait for the other eleven months or for an unrelated homepage calendar.
 const nameBook=fs.readFileSync('assets/name-book.js','utf8');
 assert(!app.includes('/assets/calendar-runtime.json'));
 assert(!nameBook.includes('fetch('));
 assert(nameBook.includes('[data-book-name]'));
 assert(nameBook.includes('api.exportICS('));
});
test('the direct ad module precedes calendar widgets and the school artwork loads eagerly',()=>{
 for(const url of ['','skolas-brivlaiki/','meness-kalendars/2027/janvaris/','blogs/gimenes-kalendars-nedelas-planosana/']){
  const s=fs.readFileSync('_site/'+url+'index.html','utf8');
  const ads=s.indexOf('src="/assets/advertising.mjs');
  assert(ads>=0 && ads<s.indexOf('/assets/analytics.js') && ads<s.indexOf('/assets/app.js'),url);
  assert.doesNotMatch(s,/consent-banner|privacy-choice\.js|consent-state\.js|data-cookie-preferences|data-action="consent"/);
 }
 const school=fs.readFileSync('_site/skolas-brivlaiki/index.html','utf8');assert.match(school,/<img[^>]+class="[^"]*v2-scene-photo[^>]+decoding="sync"[^>]+loading="eager"[^>]+fetchpriority="high"/);
});
