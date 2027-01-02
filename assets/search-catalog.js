// Loaded only after someone opens search. Calendar and place
// lookups share this implementation in the worker and main-thread fallback.
(function(root){
'use strict';
const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const kind={p:'Pilsēta',n:'Novads',a:'Pagasts',c:'Ciems',m:'Mazciems'};
const pattern=/^(?:laiks|laika|laikapstakl\w*|laikazinas|laiku|laiki|prognoz\w*|weather|forecast|temperatur\w*|nokrisni|lietus|lis|snigs|sniegs|vejs|rit|sodien|parit|sodienai|ritdienai|dienam|dienu|dienas|diena|dienai|dienos|nedelai|bus|vai|kads|kadi|kada|pec|gaisa|kvalitate|piesarnojums|gaidams|ir|uz|un|pecpusdiena|radars|latvija|latvijas|paslaik|tagad|nedelas|stundam|nakamajam|tuvakajam|tuvakas|gradi|stundu|pa|cik|kas|nakti|vakara|no|rita|3|5|7|10|14|15|30|45|90|d)$/;
const weatherWord=/\b(laiks|laika|laiku|laikapstakl\w*|laikazinas|prognoz\w*|weather|forecast|temperatur\w*|nokrisni|lietus|lis|snigs|sniegs|gaisa kvalitate|vejs|radars|dienam|dienu)\b/;
function places(rows){
 const names=new Map(rows.map(r=>[r[0],r])),places=[],direct=new Map();
 for(const [,slug,name,type,,,id] of rows){
  if(!/^[a-z-]+$/.test(slug)||!kind[type])continue;
  const parish=names.get(id),region=names.get(parish?.[6]);
  const parents=[parish?.[2],region?.[2]].filter(Boolean);
  const key=fold(name),label=fold([name,...parents].join(' ')),alias=fold(slug);
  const row={name,type,slug,key,label,alias,parents};
  places.push(row);
  for(const token of new Set([key,label,alias])){
   if(!direct.has(token))direct.set(token,[]);
   direct.get(token).push(row);
  }
 }
 return {places,direct};
}
function weatherMatches(index,q){
 if(!index||!q)return [];
 const period=q.match(/(?:^| )(15|30|45|90) (?:dien\w*|d)\b/)?.[1];
 const explicit=!!period||weatherWord.test(q);
 let needle=index.direct.has(q)?q:q.split(' ').filter(t=>!pattern.test(t)).join(' ');
 if(!index.direct.has(needle)&&needle.endsWith('as')&&index.direct.has(needle.slice(0,-1)))needle=needle.slice(0,-1);
 if(!needle)return explicit?[{url:'/laikapstakli/',title:'Laikapstākļi Latvijā',description:'Prognoze šodienai un 15 dienām, nokrišņu radars un vietu salīdzinājums.',kind:'Laikapstākļi',family:'weather',score:1900}]:[];
 const terms=needle.split(' '),hits=index.direct.get(needle);

 const match=[];
 for(const p of hits||index.places){
  const exact=p.key===needle||p.label===needle||p.alias===needle;
  if(!exact&&!terms.every(t=>p.label.includes(t)||p.alias.includes(t)))continue;
  if(!exact&&!p.key.startsWith(terms[0])&&terms.length===1&&!explicit)continue;
  let score=exact?405:p.key.startsWith(needle)?(needle.length<3?17:97):p.key.startsWith(terms[0])?62:35;
  if(explicit)score+=425;
  if(p.key===needle)score+=28;
  score-='pnacm'.indexOf(p.type)*3;
  match.push({url:'/laikapstakli/'+p.slug+'/'+(period&&period!=='15'?'?dienas='+period:''),title:p.name+' · laikapstākļi',description:[kind[p.type],...p.parents].join(' · '),kind:'Laikapstākļi',family:'weather',score});
 }
 return match;
}
function merge(base,places,limit){
 const seen=new Set(),matches=[];
 const rows=[...places,...base.results].sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title,'lv'));
 for(const row of rows){
  if(seen.has(row.url))continue;
  seen.add(row.url);
  if(matches.length<limit)matches.push(row);
 }
 return {results:matches,total:seen.size+Math.max(0,base.total-base.results.length),related:!!base.related&&!places.length};
}
function client(core,asset,read=fetch){
 const jobs=new Map();
 async function json(url){
  const res=await read(url);
  if(!res.ok)throw Error('Meklēšanas dati nav pieejami.');
  return res.json();
 }
 function load(file,prepare){
  if(!jobs.has(file)){
   const job=json(asset(file)).then(prepare).catch(error=>{jobs.delete(file);throw error});
   jobs.set(file,job);
  }
  return jobs.get(file);
 }
 function warm(){
  return Promise.allSettled([
   load('/assets/search-index.json',data=>core.prepare(Array.isArray(data)?data:data.pages)),
   load('/assets/laiks/vietas.json',places)
  ]);
 }
 async function search(query,options={}){
  const [base,location]=await warm(),limit=options.limit||40;
  if(!base.value&&!location.value)throw Error('Neizdevās ielādēt meklēšanas datus.');
  const primary=base.value?core.search(base.value,query,{...options,limit:limit+4}):{results:[],total:0};
  const q=fold(String(query).slice(0,500));
  const placeMatches=weatherMatches(location.value,q);
  if(!primary.total&&!placeMatches.length&&(!base.value||!location.value))throw Error('Neizdevās ielādēt meklēšanas datus.');
  return merge(primary,placeMatches,limit);
 }
 return {warm,search};
}
root.K365Catalog={client,places,weatherMatches,merge,fold};
})(globalThis);
