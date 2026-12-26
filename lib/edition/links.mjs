import {et as escape} from '../../assets/laiks/core.mjs';
import {topicUrl} from './topics.mjs';
// Link the first complete mention, never force a link into a headline,
// a fragment of a word or the middle of a different year's date.
const months=['janvār','februār','mart','aprīl','maij','jūnij','jūlij','august','septembr','oktobr','novembr','decembr'];
const paths=['janvaris','februaris','marts','aprilis','maijs','junijs','julijs','augusts','septembris','oktobris','novembris','decembris'];
const dates=/(?:202[789]|2030)\.\s*gada\s+(?:(?:[12]?\d|3[01])\.\s*)?(?:janvār|februār|mart|aprīl|maij|jūnij|jūlij|august|septembr|oktobr|novembr|decembr)(?:im|is|us|[saāuīi])/iu;
const matchers=[
 [dates,m=>'/kalendars/'+m.slice(0,4)+'/'+paths[months.findIndex(x=>m.toLowerCase().includes(x))]+'/'],
 [/ziemassvēt(?:ki|kos|ku|kiem|kus)/iu,'/svetki-un-tradicijas/ziemassvetki/'],
 [/vecgada (?:vakar[āsau]|dien[āau])/iu,'/svetki-un-tradicijas/vecgada-diena/'],
 [/lieldien(?:as|ām|u|ās)/iu,'/svetki-un-tradicijas/lieldienas/'],
 [/(?:skolēnu|skolu|ziemas|pavasara|rudens|vasaras) brīvlaik(?:am|s|ā|u|a)/iu,'/skolas-brivlaiki/'],
 [/mēness fāz(?:es|ēm|i|ē|u)/iu,'/meness-fazes/'],
 [/(?:saullēkt|saulriet)(?:am|s|ā|u|a)|dienas garum(?:s|u|a)/iu,'/dienas-garums/'],
 [/vārda dien(?:as|a|u|ā)/iu,'/varda-dienas/'],
 [/atvaļinājum(?:s|u|a|ā|am)/iu,'/atvalinajuma-planotajs/'],
 [/laika prognoz(?:es|e|i|ē)/iu,'/laikapstakli/'],
 [/pabalstu izmaks(?:a|as|u|ām)/iu,'/pabalstu-izmaksas/'],
 [/pensiju izmaks(?:a|as|u|ām)/iu,'/pensiju-izmaksas/']
];
const sports={hokejs:'hokej',basketbols:'basketbol',futbols:'futbol',handbols:'handbol',volejbols:'volejbol',florbols:'florbol',biatlons:'biatlon',teniss:'tenis',sahs:'šah',vieglatletika:'vieglatlētik',ritenbrauksana:'riteņbraukšan'};
const exact=rx=>new RegExp('(?<![\\p{L}\\d])(?:'+rx.source+')(?![\\p{L}\\d])',rx.flags);
const wordMatchers=matchers.map(([rx,u])=>[exact(rx),u]);
const quote=t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// Limit emphasis to selected exact facts. Work on the source strings, never
// parse markup from a feed or replace words inside an existing link.
const fact=exact(/(?:plkst\.\s*)?(?:[01]?\d|2[0-3])[:.]\d\d(?=\s*(?:pēc Latvijas|pēc Rīgas|vakarā|no rīta|[,.]|$))|\d{1,3}:\d{1,3}|(?:[1-9]|[12]\d|3[01])\.\s+(?:janvār|februār|mart|aprīl|maij|jūnij|jūlij|august|septembr|oktobr|novembr|decembr)(?:im|is|us|[saāuīi])|\d+(?:[ \u00a0]\d{3})*(?:,\d+)?\s+(?:(?:tūkstoš|miljon|miljard)(?:us|i|u|iem)?\s+)?(?:eiro|procent(?:us|i)|grād(?:i|iem|us))|\d+\s*%/iu);
const valid=u=>typeof u==='string'&&/^https:\/\/[^/]/.test(u);
export function paragraphs(a){
 const rules=[...wordMatchers],used=new Set(),marked=new Set();
 if(Object.hasOwn(sports,a.beat))rules.push([exact(new RegExp(sports[a.beat]+'(?:s|am|ā|u|a)','iu')),topicUrl(a.beat)]);
 const seen=new Set();
 for(const [u,label] of a.links){
  const org=label.split(' · ')[0];
  if(org.length<3||seen.has(org)||!valid(u))continue;
  seen.add(org);rules.push([exact(new RegExp(quote(org),'u')),u]);
 }
 // An editor can point specific words to a cited source (by index) or a
 // local canonical path. Neither source HTML nor an arbitrary URL is trusted.
 const chosen=[],reserved=new Set();
 for(const [label,target] of a.anchors||[]){
  if(typeof label!=='string'||!label.trim())continue;
  const external=Number.isInteger(target);
  const url=external?a.links[target]?.[0]:target;
  if(external?!valid(url):typeof url!=='string'||!/^\/(?:[a-z0-9-]+\/)+(?:#[a-z0-9-]+)?$/.test(url))continue;
  chosen.push([exact(new RegExp(quote(label),'u')),url]);
  reserved.add(url);
 }
 const highlights=(a.highlights||[]).map(x=>exact(new RegExp(quote(x),'u')));
 return text=>{
  const links=[];
  for(const [rx,href] of chosen){
   if(used.has(href))continue;
   const m=rx.exec(text);
   if(!m)continue;
   const start=m.index,end=start+m[0].length;
   if(links.some(l=>l.start<end&&l.end>start))continue;
   links.push({href,start,end});
   used.add(href);
  }
  if(!links.length&&used.size<4)for(const [rx,to] of rules){
   if(typeof to==='string'&&used.has(to))continue;
   const m=rx.exec(text);
   if(!m)continue;
   const href=typeof to==='function'?to(m[0]):to;
   if(used.has(href)||reserved.has(href)||href.includes('undefined'))continue;
   links.push({href,start:m.index,end:m.index+m[0].length});
   used.add(href);
   break;
  }
  const strong=[];
  if(highlights.length||marked.size<2){
   for(const re of highlights.length?highlights:[fact]){
    const m=re.exec(text);
    if(!m||marked.has(m[0]))continue;
    const start=m.index,end=start+m[0].length;
    if(strong.some(x=>x.start<end&&x.end>start))continue;
    if(links.some(link=>start<link.end&&end>link.start&&!(start<=link.start&&end>=link.end)&&!(start>=link.start&&end<=link.end)))continue;
    marked.add(m[0]);strong.push({start,end});
    if(!highlights.length&&strong.length===2)break;
   }
  }
  const spans=[...strong,...links].sort((x,y)=>x.start-y.start||y.end-x.end);
  function markup(start,end,parts){
   if(!parts.length)return escape(text.slice(start,end));
   const [first,...rest]=parts;
   const nested=rest.filter(n=>n.start<first.end),after=rest.slice(nested.length);
   const value=markup(first.start,first.end,nested);
   return escape(text.slice(start,first.start))+(first.href?'<a class="zn-inline" href="'+escape(first.href)+'">'+value+'</a>':'<strong>'+value+'</strong>')+markup(first.end,end,after);
  }
  return markup(0,text.length,spans);
 };
}
