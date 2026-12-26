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
export function paragraphs(a){
 const rules=[...wordMatchers],used=new Set();
 if(Object.hasOwn(sports,a.beat))rules.push([exact(new RegExp(sports[a.beat]+'(?:s|am|ā|u|a)','iu')),topicUrl(a.beat)]);
 const seen=new Set();
 for(const [u,label] of a.links){
  const org=label.split(' · ')[0];
  if(org.length<3||seen.has(org)||!u.startsWith('https://'))continue;
  seen.add(org);rules.push([exact(new RegExp(quote(org),'u')),u]);
 }
 return text=>{
  if(used.size>=3)return escape(text);
  for(const [rx,to] of rules){
   if(typeof to==='string'&&used.has(to))continue;
   const m=rx.exec(text);
   if(!m)continue;
   const href=typeof to==='function'?to(m[0]):to;
   if(used.has(href)||href.includes('undefined'))continue;
   used.add(href);
   return escape(text.slice(0,m.index))+'<a class="zn-inline" href="'+escape(href)+'">'+escape(m[0])+'</a>'+escape(text.slice(m.index+m[0].length));
  }
  return escape(text);
 };
}
