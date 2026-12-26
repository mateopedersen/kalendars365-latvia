import {byId,H} from './inputs.mjs';
import {desk} from './signals.mjs';

// Count clear topic mentions across distinct publishers. These are NOT a
// popularity poll, an independent fact check, or a list of search queries.
const beats=[
 ['Ziemassvētki','svetki',/ziem(?:as)?svēt|рождеств/iu],
 ['Jaunais gads','svetki',/jaungad|gadumij|jaun(?:ā|o|ais|ajā) gad|новогод|нов(?:ый|ого|ом) год/iu],
 ['Laikapstākļi','laikapstakli',/laikapstāk|laika prognoz|sinoptiķ|sniegput|синоптик|погод[аеуы]/iu],
 ['Rīga','novadi',/(?<!\p{L})(?:rīg(?:as?|ā|u)|rīdziniek\p{L}*|риг[аеуи]|рижск\p{L}*)(?!\p{L})/iu],
 ['Hokejs','hokejs',/hokej|хокке|\bnhl\b|нхл/iu],
 ['Basketbols','basketbols',/basketbol|баскетбол|\bnba\b|нба|eirolīg|евролиг/iu],
 ['Futbols','futbols',/futbol|футбол|uefa|fifa/iu],
 ['Ukraina','ukraina',/ukrai(?:n|ņ)|украин|kijiv|киев/iu],
 ['ASV','pasaule',/(?<!\p{L})(?:asv|сша|amerikas savienot\p{L}* valst\p{L}*)(?!\p{L})/iu],
 ['Eiropas Savienība','pasaule',/eiropas savienīb|евросоюз/iu],
 ['Sabiedriskais transports','satiksme',/autobus|vilcien|tramvaj|trolejbus|sabiedrisk\p{L}* transport|автобус|трамва|поезд[уаеы]/iu],
 ['Darba samaksa','ekonomika',/darba samaks|atalgojum|minimāl\p{L}* alg|зарплат/iu],
 ['Pensijas','sabiedriba',/pensij|пенси[юияе]/iu],
 ['Nodokļi','ekonomika',/nodok[ļl]|налог/iu],
 ['Kino','kultura',/kino|film[uaā]|фильм/iu],
 ['Koncerti','kultura',/koncert|концерт/iu],
 ['Mākslīgais intelekts','tehnologijas',/mākslīg\p{L}* intelekt|искусственн\p{L}* интеллект/iu],
 ['Kosmoss','zinatne',/kosmos|astronaut|космос|\bnasa\b/iu]
];
export function pulse(rows,now,inspect){
 const pool=new Set(), outlets=new Set(), bins=new Map();
 let last=0;
 for(const r of rows){
  const publisher=byId.get(r.source),family=desk(r.source);
  if(!family||!publisher||publisher.primary||!r.at||r.at>now||r.at<=now-24*H||!r.url.startsWith('https://'))continue;
  const title=r.title.normalize('NFC').toLowerCase();
  const fingerprint=title.replace(/[^\p{L}\p{N}]/gu,'');
  if(fingerprint.length<12||pool.has(fingerprint))continue;
  pool.add(fingerprint);outlets.add(family);last=Math.max(last,r.at);
  const found=[];
  for(const [label,key,re] of beats)if(re.test(title)){
   found.push(label);
   if(!bins.has(label))bins.set(label,{label,key,press:new Map(),count:0});
   const bin=bins.get(label);bin.count++;
   if(!bin.press.has(family))bin.press.set(family,[r.url,publisher.name,r.at]);
  }
  if(inspect)inspect({family,at:r.at,topics:found});
 }
 const topics=[...bins.values()].filter(b=>b.press.size>=2&&b.count>=3)
   .sort((a,b)=>b.count-a.count||b.press.size-a.press.size).slice(0,6)
   .map(({label,key,press,count})=>({label,key,count,links:[...press.values()].slice(0,3),editors:press.size}));
 return pool.size>=15&&outlets.size>=3&&topics.length>=2?{count:pool.size,outlets:outlets.size,last,topics}:null;
}
