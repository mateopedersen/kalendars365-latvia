import {editionPhoto} from './photo-choice.mjs';
import datasets from './datasets.cjs';
const {portraits,seed,photos}=datasets;
import {released} from './release.mjs';
import {sections,beats,topicUrl,articleUrl,relatedTo,dayKey,slugOf} from './topics.mjs';
import {cached} from '../lv-weather/cache.mjs';
export const topics={...sections,noderigi:'Noderīgi',arhivs:'Visi raksti',saglabatie:'Lasīt vēlāk',...beats};
export const special=['noderigi','arhivs','saglabatie','jaunakas','dienas-kopsavilkums'];
export const newsName='Jaunākās ziņas Latvijā';
export const retired=new Set(datasets.retired);
export const storyList=seed.map(a=>({...a,published:a.published||released,updated:a.updated||a.published||released}));
export const manual=new Map(storyList.map(a=>[articleUrl(a),a]));
export const directories=new Map(Object.keys(topics).map(t=>[topicUrl(t),t]));
export const iconPath=k=>Object.hasOwn(topics,k)?'/assets/zinas/temas/'+k+'.svg':'/assets/tools-art/bulletin.svg';
// This registry is shared by the archive, live editions, the API and social cards.
// An old feed may still contain an illustration ID. Always select a reviewed photo.
const backups={
 latvija:'latvijas-karogi',novadi:'foto-iecavas-parks',pasaule:'foto-ano',ukraina:'foto-ukrainas-karogs',
 drosiba:'foto-depo',ekonomika:'foto-latvijas-banka',sabiedriba:'foto-vecriga',sports:'foto-stadions',
 satiksme:'foto-krastmala',zinatne:'foto-orions',tehnologijas:'foto-datu-centrs',kultura:'foto-makslas-muzejs',
 izklaide:'koru-estrade',izglitiba:'school',vide:'forest',veseliba:'foto-pilsonu-iela',
 laikapstakli:'foto-gubumakoni',svetki:'flowers','brivais-laiks':'vasaras-ezers',
 nba:'foto-bostona-maiami',basketbols:'foto-fiba-tribines',hokejs:'foto-hokeja-cempionats',futbols:'foto-virsliga',handbols:'foto-handbola-bumba',
 volejbols:'foto-volejbols',florbols:'foto-florbols',biatlons:'foto-biatlona-sautuve','renes-sports':'foto-siguldas-trase',
 'ziemas-sports':'foto-tour-de-ski',teniss:'foto-tenisa-bumba',vieglatletika:'foto-sprinta-finiss',
 peldesana:'foto-baseins','motoru-sports':'foto-ziemas-rallijs',ritenbrauksana:'foto-bmx',
 'cinas-sports':'foto-rings',sahs:'foto-sahs','citi-sporta-veidi':'foto-stadions'
};
export function cover(a){
 const id=[editionPhoto(a),backups[a.beat],backups[a.section],'flag'].find(k=>Object.hasOwn(photos,k));
 const photo=photos[id];
 const source=datasets.attributions[id];
 return {...photo,...source,credit:source?.credit||'zinu-atteli'};
}
export const summary=a=>({url:articleUrl(a),k:a.beat||a.section,s:a.section,title:a.title,lead:a.lead,day:a.published,
 photo:cover(a).src,guide:a.kind==='guide'});
export const publicList=rows=>rows.map(summary);
export const isIn=(a,t)=>!t||t==='jaunakas'||t==='arhivs'||(t==='noderigi'?a.kind==='guide':relatedTo(a,t));
// Use the same route and original date checks for the public archive and the two-day feed.
export function publicEntry(a,now){
 return !!a&&Object.hasOwn(sections,a.section)&&!special.includes(a.section)&&typeof a.slug==='string'&&
  /^[a-z0-9-]{4,124}$/.test(a.slug)&&Number.isSafeInteger(a.published)&&a.published>0&&a.published<=now&&
  (a.updated==null||Number.isSafeInteger(a.updated)&&a.updated>=a.published&&a.updated<=now)&&
  !retired.has(articleUrl(a))&&!directories.has(articleUrl(a));
}
export function combine(data={},now=Date.now()){
 const rows=new Map();
 for(const a of Array.isArray(data.items)?data.items:[]){
  if(!publicEntry(a,now)||typeof a.title!=='string'||!a.title.trim())continue;
  const url=articleUrl(a);
  if(!manual.has(url)&&(!rows.has(url)||rows.get(url).updated<a.updated))rows.set(url,a);
 }
 const all=[...rows.values(),...storyList.filter(a=>publicEntry(a,now))].sort((a,b)=>b.published-a.published||String(b.sourceDay||'').localeCompare(a.sourceDay||''));
 const groups=(data.groups||[]).filter(g=>g.at>now-86400000);
 const today=dayKey(now),latest=all.filter(a=>a.kind!=='guide');
 const summaryDay=latest[0]?.published||now,summaryKey=dayKey(summaryDay);
 const pulse=data.pulse?.last>now-86400000?data.pulse:null;
 return {all,latest,now,today,summaryDay,pulse,games:Array.isArray(data.games)?data.games:[],daily:latest.filter(a=>dayKey(a.published)===summaryKey),groups,links:data.links||[],polled:data.polled||0,complete:data.complete===true};
}
export function relevance(article){
 const words=t=>new Set(slugOf(t).split('-').filter(x=>x.length>=5&&!/^(latvij|tagad|pirm|kapec|sakas|gadam|pieteik)/.test(x)).map(w=>w.slice(0,6)));
 const w=words(article.title+' '+article.lead);
 return b=>{
  const selected=article.follow?.indexOf(b.slug)??-1;
  if(selected>=0)return 100-selected;
  let value=b.follow?.includes(article.slug)?30:0;
  if(article.beat&&article.beat===b.beat)value+=14;
  if(article.location&&article.location===b.location)value+=3;
  if(article.section===b.section&&(!article.beat||!b.beat||article.beat===b.beat))value+=5;
  if(article.tags?.includes(b.section)||b.tags?.includes(article.section))value+=3;
  for(const tag of article.tags||[])if(b.tags?.includes(tag))value++;
  for(const key of words(b.title+' '+b.lead))if(w.has(key))value+=2;
  return value;
 };
}
// The build computes all manual-to-manual weights once. Filter and sort in
// the live feed order so withdrawn posts and score ties behave as before.
const positions=new Map(storyList.map((a,i)=>[a,i]));
export function related(article,all,n=5,weights){
 let calculate;
 function score(b){
  const index=positions.get(b);
  if(index!==undefined&&Number.isFinite(weights?.[index]))return weights[index];
  calculate??=relevance(article);
  return calculate(b);
 }
 return all.filter(a=>a.slug!==article.slug).map(a=>[score(a),a]).filter(([s])=>s>2).sort((a,b)=>b[0]-a[0]).slice(0,n).map(x=>x[1]);
}
const links=[
 [/lieldien|lielā piektd|lielās piektd/,'/svetki-un-tradicijas/lieldienas/','Lieldienu datumi'],
 [/saulri|saullē|gaišais laiks|dienas garum|dienasgaism|krēsl/,'/dienas-garums/','Dienas garums pa datumiem'],
 [/atvaļinā|brīvdienu plān/,'/atvalinajuma-planotajs/','Atvaļinājuma plānotājs'],
 [/ziemassvēt|ziemsvēt/,'/svetki-un-tradicijas/ziemassvetki/','Ziemassvētku brīvdienas'],
 [/jaungad|gadumij|vecgada|jaunā gada/,'/svetki-un-tradicijas/vecgada-diena/','Vecgada diena'],
 [/darba dien|darbdien|pirmssvētk|darba stund/,'/darba-dienu-kalendars/2027/','Darba dienas un stundas 2027. gadā'],
 [/mācību gad|brīvlaik|skolē|pirmklas/,'/skolas-brivlaiki/','Skolu brīvlaiki pēc klases'],
 [/algas|atalgoj|bruto|darbaspēka nodokļ|ienākuma nodok/,'/nodoklu-kalkulators/','Algas un nodokļu aprēķins'],
 [/pabalst/,'/pabalstu-izmaksas/','Pabalstu izmaksu kalendārs'],
 [/pensij/,'/pensiju-izmaksas/','Pensiju izmaksas datumi'],
 [/hokej|u20 hokej/,'/hokejs/2027/','Hokeja kalendārs'],
 [/saulgriež|ekvinokc|aptumsum|orbīt|zvaigžņu kart|planēt/,'/astronomiskais-kalendars/','Astronomisko notikumu kalendārs'],
 [/mēness|mēnesi un sauli|pilnmēnes|jaunmēnes/,'/meness-fazes/','Mēness fāzes'],
 [/laika josl|pulksteņ|pulksteni|vasaras laik/,'/pulkstena-pargriesana/','Pāreja uz vasaras un ziemas laiku'],
 [/nokriš|ceļu segum|puten|sniegput|sniega sega|laika prognoz|lietus|apledoj/,'/laikapstakli/','Pārbaudīt laiku savā pilsētā'],
 [/garās brīvdien|svētku dien/,'/garas-brivdienas/','Garās brīvdienas'],
 [/uzvārd/,'/uzvardu-kalendars/','Meklēt uzvārdu'],[/vārda dien|personvār/,'/varda-dienas/','Vārda dienu kalendārs'],
 [/2027\. gada (?:\d{1,2}\. )?janvār/,'/kalendars/2027/janvaris/','2027. gada janvāris'],[/2027\. gada (?:\d{1,2}\. )?februār/,'/kalendars/2027/februaris/','2027. gada februāris'],
 [/2027/,'/kalendars/2027/','2027. gada kalendārs']
];
export function toolsFor(a){
 const t=[a.title,a.lead,...a.body.flat()].join(' ').toLowerCase(),matches=[];
 if(a.location&&photos['lv-'+a.location])matches.push(['/laikapstakli/'+a.location+'/','Laika prognoze 15 dienām ('+(portraits[a.location]?.name||a.location)+')']);
 for(const [rx,url,label] of links)if(rx.test(t)&&(!url.includes("/2027/")||/2027/.test(t))&&!matches.some(x=>x[0]===url))matches.push([url,label]);
 if(a.beat)matches.push([topicUrl(a.beat),beats[a.beat]+' · visi raksti']);
 if(a.beat)matches.push(['/zinas/sports/#federacijas','Sporta federāciju kontakti']);
 return [...matches,[topicUrl(a.section),topics[a.section]+' · visas ziņas']].slice(0,3);
}
const backoff=new Map();
export async function service(ctx,path,seconds=67){
 const binding=ctx.env.K365_EDITION;
 if(!binding)return null;
 const index=path==='/snapshot'||path==='/paths';
 const article=path.startsWith('/article/');
 const value=await cached(ctx,'news/v1'+path,async()=>{
  // Limit repeated calls for the same unavailable index within an isolate.
  // Article requests are independent, including genuine 404 responses.
  const now=ctx.now??Date.now();
  if(index&&backoff.get(path)>now)throw Error('Dati nav pieejami');
  try{
   const rsp=await binding.fetch('https://internal'+path,{signal:AbortSignal.timeout(4300)});
   if(article&&rsp.status===404)return {value:{missing:true},ttl:35};
   if(!rsp.ok)throw Error('Dati nav pieejami');
   const data=await rsp.json();
   if(path==='/snapshot'?!Array.isArray(data?.items):article?!data?.slug:!Array.isArray(data))throw Error('Nepilnīgi dati');
   return {value:data,ttl:seconds};
  }catch(error){
   if(index)backoff.set(path,now+20000);
   throw error;
  }
 },index||article?86400:0);
 if(value?.delayed&&value.missing)throw Error('Dati nav pieejami');
 return value;
}
export async function editionData(ctx){
 const row=await service(ctx,'/snapshot').catch(()=>null);
 // During an outage only reuse dated, published articles. Do not present old
 // fixtures, live headlines or polling data as current.
 return combine(row?.delayed?{items:row.items,complete:row.complete}:row||{},ctx.now??Date.now());
}
