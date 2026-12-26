// Only dated articles from the Latvian federations. A match time, a page's
// most recent edit and our own discovery time are never publication dates.
import {byId,clean} from './inputs.mjs';
import {dayKey,hour,slugOf} from '../../lib/edition/topics.mjs';
import {overlap} from './signals.mjs';

const months='janvāris februāris marts aprīlis maijs jūnijs jūlijs augusts septembris oktobris novembris decembris'.split(' ');
const wordpress=[/^\/[a-z0-9-]{12,}\/?$/,'entry-content'];
const articles={
 hand:[/^\/news\/[a-z0-9-]{5,}\/?$/,'about-text'],
 lff:[/^\/zinas\/\d+\/[a-z0-9-]+\/$/,'toread'],
 athletics:[/^\/article\/\d+\/?$/,'article-full'],
 volley:[/^\/jaunumi\/(?:[a-z0-9-]+\/){1,3}$/,'article-text-block__content'],
 lhf:[/^\/lv\/jaunumi\/[a-z0-9-]{6,}\/?$/,'news_content'],
 luge:[/^\/lv\/articles\/\d+-[a-z0-9-]+\/?$/,'lksf-v8-body'],
 nbl:wordpress,lsbl:wordpress,rbl:wordpress,lbl:wordpress,kauss:wordpress,swim:wordpress,moto:wordpress
};
export function supportedSport(item){
 const s=byId.get(item.source);
 if(!s?.primary||s.section!=='sports'||item.section!=='sports'||s.beat!==item.beat||!Object.hasOwn(articles,s.id))return false;
 try{
  const u=new URL(item.url);
  return u.origin==='https://'+s.host&&!u.username&&!u.password&&!u.search&&!u.hash&&articles[s.id][0].test(u.pathname);
 }catch{return false;}
}
// Latvia observes UTC+2 / UTC+3. A repeated or nonexistent wall time on
// clock-change day cannot date an article unambiguously, so leave it out.
function fromRiga(year,month,day,time){
 const local=[year,String(month).padStart(2,'0'),day.padStart(2,'0')].join('-')+'T'+time;
 const matches=[2,3].map(h=>Date.parse(local+':00+0'+h+':00')).filter(t=>Number.isFinite(t)&&dayKey(t)+'T'+hour(t)===local);
 if(matches.length===1)return matches[0];
}
function publication(item,page){
 const id=item.source;
 if(articles[id]===wordpress)return item.at;
 if(id==='volley'){
  const date=page.match(/<time\b(?=[^>]*\bclass="page-header-block__date")[^>]*\bdatetime="(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:Z|[+-]\d\d:\d\d))"/i);
  if(date)return Date.parse(date[1]);
 }else if(id==='lff'){
  const date=clean(section(page,'author_date')).match(/^(\d{1,2})\.\s+(\p{L}+)\s+(\d{4})\.,\s*(\d\d:\d\d)$/u);
  if(date)return fromRiga(date[3],months.indexOf(date[2].toLowerCase())+1,date[1],date[4]);
 }else if(id==='hand'||id==='athletics'){
  const stamp=(id==='hand'?page.match(/<p class="data">([^<]+)<\/p>/):page.match(/<span class="datetime">([^<]+)<\/span>/))?.[1];
  const date=stamp?.match(/(\d{1,2})[./](\d\d)[./](\d{4})\s+(\d\d:\d\d)\s*$/);
  if(date)return fromRiga(date[3],date[2],date[1],date[4]);
 }
 // Some federations only state a date. Retain it for background research;
 // never turn that into a synthetic feed timestamp.
}
function section(page,name){
 for(const start of page.matchAll(/<div\b[^>]{0,950}\bclass="([^"]{1,250})"[^>]{0,550}>/gi)){
  if(!start[1].split(/\s+/).includes(name))continue;
  const text=page.slice(start.index+start[0].length,start.index+155000);
  let depth=1;
  for(const node of text.matchAll(/<\/?div\b[^>]*>/gi)){
   depth+=node[0][1]==='/'?-1:1;
   if(!depth)return text.slice(0,node.index);
  }
  break;
 }
 return '';
}
export function officialStory(item,html,now){
 if(!supportedSport(item))return;
 const page=html.replace(/<!--[\s\S]*?-->|<(script|style|nav|aside|footer|form|iframe|svg)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
 const at=publication(item,page);
 if(!Number.isSafeInteger(at)||at>now||at<now-45*86400000||item.at&&item.at!==at)return;
 const heads=[...page.matchAll(/<h[12]\b[^>]*>([\s\S]*?)<\/h[12]>/gi)].slice(0,5).map(t=>clean(t[1]));
 const og=page.match(/<meta\b[^>]*property="og:title"\s+content="([^"]+)"/i)?.[1];
 if(og)heads.push(clean(og));
 const title=heads.find(h=>h.length>=14&&h.length<=202&&(slugOf(h)===slugOf(item.title)||slugOf(item.title).startsWith(slugOf(h)+'-')||overlap(h,item.title)>.75));
 if(!title)return;
 const body=section(page,articles[item.source][1]);
 const fields=[...body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(v=>clean(v[1],1000))
  .filter(t=>t.length>=44&&!/sīkdatn|dalīties|kopīgot|sekot mums|autortiesības|cookie|kontakti|abonē|©|reklāma|autors:|foto:|VIDEO:/i.test(t))
  .map(t=>t.replace(/(?:^|\s)\S*@\S+|\+371\s*\d[\d -]{6,13}/g,' ').trim());
 const data=[...new Set(fields)].slice(0,32).join('\n').slice(0,7900);
 if(data.length<105)return;
 return {row:{...item,at,title,intro:clean(data,820)},data};
}
export async function enrichSports(s,items,known,blocked,now,read){
 if(s.section!=='sports'||!s.primary||s.parser==='rss'||!['hand','volley','lff','athletics'].includes(s.id))return items;
 let remaining=2;
 return Promise.all(items.map(async r=>{
  if(blocked?.has(r.url)||!supportedSport(r))return r;
  const prev=known.get(r.url);
  if(prev){
   const saved=JSON.parse(prev.item);
   if(saved.title===r.title||r.title.startsWith(saved.title))return saved;
  }
  if(remaining--<=0)return r;
  try{return officialStory(r,await read(r.url),now)?.row||r;}
  catch{return r;}
 }));
}
